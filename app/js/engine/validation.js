/* validation.js — rumus analitik M/M/c dan uji Chi-Square eksponensial (tanpa DOM). */
(function (root) {
  'use strict';
  const QS = root.QueueSim = root.QueueSim || {};

  function analyticMMc(lambda, mu, c) {
    if (!(lambda > 0 && mu > 0) || !Number.isInteger(c) || c < 1) throw new RangeError('parameter tidak valid');
    const a = lambda / mu;          // = c * rho
    const rho = a / c;
    if (rho >= 1 - 1e-12) return { stable: false, rho, P0: null, Lq: null, Wq: null };
    // suku a^n/n! dihitung bertahap agar tidak perlu faktorial
    let term = 1, sum = 0;
    for (let n = 0; n < c; n++) { sum += term; term *= a / (n + 1); }
    // di sini term = a^c / c!
    const P0 = 1 / (sum + term / (1 - rho));
    const Lq = P0 * term * rho / ((1 - rho) ** 2);
    return { stable: true, rho, P0, Lq, Wq: Lq / lambda };
  }

  // ln Gamma (aproksimasi Lanczos)
  function lnGamma(x) {
    const g = [76.18009172947146, -86.50532032941677, 24.01409824083091,
      -1.231739572450155, 0.001208650973866179, -0.000005395239384953];
    let y = x, s = 1.000000000190015;
    const t = x + 5.5;
    for (const k of g) s += k / ++y;
    return (x + 0.5) * Math.log(t) - t + Math.log(2.5066282746310005 * s / x);
  }

  // p-value = Q(df/2, x/2), fungsi gamma tak lengkap atas teregularisasi
  function chiSquarePValue(stat, df) {
    const a = df / 2, x = stat / 2;
    if (x <= 0) return 1;
    const front = Math.exp(-x + a * Math.log(x) - lnGamma(a));
    if (x < a + 1) {                // deret untuk P, lalu Q = 1 - P
      let term = 1 / a, sum = term;
      for (let n = 1; n < 500; n++) { term *= x / (a + n); sum += term; if (term < sum * 1e-15) break; }
      return 1 - front * sum;
    }
    let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;   // pecahan berlanjut
    for (let n = 1; n < 500; n++) {
      const an = -n * (n - a);
      b += 2;
      d = 1 / (an * d + b || 1e-300);
      c = b + an / c || 1e-300;
      h *= d * c;
      if (Math.abs(d * c - 1) < 1e-15) break;
    }
    return front * h;
  }

  /* dist = { rate } bila rate berasal dari input (df = K-1);
     dist = {} bila rate diestimasi dari data (df = K-2).
     Bin berpeluang sama, jadi frekuensi harapan tiap bin = n/K. */
  function chiSquareTest(samples, dist = {}, K = 10, alpha = 0.05) {
    const n = samples.length;
    if (K < 3 || n / K < 5) throw new RangeError('sampel kurang: butuh minimal 5 data per bin');
    const estimated = !(dist.rate > 0);
    const rate = estimated ? n / samples.reduce((s, v) => s + v, 0) : dist.rate;
    const observed = new Array(K).fill(0);
    for (const v of samples) {
      const u = 1 - Math.exp(-rate * v);            // CDF eksponensial
      observed[Math.min(K - 1, Math.floor(u * K))]++;
    }
    const expected = n / K;
    const statistic = observed.reduce((s, o) => s + (o - expected) ** 2 / expected, 0);
    const df = estimated ? K - 2 : K - 1;
    const pValue = chiSquarePValue(statistic, df);
    const edges = Array.from({ length: K + 1 }, (_, k) => k === K ? Infinity : -Math.log(1 - k / K) / rate);
    return { statistic, df, pValue, fit: pValue >= alpha, rate, observed, expected, edges };
  }

  Object.assign(QS, { analyticMMc, chiSquarePValue, chiSquareTest });
})(globalThis);
