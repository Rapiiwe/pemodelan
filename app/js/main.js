/* main.js — bootstrap aplikasi: tab switching, sinkronisasi kontrol, init dashboard. */
(function (root) {
  'use strict';
  const QS = root.QueueSim = root.QueueSim || {};

  function setupTabs() {
    const buttons = document.querySelectorAll('.tab-btn');
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        buttons.forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');
      });
    });
  }

  function setupSliderSync() {
    const slider = document.getElementById('sld-c');
    const number = document.getElementById('inp-c');
    slider.addEventListener('input', () => { number.value = slider.value; });
    number.addEventListener('input', () => {
      let v = Math.min(10, Math.max(1, Math.round(Number(number.value) || 1)));
      slider.value = v;
    });
  }

  function setupRandomSeed() {
    document.getElementById('btn-random-seed').addEventListener('click', () => {
      document.getElementById('inp-seed').value = Math.floor(Math.random() * 1_000_000);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    setupTabs();
    setupSliderSync();
    setupRandomSeed();
    const side = document.querySelector('.sidebar');
    document.getElementById('btn-menu').addEventListener('click', () => side.classList.toggle("open"));
    document.querySelector(".content").addEventListener("click", e => { if (!e.target.closest("#btn-menu")) side.classList.remove("open"); });
    document.getElementById('btn-run').addEventListener('click', () => side.classList.remove('open'));
    const exportIds = { 'tab-single': 'btn-export-replications', 'tab-compare': 'btn-export-summary', 'tab-sensitivity': 'btn-export-sweep' };
    const top = document.getElementById('btn-export-top');
    top.addEventListener('click', () => document.getElementById(exportIds[document.querySelector('.tab-panel.active').id]).click());
    document.querySelectorAll('.tab-btn').forEach(b => b.addEventListener('click', () => { top.hidden = !exportIds[b.dataset.tab]; }));
    if (QS.initDashboard) QS.initDashboard();
  });
})(globalThis);
