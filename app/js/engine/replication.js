/* replication.js — menjalankan R replikasi dan merangkum statistiknya (tanpa DOM). */
(function (root) {
  'use strict';
  const QS = root.QueueSim = root.QueueSim || {};
  const METRICS = ['Wq', 'maxWait', 'Lq', 'maxQueue', 'rho', 'served'];

  function summarize(values) {
    const n = values.length;
    const mean = values.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1));
    const half = 1.96 * sd / Math.sqrt(n);   // aproksimasi normal, PRD 2.5
    return { mean, sd, ci: [mean - half, mean + half], half };
  }

  // params sama dengan runReplication, ditambah R (>= 30)
  function runScenario(params) {
    const { R, seed } = params;
    if (!Number.isInteger(R) || R < 30) throw new RangeError('R harus bilangan bulat >= 30');
    if (!Number.isInteger(seed)) throw new RangeError('seed harus bilangan bulat');

    const replications = [];
    let first = null;
    for (let r = 0; r < R; r++) {
      const result = QS.runReplication(params, r);   // seed_r = seed + r
      if (r === 0) first = result;                   // data lengkap untuk grafik/animasi
      const row = { replikasi: r + 1, seed: seed + r };
      for (const m of METRICS) row[m] = result[m];
      replications.push(row);
    }
    const scenario = { params: { ...params }, replications, first };
    for (const m of METRICS) scenario[m] = summarize(replications.map(x => x[m]));
    return scenario;
  }

  Object.assign(QS, { summarize, runScenario });
})(globalThis);
