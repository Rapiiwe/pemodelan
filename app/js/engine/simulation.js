/* simulation.js — satu replikasi DES antrean M/M/c (tanpa DOM).
   Kedatangan berhenti di T, antrean yang tersisa dilayani sampai habis.
   params: { c, lambda, mu, T, seed, warmup?, trace?, streams? }
   streams (opsional, untuk uji/data lapangan): { interarrival(), service() } */
(function (root) {
  'use strict';
  const QS = root.QueueSim = root.QueueSim || {};

  function runReplication(params, seedOffset = 0) {
    const { c, lambda, mu, T, seed, warmup = 0, trace = false } = params;
    if (!Number.isInteger(c) || c < 1) throw new RangeError('c harus bilangan bulat >= 1');
    if (!(T > 0) || !(warmup >= 0 && warmup < T)) throw new RangeError('butuh T > 0 dan 0 <= warmup < T');

    let streams = params.streams;
    if (!streams) {
      const s = (seed + seedOffset) >>> 0;
      const a = QS.createRNG(QS.deriveSeed(s, 1));
      const b = QS.createRNG(QS.deriveSeed(s, 2));
      streams = { interarrival: () => a.exponential(lambda), service: () => b.exponential(mu) };
    }

    const fel = new QS.EventQueue();
    const busy = new Array(c).fill(false);
    const queue = [];
    let head = 0;               // indeks terdepan antrean (pengganti shift)
    let clock = 0, nBusy = 0;
    let queueArea = 0, busyArea = 0, maxQueue = 0;
    const customers = [];       // { arrival, service, wait }
    const interarrivals = [];
    const queueSeries = [[0, 0]];
    const log = [];

    function scheduleArrival() {
      const gap = streams.interarrival();
      interarrivals.push(gap);
      if (clock + gap <= T) fel.push({ time: clock + gap, type: 'ARRIVAL' });
    }

    function startService(cust, server) {
      busy[server] = true;
      nBusy++;
      cust.wait = clock - cust.arrival;
      fel.push({ time: clock + cust.service, type: 'DEPARTURE', server });
    }

    scheduleArrival();

    while (!fel.isEmpty()) {
      const ev = fel.popMin();
      // luas di bawah kurva, hanya bagian setelah warm-up
      const dt = Math.max(0, ev.time - Math.max(clock, warmup));
      queueArea += dt * (queue.length - head);
      busyArea += dt * nBusy;
      // antrean yang terbawa melewati batas warm-up ikut dihitung maksimumnya
      if (dt > 0) maxQueue = Math.max(maxQueue, queue.length - head);
      clock = ev.time;

      if (ev.type === 'ARRIVAL') {
        // waktu layan diambil saat datang: pelanggan ke-i sama di semua skenario
        const cust = { arrival: clock, service: streams.service(), wait: 0 };
        customers.push(cust);
        const idle = busy.indexOf(false);
        if (idle !== -1) startService(cust, idle);
        else queue.push(cust);
        scheduleArrival();
      } else {
        busy[ev.server] = false;
        nBusy--;
        if (head < queue.length) startService(queue[head++], ev.server);
      }

      const len = queue.length - head;
      if (len !== queueSeries[queueSeries.length - 1][1]) queueSeries.push([clock, len]);
      if (trace) log.push({ waktu: clock, event: ev.type, antre: len, sibuk: nBusy });
    }

    const endTime = Math.max(T, clock);
    const span = endTime - warmup;
    const counted = customers.filter(k => k.arrival >= warmup);
    const waits = counted.map(k => k.wait);

    return {
      Wq: waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : 0,
      maxWait: waits.reduce((m, w) => Math.max(m, w), 0),
      Lq: queueArea / span,
      maxQueue,
      rho: busyArea / (c * span),   // pecahan 0..1
      served: counted.length,
      endTime,
      waits,
      queueSeries,
      samples: { interarrival: interarrivals, service: customers.map(k => k.service) },
      trace: log
    };
  }

  QS.runReplication = runReplication;
})(globalThis);
