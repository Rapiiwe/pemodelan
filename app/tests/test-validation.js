/* Jalankan: node app/tests/test-validation.js */
['rng', 'validation'].forEach(f => require(`../js/engine/${f}.js`));
const { createRNG, analyticMMc, chiSquarePValue, chiSquareTest } = globalThis.QueueSim;
const check = (name, ok) => { console.log((ok ? 'LULUS ' : 'GAGAL ') + name); if (!ok) process.exitCode = 1; };
const near = (a, b, tol = 1e-6) => Math.abs(a - b) < tol;

const m1 = analyticMMc(0.5, 1, 1);
check('M/M/1 rho=0,5: Lq=0,5 Wq=1', near(m1.Lq, 0.5) && near(m1.Wq, 1));
const m3 = analyticMMc(2, 1, 3);
check('M/M/3 a=2: P0=1/9, Lq=8/9', near(m3.P0, 1 / 9) && near(m3.Lq, 8 / 9));
const d = analyticMMc(1.2, 0.8, 2);
check('default c=2: Wq=1,607 Lq=1,929', near(d.Wq, 1.607143, 1e-5) && near(d.Lq, 1.928571, 1e-5));
check('rho >= 1 -> tidak stabil', !analyticMMc(1.2, 0.8, 1).stable);

check('p-value tabel: (3,841; df1) dan (16,919; df9) = 0,05',
  near(chiSquarePValue(3.841, 1), 0.05, 1e-4) && near(chiSquarePValue(16.919, 9), 0.05, 1e-4));

const sample = (seed, f) => { const r = createRNG(seed); return Array.from({ length: 1000 }, () => f(r)); };
const good = chiSquareTest(sample(42, r => r.exponential(1.2)), { rate: 1.2 });
console.log(`Sampel eksponensial: chi2=${good.statistic.toFixed(2)} df=${good.df} p=${good.pValue.toFixed(3)}`);
check('data eksponensial diterima (seed 42)', good.fit && good.df === 9);
check('data seragam ditolak', !chiSquareTest(sample(42, r => r.uniform()), {}).fit);
check('rate diestimasi -> df=8', chiSquareTest(sample(42, r => r.exponential(1.2))).df === 8);
let reject = 0;
for (let s = 0; s < 1000; s++) if (!chiSquareTest(sample(s, r => r.exponential(1.2)), { rate: 1.2 }).fit) reject++;
console.log(`Tertolak ${reject} dari 1000 seed (harapan sekitar 50)`);
check('tingkat penolakan mendekati alpha 5%', reject > 30 && reject < 70);
