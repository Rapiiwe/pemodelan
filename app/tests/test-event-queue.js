/* Jalankan: node app/tests/test-event-queue.js */
require('../js/engine/rng.js');
require('../js/engine/event-queue.js');
const { createRNG, EventQueue } = globalThis.QueueSim;
const check = (name, ok) => { console.log((ok ? 'LULUS ' : 'GAGAL ') + name); if (!ok) process.exitCode = 1; };

const rng = createRNG(7), q = new EventQueue(), pending = [];
let ok = true;
// campur push dan pop secara acak, bandingkan dengan minimum hasil pencarian biasa
for (let i = 0; i < 20000; i++) {
  if (pending.length === 0 || rng.uniform() < 0.55) {
    const t = Math.floor(rng.uniform() * 500); // sengaja banyak waktu kembar
    q.push({ time: t, id: i });
    pending.push({ time: t, id: i });
  } else {
    pending.sort((a, b) => a.time - b.time || a.id - b.id);
    ok = ok && q.popMin().id === pending.shift().id;
  }
}
check('push/pop acak selalu urut waktu (waktu kembar: FIFO)', ok);
let prev = -Infinity, n = 0;
while (!q.isEmpty()) { const t = q.popMin().time; if (t < prev) ok = false; prev = t; n++; }
check('pengosongan antrean urut naik', ok && n === pending.length);
check('popMin saat kosong -> undefined', q.popMin() === undefined);
