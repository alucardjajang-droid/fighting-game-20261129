// config.js — every tuning number for Ember Clash, in one place.
// The game is an original two-player fighting game: two rival fighters,
// Kira (ember brawler) and Orin (gale monk), duel on a night rooftop.

export const VIEW = { width: 1280, height: 720 };
export const STAGE = { floorY: 600, leftWall: 70, rightWall: 1210 };
export const TICK = 1 / 60;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

export const COLORS = {
  skyTop: '#1a1033',
  skyMid: '#3b1d4e',
  skyLow: '#7a2e3f',
  moon: '#ffe9b0',
  roof: '#2a2333',
  roofEdge: '#4a3a5c',
  kira: '#ff5a3c',
  kiraDark: '#c22e1d',
  kiraTrim: '#ffb347',
  orin: '#2fd6c8',
  orinDark: '#0f7a72',
  orinTrim: '#b8fff2',
  hudBack: 'rgba(10, 8, 20, 0.72)',
  hudFrame: '#e8d9a0',
};

// One fighter definition each. Same skeleton, different reach, speed and special.
export const FIGHTERS = {
  kira: {
    id: 'kira',
    name: 'KIRA',
    title: 'Ember Brawler',
    color: COLORS.kira,
    dark: COLORS.kiraDark,
    trim: COLORS.kiraTrim,
    width: 64,
    height: 148,
    walkSpeed: 3.4,
    jumpSpeed: 13.5,
    punch: { startup: 4, active: 4, recover: 8, range: 82, damage: 6, knock: 3.2, hitstop: 4, meter: 8 },
    kick: { startup: 8, active: 5, recover: 14, range: 108, damage: 9, knock: 6, hitstop: 6, meter: 11 },
    airKick: { startup: 3, active: 9, recover: 0, range: 96, damage: 8, knock: 5, hitstop: 5, meter: 9 },
    special: { kind: 'bolt', cost: 50, startup: 12, recover: 18, damage: 14, speed: 9.5, hitstop: 8 },
    specialName: 'EMBER BOLT',
  },
  orin: {
    id: 'orin',
    name: 'ORIN',
    title: 'Gale Monk',
    color: COLORS.orin,
    dark: COLORS.orinDark,
    trim: COLORS.orinTrim,
    width: 74,
    height: 156,
    walkSpeed: 2.9,
    jumpSpeed: 12.5,
    punch: { startup: 5, active: 4, recover: 9, range: 78, damage: 7, knock: 3.6, hitstop: 4, meter: 8 },
    kick: { startup: 9, active: 6, recover: 16, range: 112, damage: 10, knock: 7, hitstop: 6, meter: 11 },
    airKick: { startup: 3, active: 9, recover: 0, range: 98, damage: 9, knock: 5.5, hitstop: 5, meter: 9 },
    special: { kind: 'rush', cost: 50, startup: 8, recover: 20, damage: 14, speed: 11, hitstop: 8 },
    specialName: 'GALE RUSH',
  },
};

// Keyboard bindings. Player 1 on the left hand, player 2 on the right.
export const KEYS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', punch: 'KeyF', kick: 'KeyG', special: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', punch: 'Comma', kick: 'Period', special: 'Slash' },
};

export const GRAVITY = 0.75;
export const BLOCK_CHIP = 1;
export const METER_ON_TAKE = 6;
export const METER_ON_BLOCK = 3;
