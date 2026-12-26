/* ui/scenario-compare.js — Tab 2: definisi skenario A/B/C, jalankan semua, tabel & grafik (Tahap 10). */
(function (root) {
  'use strict';
  const QS = root.QueueSim = root.QueueSim || {};
  const MAX_SCENARIOS = 3;
  const NAMES = ['A', 'B', 'C'];

  let rows = [];          // { name, c, lambda, mu }
  let lastResults = null;

  function defaultRow(name, overrides) {
    const base = QS.readSidebarParams ? QS.readSidebarParams() : { c: 2, lambda: 1.2, mu: 0.8 };
    return Object.assign({ name, c: base.c, lambda: base.lambda, mu: base.mu }, overrides || {});
  }

  function renderRows() {
    const tbody = document.getElementById('scenario-def-body');
    tbody.innerHTML = '';
    rows.forEach((row, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><input type="text" data-field="name" value="${row.name}" ></td>
        <td><input type="number" data-field="c" min="1" max="10" step="1" value="${row.c}" ></td>
        <td><input type="number" data-field="lambda" min="0.1" step="0.1" value="${row.lambda}" ></td>
        <td><input type="number" data-field="mu" min="0.1" step="0.1" value="${row.mu}" ></td>
        <td><button type="button" class="btn-secondary btn-remove-scenario">Hapus</button></td>
      `;
      tr.querySelectorAll('input').forEach(inp => {
        inp.addEventListener('input', () => {
          const field = inp.dataset.field;
          row[field] = field === 'name' ? inp.value : Number(inp.value);
        });
      });
      tr.querySelector('.btn-remove-scenario').addEventListener('click', () => {
        if (rows.length <= 1) return;
        rows.splice(idx, 1);
        renderRows();
      });
      tbody.appendChild(tr);
    });
    document.getElementById('btn-add-scenario').disabled = rows.length >= MAX_SCENARIOS;
  }

  function addScenario(partial) {
    if (rows.length >= MAX_SCENARIOS) return;
    const name = (partial && partial.name) || NAMES[rows.length] || ('S' + (rows.length + 1));
    rows.push(defaultRow(name, partial));
    renderRows();
  }

  function runAllScenarios() {
    const base = QS.readSidebarParams();
    const check = QS.validateParams(base);
    if (!check.valid) { QS.showFormErrors(check.errors); return; }
    QS.showFormErrors([]);

    const results = rows.map(row => {
      const params = { ...base, c: row.c, lambda: row.lambda, mu: row.mu };
      const scenario = QS.runScenario(params);
      scenario.name = row.name;
      return scenario;
    });
    lastResults = results;
    renderResultTable(results);
    QS.renderComparisonChart(document.getElementById('chart-comparison'), results);
    document.getElementById('insight-compare').textContent =
      QS.generateComparisonInsight(results, base.targetWq);
  }

  function renderResultTable(results) {
    const tbody = document.querySelector('#scenario-result-table tbody');
    tbody.innerHTML = '';
    results.forEach(s => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${s.name}</td>
        <td>${s.params.c}</td>
        <td>${s.Wq.mean.toFixed(2)} ± ${s.Wq.sd.toFixed(2)}</td>
        <td>${s.maxQueue.mean.toFixed(2)}</td>
        <td>${(s.rho.mean * 100).toFixed(1)}%</td>
        <td>${s.served.mean.toFixed(1)}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function initScenarioCompare() {
    rows = [['Jam Normal', 2, 1.0], ['Jam Sibuk', 3, 1.8], ['Akhir Pekan', 4, 2.2]]
      .map(([name, c, lambda]) => defaultRow(name, { c, lambda, mu: 0.8 }));
    renderRows();
    document.getElementById('btn-add-scenario').addEventListener('click', () => addScenario());
    document.getElementById('btn-run-scenarios').addEventListener('click', runAllScenarios);
    document.getElementById('btn-export-summary').addEventListener('click', () => {
      if (lastResults) QS.exportSummaryCSV(lastResults);
    });
  }

  Object.assign(QS, { initScenarioCompare, addScenario, runAllScenarios });
})(globalThis);
