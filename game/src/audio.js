// Lanternfall Tactics — synthesized sound, zero audio files.
(function (g) {
  'use strict';
  var LT = g.LT = g.LT || {};
  var ctx = null, muted = false;

  function ensure() {
    if (ctx || typeof window === 'undefined') return ctx;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (muted || !ensure()) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol || 0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  LT.sound = {
    unlock: function () { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
    select: function () { tone(660, 0.07, 'triangle', 0.05); },
    move: function () { tone(220, 0.12, 'sine', 0.05, 330); },
    shot: function () { tone(880, 0.14, 'square', 0.045, 180); },
    hit: function () { tone(140, 0.2, 'sawtooth', 0.09, 70); },
    miss: function () { tone(520, 0.16, 'sine', 0.05, 240); },
    boom: function () { tone(90, 0.4, 'sawtooth', 0.14, 40); },
    heal: function () { tone(523, 0.25, 'sine', 0.06, 784); },
    turn: function () { tone(392, 0.18, 'triangle', 0.06, 587); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.3, 'triangle', 0.08); }, i * 130); }); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { setTimeout(function () { tone(f, 0.35, 'triangle', 0.08); }, i * 160); }); }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = LT;
})(typeof window !== 'undefined' ? window : globalThis);
