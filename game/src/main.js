// Lanternfall Tactics — boot, input, animation and turn flow.
// Click a warden, click blue/yellow tiles to move, hover a bracketed foe to
// preview the shot, click to fire. Tab cycles wardens, Space ends the turn.
(function () {
  'use strict';
  var LT = window.LT;
  var canvas = document.getElementById('game');
  canvas.width = LT.W; canvas.height = LT.H;
  var ctx = canvas.getContext('2d', { alpha: false });

  window.__consoleErrors = [];
  window.addEventListener('error', function (e) { window.__consoleErrors.push(String(e.message)); });

  var params = new URLSearchParams(window.location.search);
  var ui = {
    screen: 'menu', st: LT.newBattle(0, 20261213, 'normal'),
    missionIdx: 0, difficulty: 'normal',
    selected: null, hover: null, forecastTarget: null, mode: 'move',
    mouse: { x: -99, y: -99 }, buttons: [], particles: [], floaters: [], tracers: [],
    animating: false, undo: null, progress: { stars: [0, 0, 0] }, frame: 0
  };
  try {
    var saved = window.localStorage.getItem('lanternfall-progress');
    if (saved) ui.progress = JSON.parse(saved);
  } catch (e) { /* fresh profile is fine */ }

  function saveProgress() {
    try { window.localStorage.setItem('lanternfall-progress', JSON.stringify(ui.progress)); } catch (e) {}
  }
  function burst(x, y, color, n) {
    for (var i = 0; i < (n || 22); i++) {
      var a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 170;
      ui.particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
        life: 0.5 + Math.random() * 0.6, size: 2 + Math.random() * 3, color: color });
    }
  }
  function floater(unit, text, color) {
    var p = LT.tilePx(unit.x, unit.y);
    ui.floaters.push({ x: p.x + 32, y: p.y - 6, text: text, color: color, life: 1.15 });
  }
  function select(unit) {
    ui.selected = unit; ui.mode = 'move'; ui.forecastTarget = null;
    if (unit) LT.sound.select();
  }
  function firstReady() {
    return LT.alive(ui.st, 'hero').filter(function (u) { return u.ap > 0; })[0] || LT.alive(ui.st, 'hero')[0] || null;
  }
  function startMission(idx, seed) {
    ui.missionIdx = idx;
    ui.st = LT.newBattle(idx, seed || (20261213 + idx * 7919), ui.difficulty);
    ui.screen = 'battle'; ui.undo = null; ui.particles = []; ui.floaters = []; ui.tracers = [];
    select(firstReady());
    LT.log(ui.st, ui.st.mission.objective, 'good');
    LT.sound.turn();
  }

  // ---- animated application of engine events ----
  function animateMove(unit, path, done) {
    if (!path || path.length < 2) { unit.px = unit.x; unit.py = unit.y; done && done(); return; }
    ui.animating = true;
    var i = 1;
    (function step() {
      if (i >= path.length) { ui.animating = false; done && done(); return; }
      var from = path[i - 1], to = path[i], t0 = performance.now();
      (function tick(now) {
        var t = Math.min(1, (now - t0) / 130);
        unit.px = from.x + (to.x - from.x) * t;
        unit.py = from.y + (to.y - from.y) * t;
        if (t < 1) requestAnimationFrame(tick);
        else { i++; step(); }
      })(t0);
    })();
  }
  function showEvent(ev) {
    if (!ev) return;
    if (ev.type === 'shot') {
      var a = LT.tilePx(ev.shooter.x, ev.shooter.y), b = LT.tilePx(ev.target.x, ev.target.y);
      ui.tracers.push({ x1: a.x + 32, y1: a.y + 28, x2: b.x + 32, y2: b.y + 28, life: 1 });
      LT.sound.shot();
      if (ev.hit) {
        LT.sound.hit();
        burst(b.x + 32, b.y + 30, ev.crit ? '#ffd23f' : '#ff8a6b', ev.crit ? 34 : 20);
        floater(ev.target, (ev.crit ? 'CRIT ' : '') + '-' + ev.damage, ev.crit ? '#ffd23f' : '#ff9d8a');
        if (ev.killed) floater(ev.target, 'DOWN!', '#ffffff');
      } else {
        LT.sound.miss();
        floater(ev.target, 'MISS ' + ev.roll + '/' + ev.forecast.hit, '#a9bcd4');
      }
    } else if (ev.type === 'grenade') {
      var p = LT.tilePx(ev.x, ev.y);
      LT.sound.boom(); burst(p.x + 32, p.y + 32, '#ff7a59', 44); burst(p.x + 32, p.y + 32, '#ffd23f', 26);
      ev.hits.forEach(function (u) { floater(u, '-2 ♨', '#ffb59d'); });
    } else if (ev.type === 'heal') {
      LT.sound.heal(); floater(ev.target, '+' + ev.amount + ' HP', '#7ee787');
      var hp = LT.tilePx(ev.target.x, ev.target.y); burst(hp.x + 32, hp.y + 30, '#7ee787', 18);
    } else if (ev.type === 'bash') {
      LT.sound.hit(); floater(ev.target, 'BASHED!', '#ffd98a');
      ev.target.px = ev.target.x; ev.target.py = ev.target.y;
    }
    if (ui.st.over) onGameOver();
  }
  function onGameOver() {
    if (ui.st.over === 'won') {
      LT.sound.win();
      var stars = LT.stars(ui.st);
      if (stars > (ui.progress.stars[ui.missionIdx] || 0)) {
        ui.progress.stars[ui.missionIdx] = stars; saveProgress();
      }
    } else LT.sound.lose();
  }

  function afterPlayerAction() {
    LT.refreshIntents(ui.st);
    if (ui.st.over) { onGameOver(); return; }
    if (ui.selected && ui.selected.ap <= 0) {
      var next = firstReady();
      if (next && next.ap > 0) select(next);
    }
  }

  function playerMove(unit, tx, ty) {
    var blue = LT.reachable(ui.st, unit, unit.move);
    var reach = blue, cost = 1;
    if (!blue.has(LT.key(tx, ty))) {
      if (unit.ap < 2) return;
      reach = LT.reachable(ui.st, unit, unit.move * 2); cost = 2;
      if (!reach.has(LT.key(tx, ty))) return;
    }
    var path = LT.pathTo(reach, tx, ty);
    ui.undo = { unit: unit, x: unit.x, y: unit.y, ap: unit.ap, aimed: unit.aimed };
    unit.x = tx; unit.y = ty; unit.ap -= cost; unit.aimed = false; // moving spoils the aim
    LT.sound.move();
    animateMove(unit, path, function () {
      LT.overwatchReactions(ui.st, unit).forEach(showEvent);
      afterPlayerAction();
    });
  }
  function playerAttack(unit, foe) {
    var f = LT.forecast(ui.st, unit, foe);
    if (!f.inRange || !f.los || unit.ap <= 0) return;
    unit.ap = 0; ui.undo = null;
    showEvent(LT.resolveAttack(ui.st, unit, foe));
    afterPlayerAction();
  }
  function useAbility(unit) {
    if (!unit || unit.ap <= 0 || unit.cd > 0) return;
    if (unit.abilityKey === 'overwatch') {
      unit.ap = 0; unit.overwatch = true;
      LT.log(ui.st, unit.name + ' settles into overwatch.', 'dim');
      LT.sound.select(); afterPlayerAction();
    } else if (unit.abilityKey === 'grenade') {
      ui.mode = ui.mode === 'grenade' ? 'move' : 'grenade';
    } else if (unit.abilityKey === 'heal') {
      ui.mode = ui.mode === 'heal' ? 'move' : 'heal';
    } else if (unit.abilityKey === 'bash' || unit.abilityKey === 'flank') {
      ui.mode = ui.mode === 'strike' ? 'move' : 'strike';
    }
  }

  function endPlayerTurn() {
    if (ui.st.phase !== 'player' || ui.animating || ui.st.over) return;
    ui.st.phase = 'enemy'; ui.forecastTarget = null; ui.undo = null;
    LT.sound.turn();
    LT.startSideTurn(ui.st, 'foe');
    var foes = LT.alive(ui.st, 'foe').slice();
    var idx = 0;
    ui.animating = true;
    (function nextFoe() {
      if (ui.st.over || idx >= foes.length) {
        ui.animating = false;
        if (!ui.st.over) {
          ui.st.turn++; ui.st.phase = 'player';
          LT.startSideTurn(ui.st, 'hero');
          select(firstReady());
          LT.log(ui.st, 'Round ' + ui.st.turn + ' — your move, warden.', 'good');
          LT.sound.turn();
        } else onGameOver();
        return;
      }
      var foe = foes[idx++];
      if (!foe.alive) { nextFoe(); return; }
      var actions = LT.planActivation(ui.st, foe);
      var ai = 0;
      (function nextAction() {
        if (ai >= actions.length || ui.st.over) { setTimeout(nextFoe, 180); return; }
        var action = actions[ai++];
        if (action.type === 'move') {
          var ev = LT.applyAction(ui.st, foe, action);
          animateMove(foe, ev.path, function () {
            ui.animating = true;
            LT.overwatchReactions(ui.st, foe).forEach(showEvent);
            setTimeout(nextAction, 120);
          });
        } else {
          showEvent(LT.applyAction(ui.st, foe, action));
          setTimeout(nextAction, 380);
        }
      })();
    })();
  }

  // ---- input ----
  function canvasPos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * LT.W / r.width, y: (e.clientY - r.top) * LT.H / r.height };
  }
  function tileFromPos(p) {
    var x = Math.floor((p.x - LT.BX) / LT.TILE), y = Math.floor((p.y - LT.BY) / LT.TILE);
    return (x >= 0 && y >= 0 && x < LT.COLS && y < LT.ROWS) ? { x: x, y: y } : null;
  }
  canvas.addEventListener('mousemove', function (e) {
    ui.mouse = canvasPos(e);
    ui.hover = tileFromPos(ui.mouse);
    if (ui.screen === 'battle' && ui.selected && ui.hover && ui.st.phase === 'player') {
      var u = LT.unitAt(ui.st, ui.hover.x, ui.hover.y);
      ui.forecastTarget = (u && u.side === 'foe') ? u : ui.forecastTarget;
      if (u && u.side === 'hero') ui.forecastTarget = null;
    }
  });
  canvas.addEventListener('click', function (e) {
    LT.sound.unlock();
    var p = canvasPos(e); ui.mouse = p;
    for (var i = ui.buttons.length - 1; i >= 0; i--) {
      var b = ui.buttons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { handleButton(b.id); return; }
    }
    if (ui.screen !== 'battle' || ui.animating || ui.st.phase !== 'player' || ui.st.over) return;
    var tile = tileFromPos(p);
    if (!tile) return;
    var clicked = LT.unitAt(ui.st, tile.x, tile.y);
    var sel = ui.selected;
    if (ui.mode === 'grenade' && sel) {
      if (Math.abs(tile.x - sel.x) + Math.abs(tile.y - sel.y) <= LT.TUNING.grenadeRange) {
        sel.ap = 0; sel.cd = 3; ui.mode = 'move'; ui.undo = null;
        showEvent(LT.applyGrenade(ui.st, sel, tile.x, tile.y));
        afterPlayerAction();
      }
      return;
    }
    if (ui.mode === 'heal' && sel && clicked && clicked.side === 'hero') {
      if (LT.dist(sel, clicked) <= 4) {
        sel.ap = 0; ui.mode = 'move'; ui.undo = null;
        showEvent(LT.applyHeal(ui.st, sel, clicked));
        afterPlayerAction();
      }
      return;
    }
    if (clicked && clicked.side === 'hero') { select(clicked); return; }
    if (clicked && clicked.side === 'foe' && sel && sel.ap > 0) {
      if (ui.mode === 'strike' && sel.abilityKey === 'bash' && LT.dist(sel, clicked) === 1) {
        sel.ap = 0; sel.cd = 2; ui.mode = 'move'; ui.undo = null;
        showEvent(LT.applyBash(ui.st, sel, clicked));
        afterPlayerAction();
      } else {
        ui.mode = 'move';
        playerAttack(sel, clicked);
      }
      return;
    }
    if (sel && sel.ap > 0 && !clicked) playerMove(sel, tile.x, tile.y);
  });
  function handleButton(id) {
    if (id.indexOf('mission-') === 0) { startMission(parseInt(id.slice(8), 10)); return; }
    if (id.indexOf('diff-') === 0) { ui.difficulty = id.slice(5); LT.sound.select(); return; }
    if (id === 'skirmish') { startMission(Math.floor(Math.random() * 3), Math.floor(Math.random() * 1e9)); return; }
    if (id === 'end-turn') endPlayerTurn();
    else if (id === 'ability') useAbility(ui.selected);
    else if (id === 'overwatch-btn' && ui.selected && ui.selected.ap > 0) {
      ui.selected.ap = 0; ui.selected.overwatch = true;
      LT.log(ui.st, ui.selected.name + ' settles into overwatch.', 'dim');
      afterPlayerAction();
    } else if (id === 'aim-btn' && ui.selected && ui.selected.ap > 0 && !ui.selected.aimed) {
      ui.selected.ap -= 1; ui.selected.aimed = true;
      LT.log(ui.st, ui.selected.name + ' takes aim — +10 on the next shot.', 'good');
      LT.sound.select();
      afterPlayerAction();
    } else if (id === 'undo' && ui.undo) {
      var u = ui.undo.unit;
      u.x = ui.undo.x; u.y = ui.undo.y; u.px = u.x; u.py = u.y; u.ap = ui.undo.ap; u.aimed = !!ui.undo.aimed;
      ui.undo = null; select(u);
    } else if (id === 'wait') cycleWarden();
    else if (id === 'next-mission') startMission(Math.min(2, ui.missionIdx + 1));
    else if (id === 'retry') startMission(ui.missionIdx);
    else if (id === 'menu') { ui.screen = 'menu'; }
  }
  function cycleWarden() {
    var heroes = LT.alive(ui.st, 'hero');
    if (!heroes.length) return;
    var idx = heroes.indexOf(ui.selected);
    for (var i = 1; i <= heroes.length; i++) {
      var cand = heroes[(idx + i) % heroes.length];
      if (cand.ap > 0) { select(cand); return; }
    }
    select(heroes[(idx + 1) % heroes.length]);
  }
  window.addEventListener('keydown', function (e) {
    LT.sound.unlock();
    if (ui.screen === 'menu') {
      if (e.key >= '1' && e.key <= '3') startMission(parseInt(e.key, 10) - 1);
      return;
    }
    if (e.key === 'Tab') { e.preventDefault(); cycleWarden(); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); endPlayerTurn(); }
    else if (e.key === '1') useAbility(ui.selected);
    else if (e.key === '2') handleButton(ui.selected && ui.selected.abilityKey === 'overwatch' ? 'aim-btn' : 'overwatch-btn');
    else if (e.key === 'Escape') { ui.mode = 'move'; ui.forecastTarget = null; }
    else if (e.key === 'm' || e.key === 'M') LT.sound.toggleMute();
    else if (e.key === 'r' || e.key === 'R') startMission(ui.missionIdx);
  });

  // ---- loop ----
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    ui.frame++; ui.buttons = [];
    ui.particles = ui.particles.filter(function (p) { return p.life > 0; });
    ui.particles.forEach(function (p) {
      p.life -= dt * 0.8; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 26 * dt;
    });
    ui.floaters = ui.floaters.filter(function (f) { return f.life > 0; });
    ui.floaters.forEach(function (f) { f.life -= dt; f.y -= 34 * dt; });
    ui.tracers = ui.tracers.filter(function (t) { return t.life > 0; });
    ui.tracers.forEach(function (t) { t.life -= dt * 2.6; });
    ui.st.units.forEach(function (u) { if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.4); });
    if (ui.screen === 'menu') LT.drawMissionSelect(ctx, ui, ui.frame);
    else { LT.drawBoard(ctx, ui, ui.frame); LT.drawHUD(ctx, ui); }
    if (ui.frame === 3) window.__shotReady = true;
    requestAnimationFrame(frame);
  }

  var shot = params.get('shot');
  if (shot) LT.stageShot(ui, shot);
  else if (params.get('mission')) startMission(Math.min(2, Math.max(0, parseInt(params.get('mission'), 10) - 1 || 0)));
  window.__GAME__ = { ready: true, ui: ui, LT: LT };
  requestAnimationFrame(frame);
})();
