// Lanternfall Tactics — board rendering: terrain, light, overlays, units.
(function (g) {
  'use strict';
  var LT = g.LT = g.LT || {};
  var P = LT.PAL, T = LT.TILE;

  function tilePx(x, y) { return { x: LT.BX + x * T, y: LT.BY + y * T }; }
  LT.tilePx = tilePx;
  function hash(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  LT.roundRect = roundRect;

  function drawTerrain(ctx, st, frame) {
    for (var y = 0; y < LT.ROWS; y++) for (var x = 0; x < LT.COLS; x++) {
      var p = tilePx(x, y), t = LT.tileAt(st, x, y), h = hash(x, y);
      ctx.fillStyle = (x + y) % 2 ? P.floorA : P.floorB;
      ctx.fillRect(p.x, p.y, T, T);
      // dock planks
      ctx.strokeStyle = 'rgba(10,18,32,0.35)'; ctx.lineWidth = 1;
      ctx.strokeRect(p.x + 0.5, p.y + 0.5, T - 1, T - 1);
      ctx.beginPath(); ctx.moveTo(p.x, p.y + T * (0.33 + h * 0.1)); ctx.lineTo(p.x + T, p.y + T * (0.33 + h * 0.1)); ctx.stroke();
      if (t === '~' || t === 'x') {
        ctx.fillStyle = t === 'x' ? '#0b3550' : P.water;
        ctx.fillRect(p.x, p.y, T, T);
        ctx.strokeStyle = 'rgba(127,216,255,0.5)'; ctx.lineWidth = 2;
        for (var wv = 0; wv < 2; wv++) {
          var wy = p.y + 18 + wv * 26 + Math.sin(frame * 0.05 + x + wv * 2) * 3;
          ctx.beginPath();
          for (var wx = 0; wx <= T; wx += 8) ctx.lineTo(p.x + wx, wy + Math.sin(wx * 0.3 + frame * 0.08 + x) * 2.5);
          ctx.stroke();
        }
        if (t === '~') { ctx.fillStyle = 'rgba(244,236,216,0.85)'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('cost 2', p.x + T / 2, p.y + T - 7); }
      }
      if (t === '^') {
        ctx.fillStyle = P.high; ctx.fillRect(p.x + 3, p.y + 3, T - 6, T - 6);
        ctx.strokeStyle = P.amber2; ctx.lineWidth = 2; ctx.strokeRect(p.x + 5, p.y + 5, T - 10, T - 10);
        ctx.fillStyle = P.amber2; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('▲ HIGH', p.x + T / 2, p.y + T - 9);
      }
      if (t === 'c') { // crate: half cover
        ctx.fillStyle = '#8a5a33'; roundRect(ctx, p.x + 8, p.y + 14, T - 16, T - 22, 4); ctx.fill();
        ctx.strokeStyle = '#5d3b1f'; ctx.lineWidth = 3; ctx.strokeRect(p.x + 8, p.y + 14, T - 16, T - 22);
        ctx.beginPath(); ctx.moveTo(p.x + 8, p.y + 14); ctx.lineTo(p.x + T - 8, p.y + T - 8);
        ctx.moveTo(p.x + T - 8, p.y + 14); ctx.lineTo(p.x + 8, p.y + T - 8); ctx.stroke();
        shield(ctx, p.x + T - 13, p.y + 13, 9, P.blue, '½');
      }
      if (t === 'W') { // stone wall: full cover
        ctx.fillStyle = '#54677f'; roundRect(ctx, p.x + 4, p.y + 4, T - 8, T - 8, 5); ctx.fill();
        ctx.fillStyle = '#6b82a0'; ctx.fillRect(p.x + 4, p.y + 4, T - 8, 14);
        ctx.strokeStyle = '#33455e'; ctx.lineWidth = 2;
        ctx.strokeRect(p.x + 4, p.y + 4, T - 8, T - 8);
        ctx.beginPath(); ctx.moveTo(p.x + 4, p.y + 32); ctx.lineTo(p.x + T - 4, p.y + 32);
        ctx.moveTo(p.x + 32, p.y + 4); ctx.lineTo(p.x + 32, p.y + 32); ctx.stroke();
        shield(ctx, p.x + T - 13, p.y + 13, 10, P.amber, '▣');
      }
      if (t === '*') { // lantern shrine
        var glow = ctx.createRadialGradient(p.x + 32, p.y + 32, 4, p.x + 32, p.y + 32, 46);
        glow.addColorStop(0, 'rgba(255,190,90,0.85)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = glow; ctx.fillRect(p.x - 14, p.y - 14, T + 28, T + 28);
        ctx.fillStyle = '#3a2c1c'; ctx.fillRect(p.x + 27, p.y + 26, 10, 30);
        ctx.fillStyle = P.amber; roundRect(ctx, p.x + 20, p.y + 10, 24, 24, 5); ctx.fill();
        ctx.strokeStyle = '#7a4d16'; ctx.lineWidth = 2; ctx.strokeRect(p.x + 20, p.y + 10, 24, 24);
        ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(p.x + 32, p.y + 22, 6, 0, 6.29); ctx.fill();
      }
    }
  }

  function shield(ctx, cx, cy, r, color, glyph) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.85, cy - r * 0.55);
    ctx.lineTo(cx + r * 0.85, cy + r * 0.25); ctx.quadraticCurveTo(cx, cy + r * 1.15, cx - r * 0.85, cy + r * 0.25);
    ctx.lineTo(cx - r * 0.85, cy - r * 0.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0a1220'; ctx.font = 'bold ' + Math.round(r * 1.05) + 'px system-ui';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(glyph, cx, cy + 1);
    ctx.textBaseline = 'alphabetic';
  }
  LT.shield = shield;

  function drawLightAndFog(ctx, st) {
    for (var y = 0; y < LT.ROWS; y++) for (var x = 0; x < LT.COLS; x++) {
      var p = tilePx(x, y);
      if (LT.isLit(st, x, y)) {
        ctx.fillStyle = 'rgba(255,190,90,0.10)'; ctx.fillRect(p.x, p.y, T, T);
      } else if (x >= 5) {
        ctx.fillStyle = 'rgba(150,170,210,0.13)'; ctx.fillRect(p.x, p.y, T, T);
      }
    }
  }

  function drawOverlays(ctx, ui) {
    var st = ui.st, sel = ui.selected;
    if (!sel || !sel.alive || st.phase !== 'player' || ui.animating) return;
    if (sel.ap > 0 && ui.mode === 'move') {
      var blue = LT.reachable(st, sel, sel.move);
      var yellow = sel.ap >= 2 ? LT.reachable(st, sel, sel.move * 2) : new Map();
      yellow.forEach(function (node, k) {
        if (blue.has(k) || (node.x === sel.x && node.y === sel.y)) return;
        var p = tilePx(node.x, node.y);
        ctx.fillStyle = 'rgba(255,210,63,0.24)'; ctx.fillRect(p.x + 2, p.y + 2, T - 4, T - 4);
        ctx.strokeStyle = 'rgba(255,210,63,0.95)'; ctx.lineWidth = 2.5; ctx.strokeRect(p.x + 3, p.y + 3, T - 6, T - 6);
      });
      blue.forEach(function (node) {
        if (node.x === sel.x && node.y === sel.y) return;
        var p = tilePx(node.x, node.y);
        ctx.fillStyle = 'rgba(87,182,255,0.30)'; ctx.fillRect(p.x + 2, p.y + 2, T - 4, T - 4);
        ctx.strokeStyle = 'rgba(150,215,255,1)'; ctx.lineWidth = 2.5; ctx.strokeRect(p.x + 3, p.y + 3, T - 6, T - 6);
      });
      // range ring: tiles this unit could shoot from here
      ctx.strokeStyle = 'rgba(255,93,93,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      for (var y = 0; y < LT.ROWS; y++) for (var x = 0; x < LT.COLS; x++) {
        if (Math.abs(x - sel.x) + Math.abs(y - sel.y) === sel.range) {
          var rp = tilePx(x, y); ctx.strokeRect(rp.x + 4, rp.y + 4, T - 8, T - 8);
        }
      }
      ctx.setLineDash([]);
      // path preview + cover shield at hover tile
      if (ui.hover && blue.has(LT.key(ui.hover.x, ui.hover.y))) {
        var path = LT.pathTo(blue, ui.hover.x, ui.hover.y);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath();
        path.forEach(function (pt, i) {
          var pp = tilePx(pt.x, pt.y);
          if (i === 0) ctx.moveTo(pp.x + 32, pp.y + 32); else ctx.lineTo(pp.x + 32, pp.y + 32);
        });
        ctx.stroke(); ctx.lineCap = 'butt';
        var ghost = Object.assign({}, sel, { x: ui.hover.x, y: ui.hover.y });
        var bestCov = 0;
        LT.alive(st, 'foe').forEach(function (foe) {
          bestCov = Math.max(bestCov, LT.coverFor(st, foe, ghost).value);
        });
        var hp = tilePx(ui.hover.x, ui.hover.y);
        if (bestCov) shield(ctx, hp.x + 50, hp.y + 14, 12, bestCov >= 40 ? P.amber : P.blue, bestCov >= 40 ? '▣' : '½');
        ctx.fillStyle = 'rgba(10,18,32,0.88)'; roundRect(ctx, hp.x - 6, hp.y - 30, 128, 24, 6); ctx.fill();
        ctx.fillStyle = P.text; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(bestCov >= 40 ? 'FULL COVER -40' : bestCov ? 'HALF COVER -20' : 'EXPOSED', hp.x + 58, hp.y - 14);
      }
    }
    if (ui.mode === 'grenade' && ui.hover) {
      for (var gy = -1; gy <= 1; gy++) for (var gx = -1; gx <= 1; gx++) {
        if (Math.abs(gx) + Math.abs(gy) > 1) continue;
        var bp = tilePx(ui.hover.x + gx, ui.hover.y + gy);
        ctx.fillStyle = 'rgba(255,122,89,0.45)'; ctx.fillRect(bp.x + 2, bp.y + 2, T - 4, T - 4);
        ctx.strokeStyle = '#ff7a59'; ctx.lineWidth = 2; ctx.strokeRect(bp.x + 2, bp.y + 2, T - 4, T - 4);
      }
      var friend = st.units.some(function (u) {
        return u.alive && u.side === 'hero' && Math.abs(u.x - ui.hover.x) + Math.abs(u.y - ui.hover.y) <= 1;
      });
      if (friend) {
        ctx.fillStyle = P.red; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
        var fp = tilePx(ui.hover.x, ui.hover.y);
        ctx.fillText('⚠ FRIENDLY FIRE', fp.x + 32, fp.y - 10);
      }
    }
    // targetable foes get a red bracket + hit% chip
    if (sel.ap > 0 && ui.mode === 'move') {
      LT.alive(st, 'foe').forEach(function (foe) {
        var f = LT.forecast(st, sel, foe);
        if (!f.inRange || !f.los) return;
        var p = tilePx(foe.x, foe.y);
        ctx.strokeStyle = ui.forecastTarget === foe ? '#ffffff' : P.red; ctx.lineWidth = 3;
        var c = 14;
        [[p.x + 3, p.y + 3, 1, 1], [p.x + T - 3, p.y + 3, -1, 1], [p.x + 3, p.y + T - 3, 1, -1], [p.x + T - 3, p.y + T - 3, -1, -1]]
          .forEach(function (cn) {
            ctx.beginPath(); ctx.moveTo(cn[0] + cn[2] * c, cn[1]); ctx.lineTo(cn[0], cn[1]); ctx.lineTo(cn[0], cn[1] + cn[3] * c); ctx.stroke();
          });
        ctx.fillStyle = f.hit >= 65 ? '#1d5c38' : (f.hit >= 45 ? '#7a5a16' : '#7a2430');
        roundRect(ctx, p.x + 12, p.y - 4, 40, 20, 5); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(f.hit + '%', p.x + 32, p.y + 11);
      });
    }
  }

  // Distinct silhouettes per kind, drawn with primitives.
  function drawUnitShape(ctx, u, cx, cy, frame) {
    var s = u.kind === 'mother' ? 1.35 : (u.kind === 'brute' ? 1.18 : 1);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
    var bob = Math.sin(frame * 0.06 + u.id * 1.7) * 1.6;
    ctx.translate(0, bob);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(0, 24 - bob, 17, 6, 0, 0, 6.29); ctx.fill();
    var body = u.side === 'hero' ? u.color : '#33455e';
    var trim = u.color;
    if (u.side === 'hero') {
      // cloak
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(15, 22); ctx.lineTo(-15, 22); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2d5b8'; ctx.beginPath(); ctx.arc(0, -14, 8, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#24344d'; ctx.beginPath(); ctx.arc(0, -17, 8.5, Math.PI, 6.29); ctx.fill();
      // lantern in hand — the squad's signature
      var lg = ctx.createRadialGradient(16, 4, 1, 16, 4, 17);
      lg.addColorStop(0, 'rgba(255,205,110,0.95)'); lg.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(16, 4, 17, 0, 6.29); ctx.fill();
      ctx.fillStyle = P.amber; roundRect(ctx, 12, -2, 9, 12, 2); ctx.fill();
      ctx.strokeStyle = '#7a4d16'; ctx.lineWidth = 1.6; ctx.strokeRect(12, -2, 9, 12);
      ctx.strokeStyle = '#f4ecd8'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      if (u.kind === 'warden') { // big shield
        ctx.fillStyle = '#d9e6f5'; roundRect(ctx, -24, -8, 15, 30, 5); ctx.fill();
        ctx.strokeStyle = P.amber; ctx.lineWidth = 2.5; ctx.strokeRect(-24, -8, 15, 30);
        ctx.fillStyle = P.amber; ctx.beginPath(); ctx.arc(-16.5, 6, 4, 0, 6.29); ctx.fill();
      } else if (u.kind === 'arbalist') { // crossbow
        ctx.beginPath(); ctx.moveTo(-22, -2); ctx.lineTo(4, 6); ctx.moveTo(-18, -12); ctx.lineTo(-14, 10); ctx.stroke();
      } else if (u.kind === 'pyre') { // ember jar
        ctx.fillStyle = '#ff7a59'; ctx.beginPath(); ctx.arc(-15, 8, 8, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(-15, 2, 4, 0, 6.29); ctx.fill();
      } else if (u.kind === 'mender') { // staff + cross
        ctx.beginPath(); ctx.moveTo(-16, -22); ctx.lineTo(-16, 22); ctx.stroke();
        ctx.fillStyle = '#7ee787'; ctx.fillRect(-21, -20, 10, 4); ctx.fillRect(-18, -23, 4, 10);
      } else if (u.kind === 'skirmisher') { // twin knives
        ctx.beginPath(); ctx.moveTo(-20, 12); ctx.lineTo(-8, -4); ctx.moveTo(6, 14); ctx.lineTo(14, 0); ctx.stroke();
      }
      ctx.lineCap = 'butt';
    } else {
      // tide-things: spiky dark silhouettes, glowing eyes
      ctx.fillStyle = body;
      ctx.beginPath();
      var spikes = u.kind === 'mother' ? 9 : 7;
      for (var i = 0; i < spikes * 2; i++) {
        var ang = (i / (spikes * 2)) * Math.PI * 2;
        var rad = i % 2 ? 13 : 21;
        var px = Math.cos(ang) * rad, py = Math.sin(ang) * rad * 1.08 + 2;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = trim; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = trim;
      ctx.beginPath(); ctx.arc(-6, -4, 3.2, 0, 6.29); ctx.arc(6, -4, 3.2, 0, 6.29); ctx.fill();
      if (u.kind === 'spitter') { ctx.beginPath(); ctx.arc(0, 8, 5, 0, 6.29); ctx.fill(); }
      if (u.kind === 'mother') {
        ctx.strokeStyle = trim; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, -16, 13, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
        ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(0, -27, 4, 0, 6.29); ctx.fill();
      }
      if (u.kind === 'wraith') {
        ctx.fillStyle = 'rgba(214,201,255,0.35)';
        ctx.beginPath(); ctx.ellipse(0, 16, 16, 8, 0, 0, 6.29); ctx.fill();
      }
    }
    ctx.restore();
    if (u.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + (u.flash * 0.55) + ')';
      ctx.beginPath(); ctx.arc(cx, cy, 24, 0, 6.29); ctx.fill();
    }
  }

  function drawUnits(ctx, ui, frame) {
    var st = ui.st;
    var sorted = st.units.filter(function (u) { return u.alive; })
      .sort(function (a, b) { return a.py - b.py; });
    sorted.forEach(function (u) {
      var p = tilePx(u.px, u.py), cx = p.x + 32, cy = p.y + 32;
      if (ui.selected === u) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(cx, cy + 22, 24, 9, 0, 0, 6.29); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath();
        ctx.moveTo(cx - 7, p.y - 8 + Math.sin(frame * 0.12) * 3);
        ctx.lineTo(cx + 7, p.y - 8 + Math.sin(frame * 0.12) * 3);
        ctx.lineTo(cx, p.y + 2 + Math.sin(frame * 0.12) * 3); ctx.closePath(); ctx.fill();
      }
      if (u.side === 'hero' && u.ap === 0 && st.phase === 'player') ctx.globalAlpha = 0.55;
      drawUnitShape(ctx, u, cx, cy, frame);
      ctx.globalAlpha = 1;
      // name + HP bar + AP pips
      ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10,18,32,0.75)';
      var label = u.side === 'hero' ? u.name : u.title.replace('Tide ', '').replace('Brine ', '').replace('Ballast ', '').replace('Fog ', '');
      var tw = ctx.measureText(label).width + 10;
      roundRect(ctx, cx - tw / 2, p.y + 46, tw, 16, 4); ctx.fill();
      ctx.fillStyle = u.side === 'hero' ? '#ffe9bd' : '#ffc9c9';
      ctx.fillText(label, cx, p.y + 58);
      ctx.fillStyle = 'rgba(10,18,32,0.85)'; roundRect(ctx, cx - 22, p.y + 2, 44, 8, 3); ctx.fill();
      var frac = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = frac > 0.5 ? P.green : (frac > 0.25 ? P.yellow : P.red);
      if (frac > 0) { roundRect(ctx, cx - 21, p.y + 3, 42 * frac, 6, 3); ctx.fill(); }
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui';
      ctx.fillText(u.hp + '', cx, p.y + 10);
      if (u.side === 'hero') {
        for (var a = 0; a < 2; a++) {
          ctx.fillStyle = a < u.ap ? P.amber : 'rgba(255,255,255,0.25)';
          ctx.beginPath(); ctx.arc(cx - 8 + a * 16, p.y + 15, 4.5, 0, 6.29); ctx.fill();
        }
      }
      if (u.overwatch) {
        ctx.fillStyle = P.teal; ctx.font = 'bold 15px system-ui';
        ctx.fillText('◎', cx + 24, p.y + 16);
      }
      if (u.burn > 0) {
        ctx.fillStyle = '#ff7a59'; ctx.font = 'bold 15px system-ui';
        ctx.fillText('🔥'.length ? '♨' : 'B', cx - 24, p.y + 16);
      }
      // intent telegraph: red ! over the hero this foe is hunting
      if (u.side === 'foe' && u.intent && u.intent.alive && st.phase === 'player') {
        var tp = tilePx(u.intent.x, u.intent.y);
        ctx.strokeStyle = 'rgba(255,93,93,0.28)'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tp.x + 32, tp.y + 32); ctx.stroke(); ctx.setLineDash([]);
      }
    });
    // intent badges (drawn last so they sit on top)
    var hunted = {};
    LT.alive(st, 'foe').forEach(function (foe) { if (foe.intent) hunted[foe.intent.id] = (hunted[foe.intent.id] || 0) + 1; });
    LT.alive(st, 'hero').forEach(function (h) {
      if (!hunted[h.id] || st.phase !== 'player') return;
      var p = tilePx(h.x, h.y);
      ctx.fillStyle = P.red; ctx.beginPath(); ctx.arc(p.x + 54, p.y + 12, 10, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(hunted[h.id] > 1 ? hunted[h.id] + '!' : '!', p.x + 54, p.y + 17);
    });
  }

  LT.drawBoard = function (ctx, ui, frame) {
    // sea backdrop + board frame
    var grad = ctx.createLinearGradient(0, 0, 0, LT.H);
    grad.addColorStop(0, '#0d1d33'); grad.addColorStop(1, '#081426');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, LT.W, LT.H);
    ctx.fillStyle = 'rgba(63,217,192,0.07)';
    for (var i = 0; i < 26; i++) {
      var sx = (hash(i, 7) * LT.W), sy = 84 + hash(i, 13) * (LT.H - 100);
      ctx.beginPath(); ctx.ellipse(sx, sy, 26 + hash(i, 3) * 40, 5, 0, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#0a1626';
    roundRect(ctx, LT.BX - 8, LT.BY - 8, LT.COLS * T + 16, LT.ROWS * T + 16, 12); ctx.fill();
    ctx.strokeStyle = P.line; ctx.lineWidth = 2;
    roundRect(ctx, LT.BX - 8, LT.BY - 8, LT.COLS * T + 16, LT.ROWS * T + 16, 12); ctx.stroke();
    drawTerrain(ctx, ui.st, frame);
    drawLightAndFog(ctx, ui.st);
    drawOverlays(ctx, ui);
    drawUnits(ctx, ui, frame);
    // tracers, particles, floating text
    ui.tracers.forEach(function (tr) {
      ctx.strokeStyle = 'rgba(255,217,138,' + tr.life + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tr.x1, tr.y1); ctx.lineTo(tr.x2, tr.y2); ctx.stroke();
    });
    ui.particles.forEach(function (pt) {
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, 6.29); ctx.fill();
    });
    ctx.globalAlpha = 1;
    ui.floaters.forEach(function (fl) {
      ctx.globalAlpha = Math.min(1, fl.life * 1.6);
      ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(10,18,32,0.9)'; ctx.lineWidth = 4;
      ctx.strokeText(fl.text, fl.x, fl.y);
      ctx.fillStyle = fl.color; ctx.fillText(fl.text, fl.x, fl.y);
    });
    ctx.globalAlpha = 1;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = LT;
})(typeof window !== 'undefined' ? window : globalThis);
