// demo.js — deterministic autopilot for the screenshot scenes.
// ?shot=title shows the title screen with both fighters posing.
// ?shot=fight plays a scripted bout forward a fixed number of ticks.
// ?shot=ko plays until a knockout lands, then holds the winner's pose.
// The same seed always gives the same frame, because every choice comes
// from the seeded generator and the fight runs on fixed 1/60 ticks.

import { mulberry32 } from './random.js';

function autopilotButtons(fighter, foe, rng, tick) {
  const gap = foe.x - fighter.x;
  const dist = Math.abs(gap);
  const dir = gap >= 0 ? 1 : -1;
  const buttons = {
    left: false,
    right: false,
    jump: false,
    block: false,
    punch: false,
    kick: false,
    special: false,
  };
  // Wander, close the distance, strike when in reach, block sometimes.
  const mood = Math.floor(tick / 45) % 4;
  if (dist > 130) {
    if (dir === 1) buttons.right = true;
    else buttons.left = true;
    if (mood === 3 && rng() < 0.02) buttons.jump = true;
  } else if (dist > 95) {
    if (rng() < 0.5) {
      if (dir === 1) buttons.right = true;
      else buttons.left = true;
    }
    if (rng() < 0.06) buttons.kick = true;
  } else {
    if (rng() < 0.12) buttons.punch = true;
    else if (rng() < 0.08) buttons.kick = true;
    else if (rng() < 0.05) buttons.block = true;
    if (fighter.meter >= 50 && rng() < 0.1) buttons.special = true;
    if (rng() < 0.03) buttons.jump = true;
  }
  return buttons;
}

export class Demo {
  constructor(combat, seed) {
    this.combat = combat;
    this.rng = mulberry32(seed);
    this.tick = 0;
    this.target = 0;
    this.mode = null;
    this.done = false;
  }

  start(mode) {
    this.mode = mode;
    this.tick = 0;
    this.done = false;
    if (mode === 'title') this.target = 120;
    else if (mode === 'fight') this.target = 60 * 7;
    else if (mode === 'ko') this.target = 60 * 60; // upper bound; ends early on KO
  }

  // Advance one tick of the scripted scene. Returns true when the frame to
  // photograph has been reached.
  step() {
    if (this.done) return true;
    this.tick += 1;
    const c = this.combat;
    if (this.mode === 'title') {
      // Fighters idle on the title screen.
      c.p1.update({ left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false }, c.p2);
      c.p2.update({ left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false }, c.p1);
      if (this.tick >= this.target) this.done = true;
      return this.done;
    }
    // A real bout, both sides driven by the autopilot.
    const b1 = autopilotButtons(c.p1, c.p2, this.rng, this.tick);
    const b2 = autopilotButtons(c.p2, c.p1, this.rng, this.tick);
    c.update(b1, b2);
    if (this.mode === 'fight') {
      // Keep the fight in its middle: if a round ended, start the next one.
      if (c.phase === 'matchEnd') c.resetMatch();
      if (this.tick >= this.target) this.done = true;
    } else if (this.mode === 'ko') {
      if (c.phase === 'roundEnd' && c.roundWinner && c.phaseT > 40) this.done = true;
      if (this.tick >= this.target) this.done = true;
    }
    return this.done;
  }
}
