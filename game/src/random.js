// Lanternfall Tactics — seeded RNG (mulberry32) so runs and shots reproduce.
(function (g) {
  'use strict';
  var LT = g.LT = g.LT || {};

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  LT.mulberry32 = mulberry32;

  // Frame-rate independent damping (half-life in seconds).
  LT.damp = function (x, target, halfLife, dt) {
    return target + (x - target) * Math.pow(2, -dt / halfLife);
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = LT;
})(typeof window !== 'undefined' ? window : globalThis);
