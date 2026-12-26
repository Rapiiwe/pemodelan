/* ui/dashboard.js — orkestrator: baca input sidebar, panggil engine, perbarui UI
   (Tahap 7: KPI mentah; Tahap 11: panel Verifikasi & Validasi). */
(function (root) {
  'use strict';
  const QS = root.QueueSim = root.QueueSim || {};

  const DEFAULTS = { c: 2, lambda: 1.2, mu: 0.8, T: 480, R: 30, seed: 42, targetWq: 5 };
  let animator = null;
  let currentScenario = null;

  function readSidebarParams() {
    return {
      c: Number(document.getElementById('inp-c').value),
      lambda: Number(document.getElementById('inp-lambda').value),
      mu: Number(document.getElementById('inp-mu').value),
      T: Number(document.getElementById('inp-T').value),
      R: Number(document.getElementById('inp-R').value),
      seed: Number(document.getElementById('inp-seed').value),
      targetWq: Number(document.getElementById('inp-target-wq').value)
    };
  }

  function validateParams(p) {
    const errors = [];
    const fields = {};
    if (!Number.isInteger(p.c) || p.c < 1 || p.c > 10) { errors.push('Jumlah kasir (c) harus bilangan bulat 1–10.'); fields.c = true; }
    if (!(p.lambda > 0)) { errors.push('Laju kedatangan (λ) harus > 0.'); fields.lambda = true; }
    if (!(p.mu > 0)) { errors.push('Laju pelayanan (μ) harus > 0.'); fields.mu = true; }
    if (!(p.T > 0)) { errors.push('Durasi simulasi (T) harus > 0.'); fields.T = true; }
    if (!Number.isInteger(p.R) || p.R < 30) { errors.push('Jumlah replikasi (R) minimal 30.'); fields.R = true; }
    if (!Number.isInteger(p.seed)) { errors.push('Random seed harus bilangan bulat.'); fields.seed = true; }
    if (!(p.targetWq > 0)) { errors.push('Target Wq harus > 0.'); fields.targetWq = true; }
    return { valid: errors.length === 0, errors, fields };
  }

  function showFormErrors(errors, fields) {
    const el = document.getElementById('form-error');
    ['c', 'lambda', 'mu', 'T', 'R', 'seed', 'target-wq'].forEach(id => {
      const inputId = id === 'target-wq' ? 'inp-target-wq' : 'inp-' + id;
      const inp = document.getElementById(inputId);
      if (inp) inp.classList.remove('invalid');
    });
    if (fields) {
      Object.keys(fields).forEach(key => {
        const inputId = key === 'targetWq' ? 'inp-target-wq' : 'inp-' + key;
        const inp = document.getElementById(inputId);
        if (inp) inp.classList.add('invalid');
      });
    }
    if (!errors || errors.length === 0) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = errors.join(' ');
  }

  function onRunClicked() {
    const params = readSidebarParams();
    const check = validateParams(params);
    if (!check.valid) { showFormErrors(check.errors, check.fields); return; }
    showFormErrors([]);

    const scenario = QS.runScenario(params);
    scenario.name = 'Aktif';
    currentScenario = scenario;
    setTimeout(runGoodnessOfFit);

    document.getElementById('kpi-wq').textContent = scenario.Wq.mean.toFixed(2) + ' menit';
    document.getElementById('sub-wq').textContent = `± ${scenario.Wq.half.toFixed(2)} (95% CI)`;
    document.getElementById('kpi-lq').textContent = scenario.Lq.mean.toFixed(2);
    document.getElementById('kpi-maxwait').textContent = scenario.maxWait.mean.toFixed(2) + ' menit';
    document.getElementById('chip-R').textContent = `R = ${params.R} run`;
    document.getElementById('insight-single').parentElement.classList.toggle('low', scenario.rho.mean < 0.5);
    document.getElementById('kpi-maxqueue').textContent = scenario.maxQueue.mean.toFixed(1) ;
    document.getElementById('kpi-rho').textContent = (scenario.rho.mean * 100).toFixed(1) + '%';
    const rho = scenario.rho.mean;
    document.getElementById('rho-bar').style.width = Math.min(100, rho * 100) + '%';
    const pill = document.getElementById('rho-pill');
    pill.textContent = rho < 0.5 ? 'Rendah' : rho <= 0.85 ? 'Optimal' : 'Padat';
    pill.className = 'pill ' + (rho >= 0.5 && rho <= 0.85 ? 'ok' : 'warn');
    document.getElementById('kpi-served').textContent = scenario.served.mean.toFixed(1);

    QS.renderWaitTimeChart(document.getElementById('chart-waittime'), scenario.first.waits);
    QS.renderDistributionChart(document.getElementById('chart-distribution'),
      scenario.replications.map(r => r.Wq), scenario.Wq);
    QS.renderQueueLengthChart(document.getElementById('chart-queuelength'), scenario.first.queueSeries);

    animator.load(scenario.first, params.c);

    document.getElementById('insight-single').textContent = QS.generateSingleInsight(scenario, params.targetWq);
  }

  function onResetClicked() {
    document.getElementById('inp-c').value = DEFAULTS.c;
    document.getElementById('sld-c').value = DEFAULTS.c;
    document.getElementById('inp-lambda').value = DEFAULTS.lambda;
    document.getElementById('inp-mu').value = DEFAULTS.mu;
    document.getElementById('inp-T').value = DEFAULTS.T;
    document.getElementById('inp-R').value = DEFAULTS.R;
    document.getElementById('inp-seed').value = DEFAULTS.seed;
    document.getElementById('inp-target-wq').value = DEFAULTS.targetWq;
    showFormErrors([]);
  }

  /* ---------- Tab 3: Verifikasi & Validasi ---------- */

  function runValidationTab() {
    const base = readSidebarParams();
    const check = validateParams(base);
    if (!check.valid) { showFormErrors(check.errors, check.fields); return; }

    const params = { ...base, R: 1000, T: 5000, warmup: 500 };
    const scenario = QS.runScenario(params);
    const analytic = QS.analyticMMc(base.lambda, base.mu, base.c);

    const tbody = document.querySelector('#validation-table tbody');
    tbody.innerHTML = '';
    if (!analytic.stable) {
      tbody.innerHTML = `<tr><td colspan="5">ρ = λ/(cμ) = ${analytic.rho.toFixed(3)} ≥ 1 → sistem tidak stabil, rumus M/M/c tidak berlaku. Tambah jumlah kasir (c) atau turunkan λ.</td></tr>`;
      return;
    }
    const rows = [
      ['Wq (menit)', scenario.Wq.mean, analytic.Wq],
      ['Lq (pelanggan)', scenario.Lq.mean, analytic.Lq],
      ['ρ (utilisasi)', scenario.rho.mean, analytic.rho]
    ];
    rows.forEach(([label, sim, ana]) => {
      const diffPct = Math.abs(sim - ana) / (ana || 1e-9) * 100;
      const ok = diffPct < 10;
      tbody.innerHTML += `<tr><td>${label}</td><td>${sim.toFixed(4)}</td><td>${ana.toFixed(4)}</td><td>${diffPct.toFixed(2)}</td><td><span class="pill ${ok ? 'ok' : 'bad'}">${ok ? '✓ Valid' : '✗ Di luar toleransi'}</span></td></tr>`;
    });
  }

  function runExtremeTest() {
    const base = readSidebarParams();
    const check = validateParams(base);
    if (!check.valid) { showFormErrors(check.errors, check.fields); return; }

    const common = { T: 3000, R: 200, seed: base.seed, warmup: 300, mu: base.mu };
    const overC = Math.min(10, Math.max(1, Math.ceil(base.lambda / base.mu)) + 5);
    const cases = [
      ['Beban Sangat Rendah (kasir berlebih)', overC, base.lambda, 'ok', 'Stabil, antrean hampir nol'],
      ['Mendekati Jenuh (ρ→0,95)', base.c, 0.95 * base.c * base.mu, 'warn', 'Kritis, waktu tunggu melonjak'],
      ['Overload (ρ ≥ 1)', base.c, 1.125 * base.c * base.mu, 'bad', 'Sistem tidak stabil, antrean terus bertambah']
    ];
    const rows = cases.map(([name, c, lambda, cls, note]) => {
      const rho = lambda / (c * base.mu);
      const s = rho < 1 ? QS.runScenario({ ...common, c, lambda }) : null;
      if (!s) { cls = 'bad'; } else if (cls === 'ok' && rho >= 0.5) { cls = 'warn'; note = 'Beban belum rendah (c dibatasi 10)'; }
      return `<tr><td>${name}</td><td>${c}</td><td>${lambda.toFixed(2)}</td><td>${s ? s.Wq.mean.toFixed(2) + ' mnt' : '∞ (tak stabil)'}</td><td>${((s ? s.rho.mean : rho) * 100).toFixed(1)}%</td><td><span class="pill ${cls}">${note}</span></td></tr>`;
    });
    document.getElementById('extreme-result').innerHTML = `<table class="data-table"><thead><tr><th>Kasus</th><th>c</th><th>λ</th><th>Wq</th><th>ρ</th><th>Interpretasi</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }

  function runGoodnessOfFit() {
    if (!currentScenario) { runSilentSingleForGof(); }
    const { params, first } = currentScenario;
    const list = [['Waktu Antar-Kedatangan', first.samples.interarrival.slice(0, -1), params.lambda, 'chart-gof-interarrival'],
      ['Waktu Pelayanan', first.samples.service, params.mu, 'chart-gof-service']];
    document.querySelector('#gof-table tbody').innerHTML = list.map(([name, data, rate, id]) => {
      const g = QS.chiSquareTest(data, { rate });
      QS.renderGofChart(document.getElementById(id), data, rate);
      return `<tr><td>${name}</td><td>${g.statistic.toFixed(2)}</td><td>${g.df}</td><td>${g.pValue.toFixed(3)}</td><td><span class="pill ${g.fit ? 'ok' : 'bad'}">${g.fit ? 'Cocok (terima H₀)' : 'Tidak cocok'}</span></td></tr>`;
    }).join('');
  }

  function runSilentSingleForGof() {
    const params = readSidebarParams();
    currentScenario = QS.runScenario(params);
  }

  /* ---------- Tab 4: Analisis Sensitivitas ---------- */

  let lastSweep = null;

  function runSweep() {
    const base = readSidebarParams();
    const check = validateParams(base);
    if (!check.valid) { showFormErrors(check.errors, check.fields); return; }

    const paramName = document.getElementById('sens-param').value;
    const min = Number(document.getElementById('sens-min').value);
    const max = Number(document.getElementById('sens-max').value);
    const step = Number(document.getElementById('sens-step').value);
    const metric = 'Wq';

    const sweep = QS.runSensitivitySweep(base, paramName, { min, max, step });
    lastSweep = { sweep, paramName, metric };

    QS.renderSensitivityChart(document.getElementById('chart-sensitivity'), sweep, metric);

    const tbody = document.querySelector('#sensitivity-table tbody');
    tbody.innerHTML = '';
    sweep.forEach(p => {
      const { Wq, rho, params } = p.scenario;
      const load = params.lambda / (params.c * params.mu);
      const [cls, text] = load >= 1 ? ['bad', 'Tidak stabil'] : Wq.mean > base.targetWq ? ['warn', 'Di atas target']
        : rho.mean < 0.5 ? ['', 'Underutilized'] : ['ok', 'Optimal'];
      tbody.innerHTML += `<tr><td>${p.value}${paramName === 'c' ? ' kasir' : ''}</td><td>${Wq.mean.toFixed(2)}</td><td>[${Wq.ci[0].toFixed(2)}, ${Wq.ci[1].toFixed(2)}]</td><td>${(rho.mean * 100).toFixed(1)}%</td><td><span class="pill ${cls}">${text}</span></td></tr>`;
    });
  }

  function initDashboard() {
    animator = new QS.QueueAnimator(document.getElementById('queue-canvas'), document.getElementById('anim-clock'));

    document.getElementById('btn-run').addEventListener('click', onRunClicked);
    document.getElementById('btn-reset').addEventListener('click', onResetClicked);
    document.getElementById('btn-export-replications').addEventListener('click', () => {
      if (currentScenario) QS.exportReplicationsCSV(currentScenario);
    });

    document.getElementById('btn-anim-play').addEventListener('click', () => animator.play());
    document.getElementById('btn-anim-pause').addEventListener('click', () => animator.pause());
    const speeds = document.querySelectorAll('[data-speed]');
    speeds.forEach(b => b.addEventListener('click', () => {
      speeds.forEach(x => x.classList.toggle('active', x === b));
      animator.setSpeed(Number(b.dataset.speed));
    }));

    document.getElementById('btn-run-validation').addEventListener('click', runValidationTab);
    document.getElementById('btn-extreme-test').addEventListener('click', runExtremeTest);
    document.getElementById('btn-run-sweep').addEventListener('click', runSweep);
    document.getElementById('btn-export-sweep').addEventListener('click', () => {
      if (lastSweep) QS.exportSweepCSV(lastSweep.sweep, lastSweep.paramName, lastSweep.metric);
    });

    QS.initScenarioCompare();

    // Jalankan skenario awal agar KPI/grafik tidak kosong saat pertama dibuka,
    // lalu uji kecocokan distribusi dipakai berdasarkan hasil ini.
    onRunClicked();
  }

  Object.assign(QS, {
    initDashboard, readSidebarParams, validateParams, showFormErrors,
    onRunClicked, onResetClicked, runValidationTab, runExtremeTest, runGoodnessOfFit, runSweep
  });
})(globalThis);
