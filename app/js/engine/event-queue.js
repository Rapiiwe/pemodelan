/* event-queue.js — Future Event List berupa min-heap, terurut waktu.
   Waktu sama: event yang lebih dulu dimasukkan keluar lebih dulu. */
(function (root) {
  'use strict';
  const QS = root.QueueSim = root.QueueSim || {};

  class EventQueue {
    constructor() {
      this.heap = [];
      this.counter = 0; // nomor urut untuk memecah waktu yang sama
    }

    isEmpty() { return this.heap.length === 0; }

    push(event) {
      if (!Number.isFinite(event.time)) throw new RangeError('event.time harus angka berhingga');
      const h = this.heap;
      const node = { event, seq: this.counter++ };
      let i = h.length;
      // naikkan: geser induk ke bawah selama node lebih awal
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (!before(node, h[parent])) break;
        h[i] = h[parent];
        i = parent;
      }
      h[i] = node;
    }

    popMin() {
      const h = this.heap;
      if (h.length === 0) return undefined;
      const top = h[0];
      const last = h.pop();
      if (h.length > 0) {
        // turunkan: isi akar dengan elemen terakhir, tukar dengan anak terkecil
        let i = 0;
        while (true) {
          let child = 2 * i + 1;
          if (child >= h.length) break;
          if (child + 1 < h.length && before(h[child + 1], h[child])) child++;
          if (!before(h[child], last)) break;
          h[i] = h[child];
          i = child;
        }
        h[i] = last;
      }
      return top.event;
    }
  }

  function before(a, b) {
    return a.event.time < b.event.time || (a.event.time === b.event.time && a.seq < b.seq);
  }

  QS.EventQueue = EventQueue;
})(globalThis);
