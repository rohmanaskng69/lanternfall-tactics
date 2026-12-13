// Lanternfall Tactics — data: palette, classes, enemies, missions, tuning.
(function (g) {
  'use strict';
  var LT = g.LT = g.LT || {};

  LT.W = 1280; LT.H = 720;
  LT.COLS = 12; LT.ROWS = 9; LT.TILE = 64;
  LT.BX = 28; LT.BY = 96; // board origin

  LT.PAL = {
    ink: '#0a1220', deep: '#0e1a2e', panel: '#132238', panel2: '#1a2f4a',
    line: '#2c4a6e', text: '#f4ecd8', dim: '#a9bcd4', faint: '#6f87a3',
    amber: '#ffb347', amber2: '#ffd98a', teal: '#3fd9c0', blue: '#57b6ff',
    yellow: '#ffd23f', red: '#ff5d5d', violet: '#b388ff', green: '#7ee787',
    floorA: '#1d3350', floorB: '#223a5c', water: '#14506e', high: '#3a4a6b'
  };

  // Five warden classes: distinct silhouettes, one signature ability each.
  LT.CLASSES = {
    warden:    { name: 'Warden',    glyph: 'W', hp: 14, move: 4, range: 1, dmg: [4, 6], aim: 85, speed: 5,
                 color: '#ffb347', ability: 'Shield Bash', abilityKey: 'bash',
                 blurb: 'Melee wall. Bash shoves foes out of cover.' },
    arbalist:  { name: 'Arbalist',  glyph: 'A', hp: 9,  move: 4, range: 7, dmg: [3, 5], aim: 80, speed: 7,
                 color: '#57b6ff', ability: 'Overwatch', abilityKey: 'overwatch',
                 blurb: 'Long bolts. Overwatch punishes anything that moves.' },
    pyre:      { name: 'Pyrekeeper', glyph: 'P', hp: 9, move: 4, range: 5, dmg: [2, 4], aim: 75, speed: 6,
                 color: '#ff7a59', ability: 'Ember Jar', abilityKey: 'grenade',
                 blurb: 'Ember jars: splash 2 guaranteed + burn.' },
    mender:    { name: 'Mender',    glyph: 'M', hp: 10, move: 5, range: 4, dmg: [2, 3], aim: 75, speed: 8,
                 color: '#7ee787', ability: 'Kindle Heal', abilityKey: 'heal',
                 blurb: 'Heals 5 HP, clears burn. Keep light alive.' },
    skirmisher:{ name: 'Skirmisher', glyph: 'S', hp: 10, move: 6, range: 3, dmg: [3, 5], aim: 80, speed: 10,
                 color: '#3fd9c0', ability: 'Flank Strike', abilityKey: 'flank',
                 blurb: 'Fast knives. +25 crit when striking a flanked foe.' }
  };
  LT.ROSTER = ['warden', 'arbalist', 'pyre', 'mender', 'skirmisher'];
  LT.HERO_NAMES = { warden: 'Bram', arbalist: 'Sella', pyre: 'Odo', mender: 'Ines', skirmisher: 'Pell' };

  LT.ENEMIES = {
    husk:   { name: 'Tide Husk',   glyph: 'h', hp: 8,  move: 4, range: 1, dmg: [2, 4], aim: 70, speed: 4, color: '#8fa3bf', blurb: 'Shambling melee.' },
    spitter:{ name: 'Brine Spitter', glyph: 's', hp: 7, move: 4, range: 5, dmg: [2, 3], aim: 72, speed: 6, color: '#b388ff', blurb: 'Spits burning brine.' },
    brute:  { name: 'Ballast Brute', glyph: 'B', hp: 16, move: 3, range: 1, dmg: [4, 7], aim: 68, speed: 3, color: '#ff5d5d', blurb: 'Slow, huge, hits like a falling mast.' },
    wraith: { name: 'Fog Wraith',  glyph: 'w', hp: 8,  move: 6, range: 2, dmg: [3, 5], aim: 78, speed: 9, color: '#d6c9ff', blurb: 'Blinks through fog; hates lantern light.' },
    mother: { name: 'Mother of Low Water', glyph: 'M', hp: 30, move: 3, range: 4, dmg: [4, 6], aim: 75, speed: 5, color: '#ff2e88', blurb: 'Boss. Her wave shoves the whole squad.' }
  };

  // Terrain legend: . dock floor  ~ shallow water (cost 2)  ^ high deck (+10 aim)
  // c crate = half cover (-20)   W stone wall = full cover (-40, blocks sight)
  // * lantern shrine (light radius 3)   x deep channel (impassable)
  LT.MISSIONS = [
    {
      id: 'pier', name: 'Mission 1 — The Drowned Pier', short: 'Drowned Pier',
      objective: 'Defeat every tide-thing on the pier.',
      brief: 'Fog took the ferry bell. Take the pier back, tile by tile.',
      map: [
        '....c...c...',
        '.c...~~...s.',
        '...W.~~.W...',
        '..^..~~..c..',
        '.*..c~~..*..',
        '..c..~~..^..',
        '...W.~~.W...',
        '.c...~~...c.',
        '....c...c...'
      ],
      heroes: [[1, 4], [0, 2], [0, 6], [1, 7], [2, 4]],
      foes: [['husk', 9, 2], ['husk', 10, 6], ['spitter', 11, 4], ['husk', 8, 4], ['spitter', 10, 1], ['brute', 11, 7], ['husk', 9, 8]],
      wave2: [['wraith', 11, 0], ['husk', 11, 8]]
    },
    {
      id: 'market', name: 'Mission 2 — Saltmarket Rooftops', short: 'Saltmarket',
      objective: 'Clear the rooftops. Mind the high decks.',
      brief: 'Spitters nest above the market. High ground is a weapon.',
      map: [
        '^^..c....c..',
        '^^.W...W..s.',
        '..c..~~...c.',
        '.c...~~.W...',
        '...*.~~..*..',
        '.W...~~...c.',
        '..c..~~.c...',
        '.s.W...W.^^.',
        '....c...^^..'
      ],
      heroes: [[1, 4], [0, 3], [0, 5], [1, 6], [2, 4]],
      foes: [['spitter', 10, 1], ['spitter', 9, 7], ['husk', 9, 4], ['wraith', 11, 4], ['brute', 10, 4], ['husk', 8, 2], ['husk', 8, 6]],
      wave2: [['wraith', 11, 0], ['wraith', 11, 8], ['spitter', 11, 4]]
    },
    {
      id: 'mother', name: 'Mission 3 — Mother of Low Water', short: 'Low Water',
      objective: 'Break the Mother before the tide covers the shrines.',
      brief: 'She comes with the low water. Keep both shrines lit.',
      map: [
        '....c..c....',
        '.c...~~...c.',
        '...W.xx.W...',
        '..^..xx..^..',
        '.*........*.',
        '..c..xx..c..',
        '...W.xx.W...',
        '.c...~~...c.',
        '....c..c....'
      ],
      heroes: [[1, 4], [0, 2], [0, 6], [1, 7], [2, 4]],
      foes: [['mother', 10, 4], ['husk', 9, 2], ['husk', 9, 6], ['spitter', 11, 1], ['spitter', 11, 7], ['wraith', 8, 4]],
      wave2: [['husk', 11, 0], ['husk', 11, 8], ['brute', 11, 4]]
    }
  ];

  LT.TUNING = {
    coverHalf: 20, coverFull: 40, overwatchPenalty: 10,
    highBonus: 10, lightBonus: 10, fogPenalty: 15,
    flankCrit: 25, baseCrit: 10, grenadeDamage: 2, grenadeRange: 6,
    healAmount: 5, lanternRadius: 2, shrineRadius: 3
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = LT;
})(typeof window !== 'undefined' ? window : globalThis);
