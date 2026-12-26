/* rng.js — PRNG Mulberry32 (seedable) + sampler distribusi.
   Script biasa (bukan ES module) agar jalan lewat file://. */
(function (root) {
  'use strict';
  const QS = root.QueueSim = root.QueueSim || {};

  function createRNG(seed) {
    let state = seed >>> 0; // paksa jadi integer 32-bit tanpa tanda

    // Mulberry32: bilangan acak seragam pada [0, 1)
    function uniform() {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    // Inverse transform: X = -ln(1 - U) / rate.
    // Dipakai 1 - U (bukan U) karena U bisa 0 dan ln(0) = -Infinity.
    function exponential(rate) {
      if (!(rate > 0)) throw new RangeError('rate harus > 0');
      return -Math.log(1 - uniform()) / rate;
    }

    return { uniform, exponential };
  }

  // Seed turunan untuk aliran terpisah (streamId: 1 = kedatangan, 2 = pelayanan).
  // Hash diacak supaya aliran antar-replikasi tidak saling bertumpuk.
  function deriveSeed(seed, streamId) {
    let h = (seed ^ Math.imul(streamId, 0x9E3779B9)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B);
    h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35);
    return (h ^ (h >>> 16)) >>> 0;
  }

  QS.createRNG = createRNG;
  QS.deriveSeed = deriveSeed;
})(globalThis);
