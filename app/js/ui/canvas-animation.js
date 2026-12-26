/* ui/canvas-animation.js — animasi pergerakan pelanggan (Tahap 9, nilai tambah).
   Direkonstruksi dari hasil replikasi pertama (samples + waits), tanpa mengubah
   engine/simulation.js: arrival_i = jumlah kumulatif interarrival, serviceStart_i =
   arrival_i + wait_i (wait sudah dihitung engine), server dipilih dengan aturan
   "kasir yang paling dulu bebas" — hasilnya valid secara FIFO walau indeks kasir
   bisa berbeda dari proses internal engine (murni untuk visualisasi). */
(function (root) {
  'use strict';
  const QS = root.QueueSim = root.QueueSim || {};
  const MAX_CUSTOMERS = 300;

  function buildTimeline(first, c) {
    const n = Math.min(first.waits.length, MAX_CUSTOMERS);
    const interarrival = first.samples.interarrival;
    const serviceDur = first.samples.service;
    const waits = first.waits;

    const customers = [];
    let t = 0;
    for (let i = 0; i < n; i++) {
      t += interarrival[i];
      const arrival = t;
      const wait = waits[i];
      const serviceStart = arrival + wait;
      const serviceEnd = serviceStart + serviceDur[i];
      customers.push({ id: i, arrival, wait, serviceStart, serviceEnd, server: 0 });
    }

    const freeAt = new Array(c).fill(0);
    for (const cust of customers) {
      let best = 0;
      for (let s = 1; s < c; s++) if (freeAt[s] < freeAt[best]) best = s;
      cust.server = best;
      freeAt[best] = cust.serviceEnd;
    }

    const truncated = first.waits.length > MAX_CUSTOMERS;
    const endTime = customers.length ? customers[customers.length - 1].serviceEnd : 0;
    return { customers, c, endTime, truncated };
  }

  class QueueAnimator {
    constructor(canvas, clockLabelEl) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.clockLabelEl = clockLabelEl;
      this.timeline = null;
      this.clock = 0;
      this.speed = 1;       // menit simulasi per detik nyata
      this.playing = false;
      this.lastTs = null;
      this._raf = null;
      this._loop = this._loop.bind(this);
    }

    load(first, c) {
      this.pause();
      this.timeline = buildTimeline(first, c);
      this.clock = 0;
      this.draw();
    }

    setSpeed(x) { this.speed = x; }

    play() {
      if (!this.timeline || this.playing) return;
      if (this.clock >= this.timeline.endTime) this.clock = 0;
      this.playing = true;
      this.lastTs = null;
      this._raf = requestAnimationFrame(this._loop);
    }

    pause() {
      this.playing = false;
      if (this._raf) cancelAnimationFrame(this._raf);
      this._raf = null;
    }

    _loop(ts) {
      if (!this.playing) return;
      if (this.lastTs == null) this.lastTs = ts;
      const dtReal = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      this.clock += dtReal * this.speed;
      if (this.timeline && this.clock >= this.timeline.endTime) {
        this.clock = this.timeline.endTime;
        this.playing = false;
      }
      this.draw();
      if (this.playing) this._raf = requestAnimationFrame(this._loop);
    }

    draw() {
      const { ctx, canvas } = this;
      const W = canvas.width, H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      if (this.clockLabelEl) {
        this.clockLabelEl.textContent = `t = ${this.clock.toFixed(1)} mnt` +
          (this.timeline && this.timeline.truncated ? ' (300 pelanggan pertama)' : '');
      }
      if (!this.timeline) return;
      const { customers, c } = this.timeline;
      const clock = this.clock;

      const waiting = customers.filter(k => k.arrival <= clock && clock < k.serviceStart);
      const busy = new Set(customers.filter(k => k.serviceStart <= clock && clock < k.serviceEnd).map(k => k.server));
      const qx = 20, qw = W - 220, mid = H / 2;
      const rowH = Math.min(36, (H - 10) / c), top = mid - c * rowH / 2;
      ctx.strokeStyle = '#e2e8f0';
      for (let x = 24; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      const box = (x, y, w, h, fill, line) => {
        ctx.fillStyle = fill; ctx.strokeStyle = line;
        ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
      };
      box(qx, mid - 28, qw, 56, '#ffffff', '#cbd5e1');
      ctx.textAlign = 'left';
      ctx.font = '11px Inter, sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.fillText('Antrean FIFO', qx, mid - 36);
      for (let s = 0; s < c; s++) {
        const x = W - 140, y = top + s * rowH + 2, on = busy.has(s);
        ctx.strokeStyle = '#cbd5e1';
        ctx.beginPath(); ctx.moveTo(qx + qw, mid); ctx.lineTo(x, y + (rowH - 4) / 2); ctx.stroke();
        box(x, y, 120, rowH - 4, on ? '#ecfdf5' : '#f8fafc', on ? '#059669' : '#cbd5e1');
        ctx.fillStyle = on ? '#065f46' : '#64748b';
        ctx.fillText(`C${s + 1}  ${on ? 'Aktif' : 'Idle'}`, x + 10, y + rowH / 2 + 2);
      }
      const shown = Math.floor((qw - 60) / 26);
      waiting.slice(0, shown).forEach((k, idx) => this._drawCustomer(qx + qw - 20 - idx * 26, mid, '#2563eb', 'P' + (k.id + 1)));
      ctx.fillStyle = '#475569';
      if (waiting.length > shown) ctx.fillText(`+${waiting.length - shown}`, qx + 8, mid + 4);
    }

    _drawCustomer(x, y, color, label) {
      const { ctx } = this;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '9px sans-serif';
      ctx.fillText(label, x, y + 3);
      ctx.textAlign = 'left'; ctx.font = '11px Inter, sans-serif';
    }
  }

  Object.assign(QS, { QueueAnimator, buildTimeline });
})(globalThis);
