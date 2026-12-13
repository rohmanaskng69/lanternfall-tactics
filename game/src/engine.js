// Lanternfall Tactics — rules engine: grid, movement, sight, cover, forecast,
// abilities and the utility AI. Pure logic, no drawing: the same forecast
// function feeds the UI panel and the enemy brain, so what you preview is
// exactly what the AI reasons about.
(function (g) {
  'use strict';
  var LT = g.LT = g.LT || {};
  var T = LT.TUNING;

  function key(x, y) { return x + ',' + y; }
  function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  LT.key = key; LT.dist = dist; LT.clamp = clamp;

  function makeUnit(id, side, kind, x, y) {
    var d = side === 'hero' ? LT.CLASSES[kind] : LT.ENEMIES[kind];
    return {
      id: id, side: side, kind: kind,
      name: side === 'hero' ? LT.HERO_NAMES[kind] : d.name,
      title: d.name, glyph: d.glyph, color: d.color,
      x: x, y: y, px: x, py: y, hp: d.hp, maxHp: d.hp,
      move: d.move, range: d.range, dmg: d.dmg, aim: d.aim, speed: d.speed,
      ap: 2, alive: true, overwatch: false, aimed: false, burn: 0, cd: 0,
      ability: d.ability || null, abilityKey: d.abilityKey || null,
      intent: null, flash: 0
    };
  }

  // Build a fresh battle from a mission definition.
  LT.newBattle = function (missionIdx, seed, difficulty) {
    var m = LT.MISSIONS[missionIdx];
    var st = {
      missionIdx: missionIdx, mission: m, seed: seed || 20261213,
      rng: LT.mulberry32(seed || 20261213),
      difficulty: difficulty || 'normal',
      turn: 1, phase: 'player', wave: 1, waveSpawned: false,
      units: [], log: [], kills: 0, shotsFired: 0, shotsHit: 0,
      over: null, nextId: 1
    };
    LT.ROSTER.forEach(function (kind, i) {
      st.units.push(makeUnit(st.nextId++, 'hero', kind, m.heroes[i][0], m.heroes[i][1]));
    });
    m.foes.forEach(function (f) {
      st.units.push(makeUnit(st.nextId++, 'foe', f[0], f[1], f[2]));
    });
    if (st.difficulty === 'hard') st.units.forEach(function (u) { if (u.side === 'foe') u.aim += 5; });
    if (st.difficulty === 'easy') st.units.forEach(function (u) { if (u.side === 'foe') u.aim -= 8; });
    LT.refreshIntents(st);
    return st;
  };

  LT.tileAt = function (st, x, y) {
    if (x < 0 || y < 0 || x >= LT.COLS || y >= LT.ROWS) return 'x';
    return st.mission.map[y].charAt(x);
  };
  LT.unitAt = function (st, x, y) {
    for (var i = 0; i < st.units.length; i++) {
      var u = st.units[i];
      if (u.alive && u.x === x && u.y === y) return u;
    }
    return null;
  };
  LT.alive = function (st, side) {
    return st.units.filter(function (u) { return u.alive && u.side === side; });
  };
  function passable(st, x, y, self) {
    var t = LT.tileAt(st, x, y);
    if (t === 'c' || t === 'W' || t === 'x' || t === '*') return false;
    var occ = LT.unitAt(st, x, y);
    return !occ || occ === self;
  }
  function stepCost(st, x, y) { return LT.tileAt(st, x, y) === '~' ? 2 : 1; }

  // Dijkstra over the grid. Returns Map key -> {x,y,cost,prev} within budget.
  LT.reachable = function (st, unit, budget) {
    var seen = new Map(), frontier = [{ x: unit.x, y: unit.y, cost: 0, prev: null }];
    seen.set(key(unit.x, unit.y), frontier[0]);
    while (frontier.length) {
      frontier.sort(function (a, b) { return a.cost - b.cost; });
      var cur = frontier.shift();
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var i = 0; i < 4; i++) {
        var nx = cur.x + dirs[i][0], ny = cur.y + dirs[i][1];
        if (!passable(st, nx, ny, unit)) continue;
        var nc = cur.cost + stepCost(st, nx, ny);
        if (nc > budget) continue;
        var k = key(nx, ny), old = seen.get(k);
        if (old && old.cost <= nc) continue;
        var node = { x: nx, y: ny, cost: nc, prev: cur };
        seen.set(k, node); frontier.push(node);
      }
    }
    return seen;
  };
  LT.pathTo = function (reach, x, y) {
    var node = reach.get(key(x, y)), path = [];
    while (node) { path.unshift({ x: node.x, y: node.y }); node = node.prev; }
    return path;
  };

  // Bresenham line of sight. Full walls block, except a wall touching the
  // shooter or the target: units step out from their own cover to fire and
  // can be fired on in return (the classic step-out rule).
  LT.hasLOS = function (st, a, b) {
    var x0 = a.x, y0 = a.y, x1 = b.x, y1 = b.y;
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    var sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
    var x = x0, y = y0, guard = 0;
    while (!(x === x1 && y === y1) && guard++ < 64) {
      var e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
      if (x === x1 && y === y1) break;
      if (LT.tileAt(st, x, y) === 'W') {
        var nearA = Math.abs(x - a.x) + Math.abs(y - a.y) <= 1;
        var nearB = Math.abs(x - b.x) + Math.abs(y - b.y) <= 1;
        if (!nearA && !nearB) return false;
      }
    }
    return true;
  };

  // Directional cover: only a cover tile adjacent to the target on the side
  // facing the shooter counts. Returns {value, flanked, label}.
  LT.coverFor = function (st, shooter, target) {
    var best = 0, anyCover = false, label = 'No cover';
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var i = 0; i < 4; i++) {
      var cx = target.x + dirs[i][0], cy = target.y + dirs[i][1];
      var t = LT.tileAt(st, cx, cy);
      if (t !== 'c' && t !== 'W') continue;
      anyCover = true;
      // Cover helps only when it stands between target and shooter:
      // the cover direction must point toward the shooter.
      var dot = dirs[i][0] * (shooter.x - target.x) + dirs[i][1] * (shooter.y - target.y);
      if (dot > 0) {
        var v = t === 'W' ? T.coverFull : T.coverHalf;
        if (v > best) { best = v; label = t === 'W' ? 'Full cover' : 'Half cover'; }
      }
    }
    return { value: best, flanked: anyCover && best === 0, label: best ? label : (anyCover ? 'FLANKED' : 'No cover') };
  };

  // Is a tile lit by a hero lantern or a shrine?
  LT.isLit = function (st, x, y) {
    for (var r = 0; r < LT.ROWS; r++) for (var c = 0; c < LT.COLS; c++) {
      if (st.mission.map[r].charAt(c) === '*' &&
          Math.abs(c - x) + Math.abs(r - y) <= T.shrineRadius) return true;
    }
    var heroes = LT.alive(st, 'hero');
    for (var i = 0; i < heroes.length; i++) {
      if (Math.abs(heroes[i].x - x) + Math.abs(heroes[i].y - y) <= T.lanternRadius) return true;
    }
    return false;
  };

  // The one forecast: UI panel, AI scoring and resolution all read this.
  LT.forecast = function (st, shooter, target, opts) {
    opts = opts || {};
    var d = dist(shooter, target);
    var parts = [];
    var hit = shooter.aim;
    parts.push({ label: 'Aim', value: shooter.aim });
    if (shooter.aimed) { hit += 10; parts.push({ label: 'Aimed', value: 10 }); }
    var cov = LT.coverFor(st, shooter, target);
    if (cov.value) { hit -= cov.value; parts.push({ label: cov.label, value: -cov.value }); }
    if (LT.tileAt(st, shooter.x, shooter.y) === '^') { hit += T.highBonus; parts.push({ label: 'High deck', value: T.highBonus }); }
    if (LT.tileAt(st, target.x, target.y) === '^' && LT.tileAt(st, shooter.x, shooter.y) !== '^') {
      hit -= 5; parts.push({ label: 'Target high', value: -5 });
    }
    if (shooter.side === 'hero') {
      if (LT.isLit(st, target.x, target.y)) { hit += T.lightBonus; parts.push({ label: 'Lantern light', value: T.lightBonus }); }
      else if (d > 3) { hit -= T.fogPenalty; parts.push({ label: 'In the fog', value: -T.fogPenalty }); }
    }
    if (target.kind === 'wraith' && LT.isLit(st, target.x, target.y)) {
      hit += 10; parts.push({ label: 'Wraith exposed', value: 10 });
    }
    var optimal = Math.max(2, Math.floor(shooter.range * 0.7));
    if (d > optimal) {
      var pen = (d - optimal) * 4;
      hit -= pen; parts.push({ label: 'Long shot', value: -pen });
    }
    if (opts.overwatch) { hit -= T.overwatchPenalty; parts.push({ label: 'Overwatch', value: -T.overwatchPenalty }); }
    var crit = T.baseCrit + (cov.flanked ? T.flankCrit : 0) +
      (shooter.kind === 'skirmisher' && cov.flanked ? 15 : 0);
    return {
      hit: clamp(Math.round(hit), 5, 95), crit: clamp(crit, 0, 80),
      dmg: shooter.dmg, cover: cov, distance: d, parts: parts,
      inRange: d <= shooter.range, los: LT.hasLOS(st, shooter, target)
    };
  };

  function log(st, text, cls) {
    st.log.unshift({ text: text, cls: cls || '' });
    if (st.log.length > 40) st.log.length = 40;
  }
  LT.log = log;

  // Resolve one attack. Returns an event the renderer can animate.
  LT.resolveAttack = function (st, shooter, target, opts) {
    opts = opts || {};
    var f = LT.forecast(st, shooter, target, opts);
    shooter.aimed = false; // the +10 is spent on this shot, hit or miss
    var roll = Math.floor(st.rng() * 100) + 1;
    var ev = { type: 'shot', shooter: shooter, target: target, forecast: f, roll: roll, hit: roll <= f.hit, crit: false, damage: 0, killed: false };
    st.shotsFired++;
    if (ev.hit) {
      st.shotsHit++;
      ev.crit = st.rng() * 100 < f.crit;
      ev.damage = shooter.dmg[0] + Math.floor(st.rng() * (shooter.dmg[1] - shooter.dmg[0] + 1));
      if (ev.crit) ev.damage += 2;
      target.hp -= ev.damage; target.flash = 1;
      if (shooter.kind === 'spitter' || shooter.kind === 'pyre') target.burn = Math.max(target.burn, 2);
      if (target.hp <= 0) { target.hp = 0; target.alive = false; ev.killed = true; if (shooter.side === 'hero') st.kills++; }
      log(st, shooter.name + ' hits ' + target.name + ' for ' + ev.damage + (ev.crit ? ' CRIT' : '') + (ev.killed ? ' — down!' : ''), shooter.side === 'hero' ? 'good' : 'bad');
    } else {
      var why = f.cover.value ? f.cover.label.toLowerCase() + ' ate the shot' :
        (f.parts.some(function (p) { return p.label === 'In the fog'; }) ? 'the fog swallowed it' : 'it went wide');
      ev.why = why;
      log(st, shooter.name + ' misses ' + target.name + ' (' + roll + ' vs ' + f.hit + '%) — ' + why + '.', 'dim');
    }
    LT.checkEnd(st);
    return ev;
  };

  LT.applyGrenade = function (st, thrower, tx, ty) {
    var hits = [];
    st.units.forEach(function (u) {
      if (!u.alive) return;
      if (Math.abs(u.x - tx) + Math.abs(u.y - ty) <= 1) {
        u.hp -= T.grenadeDamage; u.burn = Math.max(u.burn, 2); u.flash = 1;
        if (u.hp <= 0) { u.hp = 0; u.alive = false; if (thrower.side === 'hero' && u.side === 'foe') st.kills++; }
        hits.push(u);
      }
    });
    log(st, thrower.name + ' lobs an ember jar — ' + hits.length + ' caught in the splash.', thrower.side === 'hero' ? 'good' : 'bad');
    LT.checkEnd(st);
    return { type: 'grenade', x: tx, y: ty, hits: hits };
  };

  LT.applyHeal = function (st, mender, target) {
    var amount = Math.min(T.healAmount, target.maxHp - target.hp);
    target.hp += amount; target.burn = 0;
    log(st, mender.name + ' kindles ' + target.name + ' back to ' + target.hp + ' HP.', 'good');
    return { type: 'heal', target: target, amount: amount };
  };

  LT.applyBash = function (st, warden, target) {
    var dx = Math.sign(target.x - warden.x), dy = Math.sign(target.y - warden.y);
    if (dx && dy) { if (Math.abs(target.x - warden.x) >= Math.abs(target.y - warden.y)) dy = 0; else dx = 0; }
    var nx = target.x + dx, ny = target.y + dy, pushed = false;
    if (passable(st, nx, ny, target)) { target.x = nx; target.y = ny; pushed = true; }
    target.hp -= 2; target.flash = 1;
    if (LT.tileAt(st, target.x, target.y) === '~') { target.hp -= 2; log(st, target.name + ' is shoved into the channel!', 'good'); }
    if (target.hp <= 0) { target.hp = 0; target.alive = false; st.kills++; }
    log(st, warden.name + ' shield-bashes ' + target.name + (pushed ? ' back a tile.' : ' against the wall.'), 'good');
    LT.checkEnd(st);
    return { type: 'bash', target: target, pushed: pushed };
  };

  LT.checkEnd = function (st) {
    if (st.over) return st.over;
    if (LT.alive(st, 'hero').length === 0) st.over = 'lost';
    else if (LT.alive(st, 'foe').length === 0) {
      if (!st.waveSpawned && st.mission.wave2 && st.mission.wave2.length) {
        st.waveSpawned = true; st.wave = 2;
        st.mission.wave2.forEach(function (f) {
          var u = makeUnit(st.nextId++, 'foe', f[0], f[1], f[2]);
          if (LT.unitAt(st, u.x, u.y)) { u.x = Math.max(0, u.x - 1); }
          st.units.push(u);
        });
        log(st, 'A second wave climbs out of the fog!', 'bad');
      } else st.over = 'won';
    }
    return st.over;
  };

  // Enemy intent telegraph: who each foe currently wants to hurt.
  LT.refreshIntents = function (st) {
    LT.alive(st, 'foe').forEach(function (foe) {
      var best = null, bestScore = -1e9;
      LT.alive(st, 'hero').forEach(function (h) {
        var f = LT.forecast(st, foe, h);
        var score = (f.inRange && f.los ? f.hit : f.hit - dist(foe, h) * 6) + (60 - 6 * h.hp) * 0.4;
        if (score > bestScore) { bestScore = score; best = h; }
      });
      foe.intent = best;
    });
  };

  // ---- Utility AI (both sides; focus fire is the big lever) ----
  function bestTargetFrom(st, unit, x, y) {
    var ghost = Object.assign({}, unit, { x: x, y: y });
    var best = null, bestScore = -1e9, bestF = null;
    LT.alive(st, unit.side === 'hero' ? 'foe' : 'hero').forEach(function (t) {
      var f = LT.forecast(st, ghost, t);
      if (!f.inRange || !f.los) return;
      // Focus fire: finish the wounded, deleting their next turn.
      var score = f.hit + (60 - 6 * t.hp);
      if (score > bestScore) { bestScore = score; best = t; bestF = f; }
    });
    return { target: best, score: bestScore, forecast: bestF };
  }
  function exposureAt(st, unit, x, y) {
    var ghost = Object.assign({}, unit, { x: x, y: y });
    var worst = 0;
    LT.alive(st, unit.side === 'hero' ? 'foe' : 'hero').forEach(function (t) {
      var f = LT.forecast(st, t, ghost);
      if (f.inRange && f.los) worst = Math.max(worst, f.hit * (t.dmg[0] + t.dmg[1]) / 2 / 100);
    });
    return worst;
  }

  // Plan one unit's whole activation. Returns a list of action descriptors;
  // the caller animates/applies them. With apply=true it mutates immediately
  // (self-play tests), otherwise positions update as actions are applied.
  LT.planActivation = function (st, unit) {
    var actions = [];
    if (!unit.alive || st.over) return actions;
    // Grenade check first: splash value beats a plain shot.
    if (unit.kind === 'pyre' && unit.cd <= 0) {
      var bestBlast = null, bestValue = 0;
      for (var gy = 0; gy < LT.ROWS; gy++) for (var gx = 0; gx < LT.COLS; gx++) {
        if (Math.abs(gx - unit.x) + Math.abs(gy - unit.y) > T.grenadeRange) continue;
        var value = 0, foes = 0;
        st.units.forEach(function (u) {
          if (!u.alive || Math.abs(u.x - gx) + Math.abs(u.y - gy) > 1) return;
          if (u.side !== unit.side) { value += Math.min(T.grenadeDamage, u.hp) + (u.hp <= T.grenadeDamage ? 4 : 0); foes++; }
          else value -= Math.min(T.grenadeDamage, u.hp) + 2;
        });
        if (foes >= 2 && value > bestValue) { bestValue = value; bestBlast = { x: gx, y: gy }; }
      }
      if (bestBlast) { actions.push({ type: 'grenade', x: bestBlast.x, y: bestBlast.y }); return actions; }
    }
    if (unit.kind === 'mender') {
      var hurt = LT.alive(st, 'hero').filter(function (h) { return h.hp <= h.maxHp - 4; })
        .sort(function (a, b) { return a.hp - b.hp; })[0];
      if (hurt && dist(unit, hurt) <= 4) { actions.push({ type: 'heal', target: hurt }); return actions; }
    }
    // Enumerate reachable tiles, score tile + best focus target - exposure.
    // "Nearest foe" is true path distance (BFS field from every foe), not
    // Manhattan: across a channel, Manhattan hugs the bank forever.
    var foeField = new Map(), queue = [];
    LT.alive(st, unit.side === 'hero' ? 'foe' : 'hero').forEach(function (t) {
      foeField.set(key(t.x, t.y), 0); queue.push({ x: t.x, y: t.y, d: 0 });
    });
    while (queue.length) {
      var cur = queue.shift();
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (dir) {
        var nx = cur.x + dir[0], ny = cur.y + dir[1], k = key(nx, ny);
        var t = LT.tileAt(st, nx, ny);
        if (foeField.has(k) || t === 'c' || t === 'W' || t === 'x' || t === '*') return;
        foeField.set(k, cur.d + 1); queue.push({ x: nx, y: ny, d: cur.d + 1 });
      });
    }
    var reach = LT.reachable(st, unit, unit.move);
    var bestTile = { x: unit.x, y: unit.y }, bestScore = -1e9, bestShot = null;
    reach.forEach(function (node) {
      var shot = bestTargetFrom(st, unit, node.x, node.y);
      var nearest = foeField.has(key(node.x, node.y)) ? foeField.get(key(node.x, node.y)) : 99;
      // Tempo first: a weak shot (<40%) is worth less than closing distance,
      // otherwise two cautious squads overwatch each other forever.
      var shotValue = shot.target ? shot.score - Math.max(0, 40 - shot.forecast.hit) * 1.5 : -nearest * 8;
      var score = shotValue - nearest * 1.2 - 0.3 * exposureAt(st, unit, node.x, node.y) * 10 - node.cost * 0.4;
      if (unit.kind === 'mother') score += 0; // boss walks at the squad like the rest
      if (score > bestScore) { bestScore = score; bestTile = node; bestShot = shot; }
    });
    if (bestTile.x !== unit.x || bestTile.y !== unit.y) {
      actions.push({ type: 'move', path: LT.pathTo(reach, bestTile.x, bestTile.y), x: bestTile.x, y: bestTile.y });
    }
    // Re-evaluate the shot from the destination (positions of foes unchanged).
    var shot2 = bestTargetFrom(st, unit, bestTile.x, bestTile.y);
    if (shot2.target && shot2.forecast.hit >= 30) {
      if (unit.kind === 'warden' && dist({ x: bestTile.x, y: bestTile.y }, shot2.target) === 1 && unit.cd <= 0) {
        actions.push({ type: 'bash', target: shot2.target });
      } else {
        actions.push({ type: 'attack', target: shot2.target });
      }
    } else if (unit.range > 1) {
      actions.push({ type: 'overwatch' });
    }
    return actions;
  };

  // Apply one planned action immediately (tests + enemy turn fallback).
  LT.applyAction = function (st, unit, action) {
    if (!unit.alive || st.over) return null;
    if (action.type === 'move') {
      unit.x = action.x; unit.y = action.y; unit.ap = Math.max(0, unit.ap - 1);
      return { type: 'move', unit: unit, path: action.path };
    }
    if (action.type === 'attack') { unit.ap = 0; return LT.resolveAttack(st, unit, action.target); }
    if (action.type === 'grenade') { unit.ap = 0; unit.cd = 3; return LT.applyGrenade(st, unit, action.x, action.y); }
    if (action.type === 'heal') { unit.ap = 0; return LT.applyHeal(st, unit, action.target); }
    if (action.type === 'bash') { unit.ap = 0; unit.cd = 2; return LT.applyBash(st, unit, action.target); }
    if (action.type === 'overwatch') { unit.ap = 0; unit.overwatch = true; log(st, unit.name + ' settles into overwatch.', 'dim'); return { type: 'overwatch', unit: unit }; }
    return null;
  };

  LT.startSideTurn = function (st, side) {
    LT.alive(st, side).forEach(function (u) {
      u.ap = 2; u.overwatch = false;
      if (u.cd > 0) u.cd--;
      if (u.burn > 0) {
        u.burn--; u.hp -= 1; u.flash = 1;
        log(st, u.name + ' burns for 1.', 'bad');
        if (u.hp <= 0) { u.hp = 0; u.alive = false; }
      }
    });
    LT.checkEnd(st);
    LT.refreshIntents(st);
  };

  // Overwatch reactions against a unit that just moved.
  LT.overwatchReactions = function (st, mover) {
    var events = [];
    LT.alive(st, mover.side === 'hero' ? 'foe' : 'hero').forEach(function (watcher) {
      if (!watcher.overwatch || !mover.alive) return;
      var f = LT.forecast(st, watcher, mover, { overwatch: true });
      if (f.inRange && f.los) {
        watcher.overwatch = false;
        events.push(LT.resolveAttack(st, watcher, mover, { overwatch: true }));
      }
    });
    return events;
  };

  LT.initiative = function (st) {
    return st.units.filter(function (u) { return u.alive; })
      .sort(function (a, b) { return b.speed - a.speed || a.id - b.id; });
  };

  LT.score = function (st) {
    var heroesAlive = LT.alive(st, 'hero').length;
    var hpLeft = LT.alive(st, 'hero').reduce(function (s, u) { return s + u.hp; }, 0);
    var base = st.over === 'won' ? 1000 : 0;
    return base + st.kills * 120 + heroesAlive * 80 + hpLeft * 5 - st.turn * 15;
  };
  LT.stars = function (st) {
    if (st.over !== 'won') return 0;
    var alive = LT.alive(st, 'hero').length;
    return alive >= 5 ? 3 : (alive >= 4 ? 2 : 1);
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = LT;
})(typeof window !== 'undefined' ? window : globalThis);
