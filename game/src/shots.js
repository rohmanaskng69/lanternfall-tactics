// Lanternfall Tactics — deterministic screenshot staging (?shot=cover etc).
// Each mode freezes a real mid-battle state of the actual game, rich enough
// to read at thumbnail size: grid, move rings, turn order, forecast, boss.
(function (g) {
  'use strict';
  var LT = g.LT = g.LT || {};

  function place(st, name, x, y, hp) {
    var u = st.units.filter(function (z) { return z.name === name || z.title === name; })[0];
    if (u) { u.x = x; u.y = y; u.px = x; u.py = y; if (hp) u.hp = hp; }
    return u;
  }
  function foeAt(st, idx, x, y, hp) {
    var foes = st.units.filter(function (z) { return z.side === 'foe'; });
    var u = foes[idx];
    if (u) { u.x = x; u.y = y; u.px = x; u.py = y; if (hp) u.hp = hp; }
    return u;
  }

  LT.stageShot = function (ui, mode) {
    if (mode === 'mission') { ui.screen = 'menu'; return; }
    var missionIdx = mode === 'boss' ? 2 : (mode === 'forecast' ? 1 : 0);
    var st = LT.newBattle(missionIdx, 20261213, 'normal');
    ui.st = st; ui.screen = 'battle'; ui.mode = 'move'; ui.undo = null;
    st.turn = mode === 'boss' ? 6 : 3;
    st.kills = mode === 'boss' ? 4 : 2;
    st.shotsFired = 11; st.shotsHit = 8;

    if (mode === 'cover') {
      // Mid-battle on the pier: squad advanced, arbalist selected, rings out.
      place(st, 'Bram', 4, 4, 11); place(st, 'Sella', 3, 2, 9);
      place(st, 'Odo', 3, 6, 8); place(st, 'Ines', 2, 5, 10); place(st, 'Pell', 5, 3, 7);
      foeAt(st, 0, 8, 3, 5); foeAt(st, 1, 9, 6, 8); foeAt(st, 2, 10, 4, 7);
      foeAt(st, 3, 7, 5, 3); foeAt(st, 4, 10, 1, 6); foeAt(st, 5, 10, 7, 13);
      ui.selected = place(st, 'Sella', 3, 2, 9);
      ui.hover = { x: 5, y: 2 };
      ui.forecastTarget = st.units.filter(function (z) { return z.side === 'foe'; })[0];
      LT.log(st, 'Pell flanks the Tide Husk — crit window open!', 'good');
      LT.log(st, 'Brine Spitter burns Bram for 1.', 'bad');
      LT.log(st, 'Sella hits Tide Husk for 4.', 'good');
    } else if (mode === 'forecast') {
      // Rooftops: forecast panel open on a flanked spitter.
      place(st, 'Bram', 5, 4, 12); place(st, 'Sella', 4, 1, 9);
      place(st, 'Odo', 3, 6, 9); place(st, 'Ines', 3, 4, 10); place(st, 'Pell', 6, 6, 10);
      foeAt(st, 0, 8, 2, 4); foeAt(st, 1, 9, 7, 7); foeAt(st, 2, 8, 4, 8);
      foeAt(st, 3, 10, 4, 8); foeAt(st, 4, 9, 5, 16); foeAt(st, 5, 8, 6, 6); foeAt(st, 6, 7, 2, 8);
      ui.selected = place(st, 'Sella', 4, 1, 9);
      ui.hover = { x: 8, y: 2 };
      ui.forecastTarget = st.units.filter(function (z) { return z.side === 'foe'; })[0];
      LT.log(st, 'High deck + lantern light: Sella cannot miss much.', 'good');
      LT.log(st, 'Fog Wraith is hunting Ines — move her!', 'bad');
    } else if (mode === 'boss') {
      // Mother of Low Water, ember-jar blast preview over her brood.
      place(st, 'Bram', 4, 4, 9); place(st, 'Sella', 2, 2, 9);
      place(st, 'Odo', 4, 6, 8); place(st, 'Ines', 2, 6, 7); place(st, 'Pell', 5, 5, 6);
      foeAt(st, 0, 8, 4, 19); foeAt(st, 1, 7, 3, 5); foeAt(st, 2, 7, 5, 8);
      foeAt(st, 3, 10, 1, 7); foeAt(st, 4, 10, 7, 4); foeAt(st, 5, 6, 4, 8);
      ui.selected = place(st, 'Odo', 4, 6, 8);
      ui.mode = 'grenade';
      ui.hover = { x: 8, y: 4 };
      ui.forecastTarget = null;
      LT.log(st, 'Mother of Low Water rises — 19 HP left!', 'bad');
      LT.log(st, 'Odo readies an ember jar: splash 2 + burn.', 'good');
    }
    st.units.forEach(function (u) { u.px = u.x; u.py = u.y; u.ap = u.side === 'hero' ? 2 : 2; });
    if (ui.selected) ui.selected.ap = 2;
    LT.refreshIntents(st);
    // A frozen burst of lantern motes so the still frame feels alive.
    var rng = LT.mulberry32(4242);
    for (var i = 0; i < 46; i++) {
      ui.particles.push({
        x: LT.BX + rng() * LT.COLS * LT.TILE, y: LT.BY + rng() * LT.ROWS * LT.TILE,
        vx: 0, vy: -6 - rng() * 12, life: 0.35 + rng() * 0.6,
        size: 1.6 + rng() * 2.4, color: rng() > 0.4 ? '#ffd98a' : '#3fd9c0'
      });
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = LT;
})(typeof window !== 'undefined' ? window : globalThis);
