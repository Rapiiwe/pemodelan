/* ui/insights.js — kesimpulan otomatis rule-based, murni angka hasil simulasi
   (bukan AI/ML eksternal), sesuai Bagian 4.4 PRD. */
(function (root) {
  'use strict';
  const QS = root.QueueSim = root.QueueSim || {};

  function fmt(x, d = 2) { return Number(x).toFixed(d); }

  const LOW_UTIL_THRESHOLD = 0.5; // peringatan ρ < 50%

  // Tab 1 — satu skenario aktif
  function generateSingleInsight(scenario, targetWq) {
    const wq = scenario.Wq.mean, rho = scenario.rho.mean;
    const meet = wq <= targetWq;
    let msg = meet
      ? `Dengan ${scenario.params.c} kasir, rata-rata tunggu ${fmt(wq)} menit (CI95% [${fmt(scenario.Wq.ci[0])}, ${fmt(scenario.Wq.ci[1])}]) — memenuhi target < ${targetWq} menit. Utilisasi kasir ${fmt(rho * 100, 1)}%.`
      : `Dengan ${scenario.params.c} kasir, rata-rata tunggu ${fmt(wq)} menit (CI95% [${fmt(scenario.Wq.ci[0])}, ${fmt(scenario.Wq.ci[1])}]) — BELUM memenuhi target < ${targetWq} menit. Utilisasi kasir ${fmt(rho * 100, 1)}%.`;
    if (rho < LOW_UTIL_THRESHOLD) {
      msg += ` Perhatian: utilisasi di bawah ${LOW_UTIL_THRESHOLD * 100}% menandakan jumlah kasir mungkin berlebih dibanding beban datang saat ini.`;
    }
    return msg;
  }

  function deltaVsNext(feasibleSorted, best) {
    const idx = feasibleSorted.indexOf(best);
    const next = feasibleSorted[idx + 1];
    if (!next) return null;
    return next.Wq.mean - best.Wq.mean; // negatif: next lebih rendah tunggu
  }

  // Tab 2 — perbandingan skenario; targetWq dalam menit
  function generateComparisonInsight(scenarios, targetWq) {
    // Beban berbeda (λ/μ): jumlah kasir tidak bisa dibandingkan langsung, nilai per skenario
    if (scenarios.some(s => s.params.lambda !== scenarios[0].params.lambda || s.params.mu !== scenarios[0].params.mu)) {
      return scenarios.map(s => `${s.name} (${s.params.c} kasir): Wq ${fmt(s.Wq.mean)} menit, ${s.Wq.mean <= targetWq ? 'memenuhi' : 'BELUM memenuhi'} target ${targetWq} menit, utilisasi ${fmt(s.rho.mean * 100, 1)}%.`).join(' ') +
        ' Untuk mencari jumlah kasir minimum, samakan λ dan μ lalu ubah c saja.';
    }
    const feasible = scenarios.filter(s => s.Wq.mean <= targetWq);
    if (feasible.length === 0) {
      const worst = scenarios.reduce((a, b) => (a.Wq.mean <= b.Wq.mean ? a : b));
      return `Belum ada skenario yang memenuhi target ${targetWq} menit; skenario terbaik (${worst.name}, ${worst.params.c} kasir) menghasilkan Wq = ${fmt(worst.Wq.mean)} menit.`;
    }
    const sorted = [...feasible].sort((a, b) => a.params.c - b.params.c);
    const best = sorted[0];
    const delta = deltaVsNext(sorted, best);
    let msg = `Dengan ${best.params.c} kasir (${best.name}), rata-rata tunggu ${fmt(best.Wq.mean)} menit (memenuhi target < ${targetWq} menit); utilisasi ${fmt(best.rho.mean * 100, 1)}%.`;
    if (delta != null) {
      msg += ` Menambah kasir lebih lanjut hanya menurunkan tunggu ${fmt(Math.abs(delta))} menit lagi, dengan utilisasi yang makin turun.`;
    } else {
      msg += ` Ini adalah skenario paling efisien (kasir paling sedikit) di antara yang diuji yang memenuhi target.`;
    }
    if (best.rho.mean < LOW_UTIL_THRESHOLD) {
      msg += ` Perhatian: utilisasi di bawah ${LOW_UTIL_THRESHOLD * 100}%.`;
    }
    return msg;
  }

  Object.assign(QS, { generateSingleInsight, generateComparisonInsight });
})(globalThis);
