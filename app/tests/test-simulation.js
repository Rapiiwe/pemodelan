/* Jalankan: node app/tests/test-simulation.js */
['rng', 'event-queue', 'simulation'].forEach(f => require(`../js/engine/${f}.js`));
const { runReplication } = globalThis.QueueSim;
const check = (name, ok) => { console.log((ok ? 'LULUS ' : 'GAGAL ') + name); if (!ok) process.exitCode = 1; };
const near = (a, b) => Math.abs(a - b) < 1e-9;

// Kasus hitung tangan: datang di menit 1, 2, 3; lama layan 4, 2, 3; T = 6
const fixed = () => {
  const a = [1, 1, 1, 99], s = [4, 2, 3];
  return { interarrival: () => a.shift(), service: () => s.shift() };
};
const hand = c => runReplication({ c, T: 6, trace: true, streams: fixed() });

const one = hand(1);
console.table(one.trace);
check('c=1: Wq=7/3, Lq=0.7, rho=0.9, maks antre=2, selesai menit 10',
  near(one.Wq, 7 / 3) && near(one.Lq, 0.7) && near(one.rho, 0.9) && one.maxQueue === 2 && one.endTime === 10);
const two = hand(2);
check('c=2: Wq=1/3, Lq=1/7, rho=9/14, selesai menit 7',
  near(two.Wq, 1 / 3) && near(two.Lq, 1 / 7) && near(two.rho, 9 / 14) && two.endTime === 7);

const p = { c: 2, lambda: 1.2, mu: 0.8, T: 480, seed: 42 };
const r = runReplication(p, 0);
check('seed sama -> hasil identik', JSON.stringify(r) === JSON.stringify(runReplication(p, 0)));
check('replikasi beda -> hasil beda', r.Wq !== runReplication(p, 1).Wq);
check('Little: Lq x waktu = total tunggu', Math.abs(r.Lq * r.endTime - r.Wq * r.served) < 1e-6);
check('rho dalam 0..1', r.rho > 0 && r.rho <= 1);
const three = runReplication({ ...p, c: 3 }, 0);
check('c=2 dan c=3 menerima pelanggan & lama layan sama',
  JSON.stringify(r.samples) === JSON.stringify(three.samples));
check('kasir lebih banyak -> Wq tidak naik', three.Wq <= r.Wq);
check('beban berlebih (c=1) tetap selesai, rho <= 1', runReplication({ ...p, c: 1 }, 0).rho <= 1);
console.log(`Contoh c=2: Wq=${r.Wq.toFixed(3)} Lq=${r.Lq.toFixed(3)} rho=${(r.rho * 100).toFixed(1)}% dilayani=${r.served}`);
