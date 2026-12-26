/* engine/sensitivity.js — sweep satu parameter pada rentang tertentu (Tahap 12, tanpa DOM). */
(function (root) {
  'use strict';
  const QS = root.QueueSim = root.QueueSim || {};

  // range = { min, max, step }; paramName = 'c' | 'lambda' | 'mu'
  function runSensitivitySweep(baseParams, paramName, range) {
    const { min, max, step } = range;
    if (!(step > 0)) throw new RangeError('step harus > 0');
    if (!(max >= min)) throw new RangeError('max harus >= min');

    const values = [];
    for (let v = min; v <= max + 1e-9; v += step) {
      values.push(paramName === 'c' ? Math.round(v) : Number(v.toFixed(10)));
    }

    return values.map(value => {
      const params = { ...baseParams, [paramName]: value };
      return { value, scenario: QS.runScenario(params) };
    });
  }

  QS.runSensitivitySweep = runSensitivitySweep;
})(globalThis);
