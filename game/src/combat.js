// combat.js — hits, projectiles, hitstop and the round clock.
// Pure simulation: given two fighters and their buttons, it advances one tick
// and reports what happened (hits, blocks, KOs) for sound and particles.

import { BLOCK_CHIP, METER_ON_BLOCK, METER_ON_TAKE, ROUND_TIME, ROUNDS_TO_WIN, STAGE } from './config.js';
import { STATE } from './fighter.js';

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class Combat {
  constructor(p1, p2, rng) {
    this.p1 = p1;
    this.p2 = p2;
    this.rng = rng;
    this.projectiles = [];
    this.hitstop = 0;
    this.shake = 0;
    this.round = 1;
    this.phase = 'intro'; // intro | fight | roundEnd | matchEnd
    this.phaseT = 0;
    this.timer = ROUND_TIME;
    this.timerTick = 0;
    this.roundWinner = null;
    this.matchWinner = null;
    this.events = [];
  }

  resetMatch() {
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.round = 1;
    this.matchWinner = null;
    this.startRound();
  }

  startRound() {
    this.projectiles = [];
    this.hitstop = 0;
    this.shake = 0;
    this.p1.resetForRound(430, 1);
    this.p2.resetForRound(850, -1);
    this.timer = ROUND_TIME;
    this.timerTick = 0;
    this.roundWinner = null;
    this.phase = 'intro';
    this.phaseT = 0;
  }

  // One tick. Buttons are the two players' inputs; empty during intro/end.
  update(b1, b2) {
    this.events = [];
    this.phaseT += 1;

    if (this.hitstop > 0) {
      this.hitstop -= 1;
      return;
    }

    if (this.phase === 'intro') {
      if (this.phaseT >= 110) {
        this.phase = 'fight';
        this.phaseT = 0;
        this.events.push({ type: 'fight' });
      }
      return;
    }

    if (this.phase === 'roundEnd') {
      this.p1.update({ left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false }, this.p2);
      this.p2.update({ left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false }, this.p1);
      this.updateProjectiles();
      if (this.phaseT >= 150) {
        if (this.matchWinner) {
          this.phase = 'matchEnd';
          this.phaseT = 0;
        } else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }

    if (this.phase === 'matchEnd') return;

    // Fight phase: the clock, the fighters, the projectiles, then the hits.
    this.timerTick += 1;
    if (this.timerTick >= 60) {
      this.timerTick = 0;
      this.timer = Math.max(0, this.timer - 1);
    }
    this.p1.update(b1, this.p2);
    this.p2.update(b2, this.p1);
    this.keepApart();
    this.spawnSpecials();
    this.updateProjectiles();
    this.resolveHits(this.p1, this.p2);
    this.resolveHits(this.p2, this.p1);

    if (!this.p1.alive || !this.p2.alive) {
      this.endRound(this.p1.alive ? this.p1 : this.p2);
    } else if (this.timer <= 0) {
      const winner = this.p1.hp === this.p2.hp ? null : this.p1.hp > this.p2.hp ? this.p1 : this.p2;
      this.endRound(winner);
    }
  }

  // Bodies may not pass through each other while both stand.
  keepApart() {
    const a = this.p1;
    const b = this.p2;
    if (!a.onGround || !b.onGround) return;
    if (a.state === STATE.KO || b.state === STATE.KO) return;
    const minGap = (a.width + b.width) / 2 - 6;
    const gap = b.x - a.x;
    if (Math.abs(gap) < minGap) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      a.x = Math.max(STAGE.leftWall + a.width / 2, a.x - push * dir);
      b.x = Math.min(STAGE.rightWall - b.width / 2, b.x + push * dir);
    }
  }

  spawnSpecials() {
    for (const f of [this.p1, this.p2]) {
      if (f.state === STATE.ATTACK && f.attack && f.attack.kind === 'special' && !f.attack.hasHit) {
        if (f.def.special.kind === 'bolt' && f.stateT === f.attack.move.startup) {
          f.attack.hasHit = true;
          this.projectiles.push({
            x: f.x + (f.facing * f.width) / 2,
            y: f.y - f.height * 0.62,
            vx: f.facing * f.def.special.speed,
            owner: f,
            damage: f.def.special.damage,
            color: f.def.color,
            radius: 13,
          });
          this.events.push({ type: 'special', fighter: f });
        }
      }
    }
  }

  updateProjectiles() {
    for (const pr of this.projectiles) {
      pr.x += pr.vx;
    }
    this.projectiles = this.projectiles.filter(
      (pr) => pr.x > STAGE.leftWall - 40 && pr.x < STAGE.rightWall + 40,
    );
    for (const pr of this.projectiles) {
      const foe = pr.owner === this.p1 ? this.p2 : this.p1;
      if (foe.state === STATE.KO) continue;
      const box = { x: pr.x - pr.radius, y: pr.y - pr.radius, w: pr.radius * 2, h: pr.radius * 2 };
      if (boxesOverlap(box, foe.hurtbox())) {
        this.applyHit(pr.owner, foe, pr.damage, 5, true);
        this.projectiles = this.projectiles.filter((other) => other !== pr);
        break;
      }
    }
  }

  resolveHits(attacker, defender) {
    if (attacker.state !== STATE.ATTACK || !attacker.attack) return;
    if (attacker.attack.hasHit) return;
    if (attacker.attack.kind === 'special' && attacker.def.special.kind === 'bolt') return;
    const box = attacker.attackBox();
    if (!box) return;
    if (defender.state === STATE.KO) return;
    if (!boxesOverlap(box, defender.hurtbox())) return;
    const move = attacker.attack.move;
    this.applyHit(attacker, defender, move.damage, move.knock ?? 6, false);
    attacker.attack.hasHit = true;
    attacker.gainMeter(move.meter ?? 0);
  }

  applyHit(attacker, defender, damage, knock, isProjectile) {
    const blocked =
      defender.blocking && defender.onGround && defender.facing === -attacker.facing;
    const dealt = blocked ? BLOCK_CHIP : damage;
    defender.takeHit(dealt, knock, blocked);
    defender.gainMeter(blocked ? METER_ON_BLOCK : METER_ON_TAKE);
    const stop = isProjectile ? 8 : attacker.attack ? attacker.attack.move.hitstop : 6;
    this.hitstop = Math.max(this.hitstop, stop);
    this.shake = blocked ? 3 : 7;
    this.events.push({
      type: blocked ? 'block' : 'hit',
      x: defender.x - defender.facing * defender.width * 0.4,
      y: defender.y - defender.height * 0.62,
      attacker,
      defender,
    });
  }

  endRound(winner) {
    this.roundWinner = winner;
    if (winner) {
      winner.roundsWon += 1;
      winner.setState(STATE.WIN);
      const loser = winner === this.p1 ? this.p2 : this.p1;
      if (loser.alive) loser.setState(STATE.KO);
      if (winner.roundsWon >= ROUNDS_TO_WIN) this.matchWinner = winner;
      this.events.push({ type: 'ko', winner });
    } else {
      // A draw on time: nobody takes the round.
      this.events.push({ type: 'draw' });
    }
    this.phase = 'roundEnd';
    this.phaseT = 0;
  }
}
