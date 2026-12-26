/* ui/export.js — ekspor CSV memakai Blob + URL.createObjectURL (Tahap 14, tanpa library). */
(function (root) {
  'use strict';
  const QS = root.QueueSim = root.QueueSim || {};

  function toCSV(rows) {
    return rows.map(row => row.map(cell => {
      const s = String(cell);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(',')).join('\r\n');
  }

  function downloadCSV(filename, rows) {
    const csv = toCSV(rows);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // Tab 1 — data mentah R replikasi dari satu skenario
  function exportReplicationsCSV(scenario, filename = 'queuesim_replikasi.csv') {
    const header = ['replikasi', 'seed', 'Wq', 'maxWait', 'Lq', 'maxQueue', 'rho', 'served'];
    const rows = [header, ...scenario.replications.map(r => header.map(h => r[h]))];
    downloadCSV(filename, rows);
  }

  // Tab 2 — ringkasan tabel perbandingan skenario
  function exportSummaryCSV(scenarios, filename = 'queuesim_ringkasan_skenario.csv') {
    const header = ['skenario', 'c', 'lambda', 'mu', 'Wq_mean', 'Wq_sd', 'Lqmaks_mean', 'rho_mean_pct', 'served_mean'];
    const rows = [header, ...scenarios.map(s => [
      s.name, s.params.c, s.params.lambda, s.params.mu,
      s.Wq.mean.toFixed(4), s.Wq.sd.toFixed(4), s.maxQueue.mean.toFixed(2),
      (s.rho.mean * 100).toFixed(2), s.served.mean.toFixed(2)
    ])];
    downloadCSV(filename, rows);
  }

  // Tab 4 — hasil sweep sensitivitas
  function exportSweepCSV(sweep, paramName, metric, filename = 'queuesim_sensitivitas.csv') {
    const header = [paramName, metric + '_mean', metric + '_sd', 'ci95_bawah', 'ci95_atas'];
    const rows = [header, ...sweep.map(p => [
      p.value, p.scenario[metric].mean.toFixed(4), p.scenario[metric].sd.toFixed(4),
      p.scenario[metric].ci[0].toFixed(4), p.scenario[metric].ci[1].toFixed(4)
    ])];
    downloadCSV(filename, rows);
  }

  Object.assign(QS, { downloadCSV, exportReplicationsCSV, exportSummaryCSV, exportSweepCSV });
})(globalThis);
