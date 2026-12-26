/* Jalankan: node app/tests/test-rng.js */
require('../js/engine/rng.js');
const { createRNG, deriveSeed } = globalThis.QueueSim;
const take = (seed, n = 5) => { const r = createRNG(seed); return Array.from({ length: n }, () => r.uniform()); };
const check = (name, ok) => { console.log((ok ? 'LULUS ' : 'GAGAL ') + name); if (!ok) process.exitCode = 1; };

check('seed sama -> urutan identik', String(take(42)) === String(take(42)));
check('seed beda -> urutan beda', String(take(42)) !== String(take(43)));
check('aliran kedatangan != pelayanan', deriveSeed(42, 1) !== deriveSeed(42, 2));

const rate = 1.2, N = 100000, r = createRNG(42);
const x = Array.from({ length: N }, () => r.exponential(rate));
const mean = x.reduce((a, b) => a + b, 0) / N;
const sd = Math.sqrt(x.reduce((a, b) => a + (b - mean) ** 2, 0) / (N - 1));
console.log(`mean=${mean.toFixed(4)} sd=${sd.toFixed(4)} teori=${(1 / rate).toFixed(4)}`);
check('mean mendekati 1/rate (±2%)', Math.abs(mean * rate - 1) < 0.02);
check('sd mendekati 1/rate (±2%)', Math.abs(sd * rate - 1) < 0.02);
check('semua nilai >= 0 dan berhingga', x.every(v => v >= 0 && Number.isFinite(v)));

console.log('Histogram (lebar bin 0,4 menit):');
for (let k = 0; k < 8; k++) {
  const n = x.filter(v => v >= k * 0.4 && v < (k + 1) * 0.4).length;
  console.log((k * 0.4).toFixed(1).padStart(4), '#'.repeat(Math.round(n / N * 100)));
}
