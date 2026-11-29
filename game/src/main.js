// main.js — Ember Clash bootstrap: screens, the fixed-timestep loop,
// keyboard + mouse play, and the deterministic ?shot= scenes for screenshots.

import { FIGHTERS, KEYS, VIEW } from './config.js';
import { Fighter } from './fighter.js';
import { Combat } from './combat.js';
import { Renderer } from './render.js';
import { Input, readPlayer } from './input.js';
import { SoundBank } from './audio.js';
import { Demo } from './demo.js';
import { mulberry32 } from './random.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;

const input = new Input();
input.attachMouse(canvas);
const sounds = new SoundBank();
const rng = mulberry32(seed);

const p1 = new Fighter(FIGHTERS.kira, 430, 1);
const p2 = new Fighter(FIGHTERS.orin, 850, -1);
const combat = new Combat(p1, p2, rng);
const renderer = new Renderer(canvas);

let screen = 'title'; // title | fight
let tick = 0;

function playEvents(events) {
  for (const e of events) {
    if (e.type === 'hit') {
      renderer.addSparks(e.x, e.y, '#ffd23c', 14);
      sounds.hit();
    } else if (e.type === 'block') {
      renderer.addSparks(e.x, e.y, '#9fd8ff', 8);
      sounds.block();
    } else if (e.type === 'special') {
      sounds.special();
    } else if (e.type === 'ko') {
      sounds.ko();
    } else if (e.type === 'fight') {
      sounds.round();
    }
  }
}

function startMatch() {
  sounds.unlock();
  combat.resetMatch();
  screen = 'fight';
}

// ---- screenshot scenes: run the demo synchronously, paint once, freeze ----
if (shotMode) {
  const demo = new Demo(combat, seed);
  if (shotMode === 'title') {
    screen = 'title';
    combat.startRound();
    demo.start('title');
  } else {
    screen = 'fight';
    combat.resetMatch();
    demo.start(shotMode);
  }
  let guard = 0;
  while (!demo.step() && guard < 6000) guard += 1;
  // Drain the visible results of the last events into particles.
  playEvents(combat.events);
  tick = demo.tick;
  renderer.draw({ screen, combat, tick, shake: combat.shake });
  window.__shotReady = true;
} else {
  // ---- live play ----
  let last = performance.now();
  let acc = 0;
  const STEP_MS = 1000 / 60;

  function frame(now) {
    requestAnimationFrame(frame);
    acc += Math.min(100, now - last);
    last = now;
    while (acc >= STEP_MS) {
      acc -= STEP_MS;
      tick += 1;
      stepLive();
    }
    renderer.draw({ screen, combat, tick, shake: combat.shake });
    combat.shake = Math.max(0, combat.shake - 1);
  }

  function stepLive() {
    sounds.unlock();
    if (screen === 'title') {
      combat.p1.update(
        { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false },
        combat.p2,
      );
      combat.p2.update(
        { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false },
        combat.p1,
      );
      if (input.wasPressed('Enter') || input.wasPressed('Space') || input.mouse.clicked) {
        startMatch();
      }
      input.endTick();
      return;
    }

    if (combat.phase === 'matchEnd' && (input.wasPressed('KeyR') || input.mouse.clicked)) {
      startMatch();
      input.endTick();
      return;
    }

    const b1 = readPlayer(input, KEYS.p1);
    const b2 = readPlayer(input, KEYS.p2);
    combat.update(b1, b2);
    playEvents(combat.events);
    input.endTick();
  }

  requestAnimationFrame(frame);
}
