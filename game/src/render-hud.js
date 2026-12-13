// Lanternfall Tactics — HUD: turn order, squad panel, forecast, menus.
(function (g) {
  'use strict';
  var LT = g.LT = g.LT || {};
  var P = LT.PAL;

  function panel(ctx, x, y, w, h, fill) {
    ctx.fillStyle = fill || 'rgba(16,30,52,0.94)';
    LT.roundRect(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = P.line; ctx.lineWidth = 1.5;
    LT.roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  }
  function button(ctx, ui, id, x, y, w, h, label, opts) {
    opts = opts || {};
    var hover = ui.mouse.x >= x && ui.mouse.x <= x + w && ui.mouse.y >= y && ui.mouse.y <= y + h;
    ctx.fillStyle = opts.disabled ? 'rgba(40,58,84,0.6)' : (opts.primary ? (hover ? '#ffc46b' : P.amber) : (hover ? '#24466e' : '#1a2f4a'));
    LT.roundRect(ctx, x, y, w, h, 8); ctx.fill();
    ctx.strokeStyle = opts.primary ? '#ffe1a8' : P.line; ctx.lineWidth = 1.5;
    LT.roundRect(ctx, x, y, w, h, 8); ctx.stroke();
    ctx.fillStyle = opts.disabled ? P.faint : (opts.primary ? '#241703' : P.text);
    ctx.font = 'bold ' + (opts.font || 17) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.textBaseline = 'alphabetic';
    if (!opts.disabled) ui.buttons.push({ id: id, x: x, y: y, w: w, h: h });
  }
  LT.hudButton = button;

  function drawTopBar(ctx, ui) {
    var st = ui.st;
    panel(ctx, 16, 10, LT.W - 32, 72, 'rgba(13,26,46,0.96)');
    ctx.textAlign = 'left';
    ctx.fillStyle = P.amber; ctx.font = 'bold 27px Georgia, serif';
    ctx.fillText('🏮 LANTERNFALL TACTICS', 32, 44);
    ctx.fillStyle = P.dim; ctx.font = '15px system-ui';
    ctx.fillText(st.mission.short + '  ·  ' + st.mission.objective, 32, 68);
    // turn order strip: compact chips end well left of the round/score
    // text (right-aligned from x=1248, ~315px wide) even with 12 units.
    var order = LT.initiative(st).slice(0, 12);
    var ox = 510;
    ctx.fillStyle = P.faint; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'left';
    ctx.fillText('TURN ORDER', ox, 30);
    order.forEach(function (u, i) {
      var cx = ox + 12 + i * 32, cy = 56;
      ctx.fillStyle = u.side === 'hero' ? 'rgba(255,179,71,0.22)' : 'rgba(255,93,93,0.20)';
      ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 6.29); ctx.fill();
      ctx.strokeStyle = ui.selected === u ? '#ffffff' : u.color; ctx.lineWidth = ui.selected === u ? 3 : 2;
      ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 6.29); ctx.stroke();
      ctx.fillStyle = P.text; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(u.glyph, cx, cy + 4);
      if (i < order.length - 1) { ctx.fillStyle = P.faint; ctx.font = '12px system-ui'; ctx.fillText('›', cx + 16, cy + 4); }
    });
    ctx.textAlign = 'right';
    ctx.fillStyle = st.phase === 'player' ? P.teal : P.red;
    ctx.font = 'bold 21px system-ui';
    ctx.fillText(st.over ? (st.over === 'won' ? 'VICTORY' : 'DEFEAT') :
      (st.phase === 'player' ? 'YOUR TURN' : 'ENEMY TURN'), LT.W - 32, 42);
    ctx.fillStyle = P.dim; ctx.font = '15px system-ui';
    ctx.fillText('Round ' + st.turn + ' · Wave ' + st.wave + ' · Foes left ' + LT.alive(st, 'foe').length +
      ' · Score ' + LT.score(st), LT.W - 32, 66);
  }

  function drawForecast(ctx, ui, x, y, w) {
    var st = ui.st, sel = ui.selected, foe = ui.forecastTarget;
    var f = LT.forecast(st, sel, foe);
    panel(ctx, x, y, w, 196, 'rgba(52,26,20,0.96)');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffb59d'; ctx.font = 'bold 17px system-ui';
    ctx.fillText('⚔ ' + sel.name + ' → ' + foe.title, x + 14, y + 26);
    ctx.fillStyle = f.hit >= 65 ? P.green : (f.hit >= 45 ? P.yellow : P.red);
    ctx.font = 'bold 44px system-ui'; ctx.textAlign = 'right';
    ctx.fillText(f.hit + '%', x + w - 14, y + 48);
    ctx.textAlign = 'left'; ctx.fillStyle = P.dim; ctx.font = '14px system-ui';
    ctx.fillText('to hit · dmg ' + f.dmg[0] + '–' + f.dmg[1] + ' · crit ' + f.crit + '%', x + 14, y + 48);
    var ly = y + 72;
    f.parts.slice(0, 5).forEach(function (part) {
      ctx.fillStyle = P.dim; ctx.font = '15px system-ui'; ctx.textAlign = 'left';
      ctx.fillText(part.label, x + 14, ly);
      ctx.fillStyle = part.value >= 0 ? P.green : P.red; ctx.textAlign = 'right';
      ctx.fillText((part.value > 0 ? '+' : '') + part.value, x + w - 14, ly);
      ly += 19;
    });
    ctx.fillStyle = f.cover.flanked ? P.yellow : P.faint; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(f.cover.flanked ? 'FLANKED — cover useless, crit up!' :
      (f.cover.value ? foe.title + ' is in ' + f.cover.label.toLowerCase() + '. Flank it!' : 'No cover between you. Clean shot.'),
      x + 14, y + 186);
  }

  function drawSidePanel(ctx, ui) {
    var st = ui.st, x = 824, w = 428;
    panel(ctx, x, 96, w, 576);
    var sel = ui.selected;
    ctx.textAlign = 'left';
    if (sel && sel.alive) {
      ctx.fillStyle = sel.color; ctx.beginPath(); ctx.arc(x + 34, 132, 20, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#0a1220'; ctx.font = 'bold 19px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(sel.glyph, x + 34, 139);
      ctx.textAlign = 'left'; ctx.fillStyle = P.text; ctx.font = 'bold 24px system-ui';
      ctx.fillText(sel.name + ' the ' + sel.title, x + 64, 128);
      ctx.fillStyle = P.dim; ctx.font = '15px system-ui';
      ctx.fillText('HP ' + sel.hp + '/' + sel.maxHp + ' · Move ' + sel.move + ' · Range ' + sel.range +
        ' · Dmg ' + sel.dmg[0] + '–' + sel.dmg[1] + ' · AP ' + sel.ap + '/2', x + 64, 150);
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; LT.roundRect(ctx, x + 16, 160, w - 32, 10, 4); ctx.fill();
      ctx.fillStyle = sel.hp / sel.maxHp > 0.4 ? P.green : P.red;
      LT.roundRect(ctx, x + 16, 160, (w - 32) * Math.max(0, sel.hp / sel.maxHp), 10, 4); ctx.fill();
      ctx.fillStyle = P.dim; ctx.font = '14px system-ui';
      ctx.fillText(LT.CLASSES[sel.kind].blurb, x + 16, 190);
      // action buttons
      var bw = (w - 44) / 2;
      var canAct = st.phase === 'player' && !ui.animating && !st.over && sel.ap > 0;
      button(ctx, ui, 'ability', x + 16, 202, bw, 44,
        '✦ ' + sel.ability + (sel.cd > 0 ? ' (' + sel.cd + ')' : ''),
        { disabled: !canAct || sel.cd > 0, primary: ui.mode !== 'move' });
      // Sella's signature ability IS overwatch, so her second button is
      // Aim instead of a duplicate Overwatch.
      if (sel.abilityKey === 'overwatch') {
        button(ctx, ui, 'aim-btn', x + 28 + bw, 202, bw, 44,
          sel.aimed ? '◎ Aimed +10' : '◎ Aim (+10 shot)',
          { disabled: !canAct || sel.aimed });
      } else {
        button(ctx, ui, 'overwatch-btn', x + 28 + bw, 202, bw, 44, '◎ Overwatch',
          { disabled: !canAct || sel.range <= 1 });
      }
      button(ctx, ui, 'undo', x + 16, 254, bw, 40, '↩ Undo move', { disabled: !ui.undo || ui.animating });
      button(ctx, ui, 'wait', x + 28 + bw, 254, bw, 40, '✓ Done (Tab)', { disabled: st.phase !== 'player' || ui.animating });
    }
    var fy = 308;
    if (sel && ui.forecastTarget && ui.forecastTarget.alive && st.phase === 'player') {
      drawForecast(ctx, ui, x + 12, fy, w - 24);
      fy += 208;
    } else {
      panel(ctx, x + 12, fy, w - 24, 92, 'rgba(20,38,64,0.9)');
      ctx.fillStyle = P.amber2; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'left';
      ctx.fillText('HOW TO PLAY', x + 26, fy + 26);
      ctx.fillStyle = P.text; ctx.font = '15px system-ui';
      ctx.fillText('Blue tiles = move & still shoot. Yellow = dash.', x + 26, fy + 48);
      ctx.fillText('Hover a red-bracketed foe to preview the shot,', x + 26, fy + 68);
      ctx.fillText('click to fire. Lantern light: +10 to hit.', x + 26, fy + 88 - 6);
      fy += 104;
    }
    // combat log
    ctx.fillStyle = P.faint; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'left';
    ctx.fillText('COMBAT LOG', x + 16, fy + 6);
    var ly = fy + 28;
    var maxLogLines = Math.max(1, Math.min(5, Math.floor((592 - ly) / 21)));
    st.log.slice(0, maxLogLines).forEach(function (entry) {
      ctx.fillStyle = entry.cls === 'good' ? '#b8f0c0' : (entry.cls === 'bad' ? '#ffc9c9' : P.dim);
      ctx.font = '14.5px system-ui';
      var text = entry.text.length > 52 ? entry.text.slice(0, 51) + '…' : entry.text;
      ctx.fillText('· ' + text, x + 16, ly);
      ly += 21;
    });
    button(ctx, ui, 'end-turn', x + 16, 600, w - 32, 52,
      st.phase === 'player' ? 'END TURN  (Space)' : 'ENEMY TURN…',
      { primary: true, disabled: st.phase !== 'player' || ui.animating || !!st.over, font: 20 });
  }

  function drawFooter(ctx, ui) {
    ctx.fillStyle = P.faint; ctx.font = '14px system-ui'; ctx.textAlign = 'left';
    ctx.fillText('Click unit/tile/foe · Tab next · 1 ability · 2 overwatch/aim · Space end · Esc · M mute · R restart', 28, 700);
    ctx.textAlign = 'right';
    ctx.fillText('Shield ½ = half cover −20 · ▣ = full cover −40 · ! = foe hunting that warden', LT.W - 28, 700);
  }

  LT.drawMissionSelect = function (ctx, ui, frame) {
    var grad = ctx.createLinearGradient(0, 0, 0, LT.H);
    grad.addColorStop(0, '#10233f'); grad.addColorStop(1, '#071222');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, LT.W, LT.H);
    // aurora-ish lantern glow bands + drifting motes
    for (var b = 0; b < 3; b++) {
      ctx.fillStyle = 'rgba(' + (b === 1 ? '63,217,192' : '255,179,71') + ',0.07)';
      ctx.beginPath(); ctx.moveTo(0, 120 + b * 90);
      for (var x = 0; x <= LT.W; x += 32) ctx.lineTo(x, 120 + b * 90 + Math.sin(x * 0.006 + frame * 0.02 + b * 2) * 34);
      ctx.lineTo(LT.W, LT.H); ctx.lineTo(0, LT.H); ctx.closePath(); ctx.fill();
    }
    for (var i = 0; i < 70; i++) {
      ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(frame * 0.03 + i));
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc((i * 173.3) % LT.W, (i * 97.7) % 430, 2, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = P.amber; ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('🏮 LANTERNFALL', LT.W / 2, 118);
    ctx.fillStyle = P.text; ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText('T A C T I C S', LT.W / 2, 158);
    ctx.fillStyle = P.dim; ctx.font = '18px system-ui';
    ctx.fillText('Five lantern wardens. One drowned coast. Cover, flanks and light decide every shot.', LT.W / 2, 192);
    // roster cards
    LT.ROSTER.forEach(function (kind, idx) {
      var c = LT.CLASSES[kind], cx = 92 + idx * 224, cy = 216;
      panel(ctx, cx, cy, 204, 118);
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(cx + 102, cy + 34, 20, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#0a1220'; ctx.font = 'bold 19px system-ui';
      ctx.fillText(c.glyph, cx + 102, cy + 41);
      ctx.fillStyle = P.text; ctx.font = 'bold 17px system-ui';
      ctx.fillText(LT.HERO_NAMES[kind] + ' · ' + c.name, cx + 102, cy + 74);
      ctx.fillStyle = P.dim; ctx.font = '14px system-ui';
      ctx.fillText('HP ' + c.hp + ' · Move ' + c.move + ' · Range ' + c.range, cx + 102, cy + 94);
      ctx.fillStyle = P.amber2; ctx.font = 'bold 14px system-ui';
      ctx.fillText('✦ ' + c.ability, cx + 102, cy + 112);
    });
    // mission buttons
    LT.MISSIONS.forEach(function (m, idx) {
      var mx = 92 + idx * 372, my = 372;
      var stars = ui.progress.stars[idx] || 0;
      panel(ctx, mx, my, 352, 168, idx === ui.missionIdx ? 'rgba(52,42,20,0.97)' : undefined);
      // shrink the title until it fits inside the 352px card
      ctx.fillStyle = P.text; ctx.textAlign = 'center';
      var titleSize = 21;
      ctx.font = 'bold ' + titleSize + 'px system-ui';
      while (ctx.measureText(m.name).width > 324 && titleSize > 15) {
        titleSize--;
        ctx.font = 'bold ' + titleSize + 'px system-ui';
      }
      ctx.fillText(m.name, mx + 176, my + 38);
      ctx.fillStyle = P.dim; ctx.font = '15px system-ui';
      wrapText(ctx, m.brief, mx + 176, my + 66, 312, 20);
      ctx.fillStyle = P.amber; ctx.font = '22px system-ui';
      ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), mx + 176, my + 122);
      button(ctx, ui, 'mission-' + idx, mx + 76, my + 128, 200, 32, '▶  PLAY', { primary: true, font: 16 });
    });
    ctx.fillStyle = P.dim; ctx.font = '16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('Difficulty:', LT.W / 2 - 190, 592);
    ['easy', 'normal', 'hard'].forEach(function (d, idx) {
      button(ctx, ui, 'diff-' + d, LT.W / 2 - 120 + idx * 124, 566, 112, 40,
        d.toUpperCase(), { primary: ui.difficulty === d, font: 15 });
    });
    button(ctx, ui, 'skirmish', LT.W / 2 - 150, 622, 300, 46, '🎲  SKIRMISH (random seed)', { font: 16 });
    ctx.fillStyle = P.faint; ctx.font = '14px system-ui';
    ctx.fillText('Blue move = shoot after · Yellow dash = both actions · Cover shields show −20 / −40 · Forecast before you commit', LT.W / 2, 700);
  };

  function wrapText(ctx, text, cx, y, maxW, lh) {
    var words = text.split(' '), line = '', lines = [];
    words.forEach(function (w) {
      if (ctx.measureText(line + ' ' + w).width > maxW && line) { lines.push(line); line = w; }
      else line = line ? line + ' ' + w : w;
    });
    if (line) lines.push(line);
    lines.slice(0, 2).forEach(function (l, i) { ctx.fillText(l, cx, y + i * lh); });
  }

  LT.drawEndOverlay = function (ctx, ui) {
    var st = ui.st, won = st.over === 'won';
    ctx.fillStyle = 'rgba(5,10,20,0.72)'; ctx.fillRect(0, 0, LT.W, LT.H);
    panel(ctx, 340, 150, 600, 400, won ? 'rgba(24,44,30,0.97)' : 'rgba(52,24,28,0.97)');
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? P.amber : P.red; ctx.font = 'bold 56px Georgia, serif';
    ctx.fillText(won ? '🏮 THE LIGHT HOLDS' : '🌊 THE TIDE TAKES ALL', LT.W / 2, 240);
    ctx.fillStyle = P.text; ctx.font = '20px system-ui';
    ctx.fillText(won ? st.mission.short + ' is safe until the next low water.' :
      'The wardens fall, and the fog keeps the coast.', LT.W / 2, 282);
    if (won) {
      ctx.fillStyle = P.amber; ctx.font = '44px system-ui';
      var stars = LT.stars(st);
      ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), LT.W / 2, 340);
    }
    ctx.fillStyle = P.dim; ctx.font = '18px system-ui';
    var acc = st.shotsFired ? Math.round(100 * st.shotsHit / st.shotsFired) : 0;
    ctx.fillText('Rounds ' + st.turn + ' · Kills ' + st.kills + ' · Accuracy ' + acc + '% (' +
      st.shotsHit + '/' + st.shotsFired + ') · Wardens standing ' + LT.alive(st, 'hero').length + '/5', LT.W / 2, 392);
    ctx.fillStyle = P.text; ctx.font = 'bold 26px system-ui';
    ctx.fillText('SCORE  ' + LT.score(st), LT.W / 2, 436);
    if (won && st.missionIdx < 2) button(ctx, ui, 'next-mission', 470, 466, 340, 52, '▶  NEXT MISSION', { primary: true, font: 19 });
    button(ctx, ui, 'retry', 470, won && st.missionIdx < 2 ? 528 - 40 : 466, 160, 48, '↻ RETRY', { font: 17 });
    button(ctx, ui, 'menu', 650, won && st.missionIdx < 2 ? 528 - 40 : 466, 160, 48, '☰ MISSIONS', { font: 17 });
  };

  LT.drawHUD = function (ctx, ui) {
    drawTopBar(ctx, ui);
    drawSidePanel(ctx, ui);
    drawFooter(ctx, ui);
    if (ui.st.over) LT.drawEndOverlay(ctx, ui);
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = LT;
})(typeof window !== 'undefined' ? window : globalThis);
