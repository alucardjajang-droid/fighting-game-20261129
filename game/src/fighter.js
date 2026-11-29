// fighter.js — one duellist: physics, states, attacks and meter.
// A fighter is a state machine: idle, walk, jump, attack, block, hurt, ko, win.
// Attacks are data from config.js; this file only runs them.

import { GRAVITY, STAGE } from './config.js';

export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  ATTACK: 'attack',
  BLOCK: 'block',
  HURT: 'hurt',
  KO: 'ko',
  WIN: 'win',
};

export class Fighter {
  constructor(def, x, facing) {
    this.def = def;
    this.name = def.name;
    this.x = x;
    this.y = STAGE.floorY;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 faces right, -1 faces left
    this.width = def.width;
    this.height = def.height;
    this.hp = 100;
    this.meter = 0;
    this.roundsWon = 0;
    this.state = STATE.IDLE;
    this.stateT = 0; // ticks spent in this state
    this.attack = null; // { kind, move, hasHit } while attacking
    this.onGround = true;
    this.walkPhase = 0;
    this.rushing = false; // true while a Gale Rush dash is active
  }

  get busy() {
    return (
      this.state === STATE.ATTACK ||
      this.state === STATE.HURT ||
      this.state === STATE.KO ||
      this.state === STATE.WIN
    );
  }

  get blocking() {
    return this.state === STATE.BLOCK;
  }

  get alive() {
    return this.hp > 0;
  }

  setState(state) {
    this.state = state;
    this.stateT = 0;
  }

  // Body box the opponent's attacks test against.
  hurtbox() {
    const crouch = this.state === STATE.BLOCK ? 0.86 : 1;
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height * crouch,
      w: this.width,
      h: this.height * crouch,
    };
  }

  // The reach of the attack now in its active window, or null.
  attackBox() {
    if (this.state !== STATE.ATTACK || !this.attack) return null;
    const move = this.attack.move;
    const t = this.stateT;
    const front = this.x + (this.facing * this.width) / 2;
    if (this.rushing) {
      // A Gale Rush hits with the body itself while the dash runs.
      return {
        x: this.facing === 1 ? front : front - 70,
        y: this.y - this.height * 0.9,
        w: 70,
        h: this.height * 0.6,
      };
    }
    if (t < move.startup || t >= move.startup + move.active) return null;
    const reach = move.range;
    return {
      x: this.facing === 1 ? front : front - reach,
      y: this.y - this.height * 0.92,
      w: reach,
      h: this.height * 0.62,
    };
  }

  startAttack(kind) {
    const move = kind === 'punch' ? this.def.punch : kind === 'kick' ? this.def.kick : this.def.airKick;
    this.attack = { kind, move, hasHit: false };
    this.setState(STATE.ATTACK);
    if (kind === 'airKick') this.vx = this.facing * 2.2;
  }

  startSpecial() {
    if (this.meter < this.def.special.cost) return false;
    this.meter -= this.def.special.cost;
    this.attack = { kind: 'special', move: this.def.special, hasHit: false };
    this.setState(STATE.ATTACK);
    this.rushing = this.def.special.kind === 'rush';
    return true;
  }

  takeHit(damage, knock, blocked) {
    if (blocked) {
      this.hp = Math.max(0, this.hp - damage);
      this.vx = -this.facing * knock * 0.4;
      return;
    }
    this.hp = Math.max(0, this.hp - damage);
    this.vx = -this.facing * knock;
    this.vy = -1.2;
    this.attack = null;
    this.rushing = false;
    if (this.hp <= 0) {
      this.setState(STATE.KO);
      this.vx = -this.facing * 7;
      this.vy = -6;
    } else {
      this.setState(STATE.HURT);
    }
  }

  gainMeter(amount) {
    this.meter = Math.min(100, this.meter + amount);
  }

  // One simulation tick: read the player's buttons and move the state machine.
  update(buttons, foe) {
    this.stateT += 1;
    this.faceFoe(foe);

    switch (this.state) {
      case STATE.KO:
      case STATE.WIN:
        break;
      case STATE.HURT: {
        if (this.stateT >= 14) this.setState(STATE.IDLE);
        break;
      }
      case STATE.ATTACK: {
        const move = this.attack.move;
        if (this.rushing) {
          this.vx = this.facing * this.def.special.speed;
          if (this.stateT >= this.def.special.startup + 14) {
            this.rushing = false;
            this.setState(STATE.IDLE);
          }
        } else if (this.attack.kind === 'airKick') {
          if (this.onGround) {
            this.attack = null;
            this.setState(STATE.IDLE);
          }
        } else {
          const active = move.active ?? 0;
          if (this.stateT >= move.startup + active + move.recover) {
            this.attack = null;
            this.setState(STATE.IDLE);
          }
        }
        break;
      }
      case STATE.BLOCK: {
        if (!buttons.block || !this.onGround) this.setState(STATE.IDLE);
        break;
      }
      default: {
        // Idle, walk or jump: the player is in control.
        if (!this.onGround) {
          // Airborne: drift a little, and a strike becomes a jump kick.
          if (buttons.left || buttons.right) {
            const dir = buttons.left ? -1 : 1;
            this.vx = dir * this.def.walkSpeed * 0.6;
          }
          if (buttons.punch || buttons.kick) this.startAttack('airKick');
        } else if (buttons.block) {
          this.setState(STATE.BLOCK);
          this.vx = 0;
        } else if (buttons.special) {
          if (!this.startSpecial()) this.tryStrike(buttons);
        } else if (buttons.punch) {
          this.startAttack('punch');
        } else if (buttons.kick) {
          this.startAttack('kick');
        } else if (buttons.jump) {
          this.vy = -this.def.jumpSpeed;
          this.onGround = false;
          this.setState(STATE.JUMP);
        } else if (buttons.left || buttons.right) {
          const dir = buttons.left ? -1 : 1;
          this.vx = dir * this.def.walkSpeed;
          this.setState(STATE.WALK);
          this.walkPhase += 0.28;
        } else {
          this.vx = 0;
          if (this.state !== STATE.IDLE) this.setState(STATE.IDLE);
        }
        break;
      }
    }

    this.applyPhysics();
  }

  tryStrike(buttons) {
    if (buttons.punch) this.startAttack('punch');
    else if (buttons.kick) this.startAttack('kick');
  }

  faceFoe(foe) {
    if (this.state === STATE.KO || this.state === STATE.WIN) return;
    if (this.state === STATE.ATTACK || this.state === STATE.HURT) return;
    this.facing = foe.x >= this.x ? 1 : -1;
  }

  applyPhysics() {
    if (!this.onGround) this.vy += GRAVITY;
    this.x += this.vx;
    this.y += this.vy;
    const half = this.width / 2;
    if (this.x < STAGE.leftWall + half) this.x = STAGE.leftWall + half;
    if (this.x > STAGE.rightWall - half) this.x = STAGE.rightWall - half;
    if (this.y >= STAGE.floorY) {
      this.y = STAGE.floorY;
      this.vy = 0;
      this.onGround = true;
      if (this.state === STATE.JUMP) this.setState(STATE.IDLE);
    } else {
      this.onGround = false;
    }
    // Friction on the ground when nobody is driving.
    if (this.onGround && this.state !== STATE.WALK && !this.rushing) {
      this.vx *= 0.6;
      if (Math.abs(this.vx) < 0.2) this.vx = 0;
    }
  }

  resetForRound(x, facing) {
    this.x = x;
    this.y = STAGE.floorY;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = 100;
    this.meter = 0;
    this.attack = null;
    this.rushing = false;
    this.onGround = true;
    this.setState(STATE.IDLE);
  }
}
