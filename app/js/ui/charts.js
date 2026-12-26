/* ui/charts.js — wrapper Chart.js (Tahap 8).
   Semua fungsi render menghancurkan chart lama di canvas yang sama sebelum
   menggambar ulang, supaya tidak menumpuk saat tombol "Jalankan" diklik lagi. */
(function (root) {
  'use strict';
  const QS = root.QueueSim = root.QueueSim || {};
  const registry = new Map(); // canvas element -> Chart instance

  function destroyIfExists(canvas) {
    const prev = registry.get(canvas);
    if (prev) { prev.destroy(); registry.delete(canvas); }
  }

  function render(canvas, config) {
    destroyIfExists(canvas);
    Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
    const chart = new Chart(canvas, config);
    registry.set(canvas, chart);
    return chart;
  }

  // Grafik 1 — waktu tunggu per pelanggan (satu replikasi representatif)
  function renderWaitTimeChart(ctx, waits) {
    return render(ctx, {
      type: 'line',
      data: {
        labels: waits.map((_, i) => i + 1),
        datasets: [{
          label: 'Waktu tunggu (menit)',
          data: waits,
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37,99,235,0.15)',
          pointRadius: waits.length > 200 ? 0 : 2,
          borderWidth: 1.5,
          tension: 0.1
        }]
      },
      options: {
        responsive: true,
        scales: {
          x: { title: { display: true, text: 'Indeks kedatangan' } },
          y: { title: { display: true, text: 'Waktu tunggu (menit)' }, beginAtZero: true }
        },
        plugins: { legend: { display: false } }
      }
    });
  }

  function histogramBins(values, binCount = 12) {
    const min = Math.min(...values), max = Math.max(...values);
    const span = max - min || 1;
    const width = span / binCount;
    const bins = new Array(binCount).fill(0);
    for (const v of values) {
      let idx = Math.floor((v - min) / width);
      if (idx >= binCount) idx = binCount - 1;
      if (idx < 0) idx = 0;
      bins[idx]++;
    }
    const labels = bins.map((_, i) => (min + i * width).toFixed(2));
    return { bins, labels, min, max, width };
  }

  // Grafik 2 — distribusi Wq antar-replikasi + garis mean & CI95%
  function renderDistributionChart(ctx, values, summary) {
    const { bins, labels } = histogramBins(values, 12);
    const maxBin = Math.max(...bins);
    const meanLabel = summary.mean.toFixed(3);
    return render(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'Frekuensi', data: bins, backgroundColor: '#0d9488' },
          {
            label: `Mean = ${meanLabel}`,
            type: 'line',
            data: labels.map(() => null),
            borderColor: '#d97706',
            borderWidth: 0
          }
        ]
      },
      options: {
        responsive: true,
        scales: {
          x: { title: { display: true, text: 'Wq (menit)' } },
          y: { title: { display: true, text: 'Frekuensi (jumlah replikasi)' }, beginAtZero: true, suggestedMax: maxBin + 1 }
        },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: {} },
          annotationInfo: true
        }
      },
      plugins: [{
        id: 'ci-lines',
        afterDraw(chart) {
          const { ctx: c, chartArea, scales } = chart;
          if (!chartArea) return;
          const xScale = scales.x;
          const drawVLine = (val, color, label) => {
            const min = parseFloat(labels[0]);
            const max = parseFloat(labels[labels.length - 1]) + (parseFloat(labels[1]) - parseFloat(labels[0]));
            const frac = (val - min) / ((max - min) || 1);
            const x = chartArea.left + frac * (chartArea.right - chartArea.left);
            c.save();
            c.strokeStyle = color;
            c.lineWidth = 2;
            c.setLineDash([6, 4]);
            c.beginPath();
            c.moveTo(x, chartArea.top);
            c.lineTo(x, chartArea.bottom);
            c.stroke();
            c.restore();
          };
          drawVLine(summary.mean, '#2563eb');
          c.fillStyle = '#2563eb'; c.textAlign = 'right';
          c.fillText('Mean ' + summary.mean.toFixed(2), chartArea.right, chartArea.top + 10);
          drawVLine(summary.ci[0], '#d97706');
          drawVLine(summary.ci[1], '#d97706');
        }
      }]
    });
  }

  // Panjang antrean vs waktu (step chart) — replikasi pertama
  function renderQueueLengthChart(ctx, queueSeries) {
    return render(ctx, {
      type: 'line',
      data: {
        datasets: [{
          label: 'Panjang antrean',
          data: queueSeries.map(([t, len]) => ({ x: t, y: len })),
          borderColor: '#0d9488',
          stepped: true,
          pointRadius: 0,
          borderWidth: 1.5
        }]
      },
      options: {
        responsive: true,
        parsing: false,
        scales: {
          x: { type: 'linear', title: { display: true, text: 'Waktu (menit)' } },
          y: { title: { display: true, text: 'Jumlah pelanggan mengantre' }, beginAtZero: true }
        },
        plugins: { legend: { display: false } }
      }
    });
  }

  // Tab 2 — grafik batang berkelompok perbandingan skenario
  function renderComparisonChart(ctx, scenarios) {
    return render(ctx, {
      type: 'bar',
      data: {
        labels: scenarios.map(s => s.name),
        datasets: [
          { label: 'Wq (menit)', data: scenarios.map(s => s.Wq.mean), backgroundColor: '#2563eb' },
          { label: 'Lq Maks', data: scenarios.map(s => s.maxQueue.mean), backgroundColor: '#0d9488' }
        ]
      },
      options: {
        responsive: true,
        scales: { y: { beginAtZero: true } },
        plugins: { legend: { display: true } }
      }
    });
  }

  // Tab 4 — Wq (dengan pita CI95%) dan utilisasi ρ pada sumbu kanan
  function renderSensitivityChart(ctx, sweep) {
    const line = (label, data, color, extra) => Object.assign({ label, data, borderColor: color, backgroundColor: color, pointRadius: 3, fill: false }, extra);
    const band = { pointRadius: 0, borderWidth: 0, backgroundColor: 'rgba(37,99,235,0.15)' };
    return render(ctx, {
      type: 'line',
      data: { labels: sweep.map(p => p.value), datasets: [
        line('atas', sweep.map(p => p.scenario.Wq.ci[1]), '#2563eb', { ...band, fill: '+1' }),
        line('bawah', sweep.map(p => p.scenario.Wq.ci[0]), '#2563eb', band),
        line('Wq (95% CI)', sweep.map(p => p.scenario.Wq.mean), '#2563eb'),
        line('Utilisasi (ρ %)', sweep.map(p => p.scenario.rho.mean * 100), '#0d9488', { yAxisID: 'y1' })
      ] },
      options: {
        responsive: true, maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, title: { display: true, text: 'Wq (menit)' } },
          y1: { position: 'right', min: 0, max: 100, grid: { display: false }, title: { display: true, text: 'ρ (%)' } }
        },
        plugins: { legend: { labels: { filter: i => i.datasetIndex > 1 } } }
      }
    });
  }

  // Tab 3 — histogram berlebar sama + kurva kepadatan eksponensial teoretis
  function renderGofChart(ctx, samples, rate) {
    const n = 8, width = -Math.log(0.02) / rate / n;
    const observed = new Array(n).fill(0);
    samples.forEach(v => { const i = Math.floor(v / width); if (i < n) observed[i]++; });
    const expected = observed.map((_, i) => samples.length * (Math.exp(-rate * i * width) - Math.exp(-rate * (i + 1) * width)));
    return render(ctx, {
      type: 'bar',
      data: { labels: observed.map((_, i) => ((i + 0.5) * width).toFixed(2)), datasets: [
        { type: 'line', label: 'Teoretis', data: expected, borderColor: '#2563eb', pointRadius: 0, tension: 0.4 },
        { label: 'Observasi', data: observed, backgroundColor: '#0d9488' }
      ] },
      options: { responsive: true, scales: { x: { title: { display: true, text: 'Interval waktu (menit)' } }, y: { beginAtZero: true } } }
    });
  }

  Object.assign(QS, {
    renderWaitTimeChart, renderDistributionChart, renderQueueLengthChart,
    renderComparisonChart, renderSensitivityChart, renderGofChart, histogramBins
  });
})(globalThis);
