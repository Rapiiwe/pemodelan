/* Jalankan: node app/tests/test-replication.js  (beberapa detik) */
['rng', 'event-queue', 'simulation', 'validation', 'replication'].forEach(f => require(`../js/engine/${f}.js`));
const { runScenario, summarize, analyticMMc } = globalThis.QueueSim;
const check = (name, ok) => { console.log((ok ? 'LULUS ' : 'GAGAL ') + name); if (!ok) process.exitCode = 1; };

const s = summarize([2, 4, 4, 4, 5, 5, 7, 9]);
check('mean=5, sd=2,138', s.mean === 5 && Math.abs(s.sd - 2.13809) < 1e-4);

const base = { lambda: 1.2, mu: 0.8, c: 2, seed: 42 };
const validate = (p) => {
  const sim = runScenario({ ...base, ...p, R: 1000, T: 5000, warmup: 500 });
  const an = analyticMMc(sim.params.lambda, sim.params.mu, sim.params.c);
  const rows = ['Wq', 'Lq', 'rho'].map(m => ({ metrik: m, simulasi: +sim[m].mean.toFixed(4),
    analitik: +an[m].toFixed(4), selisih_persen: +(Math.abs(sim[m].mean / an[m] - 1) * 100).toFixed(2) }));
  console.log(`\nc=${sim.params.c} lambda=${sim.params.lambda} mu=${sim.params.mu}`);
  console.table(rows);
  check('selisih < 5%', rows.every(x => x.selisih_persen < 5));
};
validate({});
validate({ c: 1, lambda: 0.5, mu: 1 });
validate({ c: 3 });

const run = p => runScenario({ ...base, T: 480, R: 30, ...p });
const d = run({});
console.log(`\nDemo (T=480, R=30, c=2): Wq=${d.Wq.mean.toFixed(3)} ± ${d.Wq.half.toFixed(3)}, SD=${d.Wq.sd.toFixed(3)}, rho=${(d.rho.mean * 100).toFixed(1)}%`);
check('30 replikasi, seed 42..71', d.replications.length === 30 && d.replications[29].seed === 71);
check('hasil reproducible', JSON.stringify(d) === JSON.stringify(run({})));
check('ekstrem rho=0,95: Wq melonjak', run({ lambda: 1.52 }).Wq.mean > 2 * d.Wq.mean);
check('ekstrem c=10: Wq mendekati 0', run({ c: 10 }).Wq.mean < 0.001);
let rejected = false; try { run({ R: 29 }); } catch { rejected = true; }
check('R < 30 ditolak', rejected);
