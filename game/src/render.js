// render.js — everything the eye sees: the rooftop stage, the two fighters
// (drawn as original vector figures, no image files), the HUD, particles
// and the title / round / match banners. Canvas 2D only.

import { COLORS, STAGE, VIEW } from './config.js';
import { STATE } from './fighter.js';
import { mulberry32, range } from './random.js';

const TAU = Math.PI * 2;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stageRng = mulberry32(20261129);
    this.skyline = [];
    for (let i = 0; i < 26; i += 1) {
      this.skyline.push({
        x: (i / 26) * VIEW.width + range(this.stageRng, -8, 8),
        w: range(this.stageRng, 34, 86),
        h: range(this.stageRng, 90, 260),
        lit: this.stageRng() < 0.5,
      });
    }
    this.embers = [];
    for (let i = 0; i < 46; i += 1) {
      this.embers.push({
        x: range(this.stageRng, 0, VIEW.width),
        y: range(this.stageRng, 0, VIEW.height),
        s: range(this.stageRng, 1, 3.2),
        v: range(this.stageRng, 0.3, 1.1),
        drift: range(this.stageRng, -0.25, 0.25),
      });
    }
    this.sparks = [];
    this.shakeX = 0;
    this.shakeY = 0;
  }

  addSparks(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * TAU + range(this.stageRng, -0.3, 0.3);
      const speed = range(this.stageRng, 2, 7);
      this.sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 14, color });
    }
  }

  draw(state) {
    const { ctx } = this;
    this.lastTick = state.tick;
    ctx.save();
    if (state.shake > 0) {
      this.shakeX = (this.stageRng() - 0.5) * state.shake;
      this.shakeY = (this.stageRng() - 0.5) * state.shake;
      ctx.translate(this.shakeX, this.shakeY);
    }
    this.drawStage(state.tick);
    if (state.screen === 'title') {
      this.drawTitleFighters(state);
      this.drawTitle(state);
    } else {
      const c = state.combat;
      this.drawFighter(c.p1, state.tick);
      this.drawFighter(c.p2, state.tick);
      this.drawProjectiles(c);
      this.drawHud(c);
      this.drawBanner(c, state);
    }
    this.drawSparks();
    this.drawEmbers(state.tick);
    ctx.restore();
  }

  // ---- stage ----

  drawStage(tick) {
    const { ctx } = this;
    const sky = ctx.createLinearGradient(0, 0, 0, STAGE.floorY);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(0.55, COLORS.skyMid);
    sky.addColorStop(1, COLORS.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, STAGE.floorY);

    // Moon and glow.
    ctx.save();
    ctx.shadowColor = COLORS.moon;
    ctx.shadowBlur = 60;
    ctx.fillStyle = COLORS.moon;
    ctx.beginPath();
    ctx.arc(1020, 130, 52, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255, 233, 176, 0.16)';
    ctx.beginPath();
    ctx.arc(1020, 130, 78, 0, TAU);
    ctx.fill();

    // City skyline.
    for (const b of this.skyline) {
      ctx.fillStyle = '#140f24';
      ctx.fillRect(b.x, STAGE.floorY - b.h, b.w, b.h);
      if (b.lit) {
        ctx.fillStyle = 'rgba(255, 214, 130, 0.75)';
        ctx.fillRect(b.x + b.w * 0.3, STAGE.floorY - b.h + 18, 5, 7);
        ctx.fillRect(b.x + b.w * 0.6, STAGE.floorY - b.h + 42, 5, 7);
      }
    }

    // Rooftop floor.
    ctx.fillStyle = COLORS.roof;
    ctx.fillRect(0, STAGE.floorY, VIEW.width, VIEW.height - STAGE.floorY);
    ctx.fillStyle = COLORS.roofEdge;
    ctx.fillRect(0, STAGE.floorY, VIEW.width, 6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let x = 40; x < VIEW.width; x += 130) {
      ctx.fillRect(x, STAGE.floorY + 34, 84, 3);
    }

    // Torches at the stage edges, flame flickering with the tick.
    this.drawTorch(40, tick);
    this.drawTorch(VIEW.width - 40, tick);
  }

  drawTorch(x, tick) {
    const { ctx } = this;
    ctx.fillStyle = '#5a4632';
    ctx.fillRect(x - 4, STAGE.floorY - 64, 8, 64);
    const flick = Math.sin(tick * 0.35 + x) * 3;
    ctx.save();
    ctx.shadowColor = '#ffb347';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath();
    ctx.moveTo(x, STAGE.floorY - 96 + flick);
    ctx.quadraticCurveTo(x + 13, STAGE.floorY - 74, x, STAGE.floorY - 62);
    ctx.quadraticCurveTo(x - 13, STAGE.floorY - 74, x, STAGE.floorY - 96 + flick);
    ctx.fill();
    ctx.restore();
  }

  // ---- fighters ----

  drawFighter(f, tick) {
    const { ctx } = this;
    if (f.state === STATE.KO) {
      this.drawFallen(f);
      return;
    }
    const def = f.def;
    const dir = f.facing;
    const hipY = f.y - f.height * 0.52;
    const shoulderY = f.y - f.height * 0.86;
    const headY = f.y - f.height * 0.97;
    const bob = f.state === STATE.IDLE ? Math.sin(tick * 0.08 + f.x) * 2 : 0;
    const lean = this.poseLean(f);
    const reach = this.poseReach(f);

    ctx.save();
    ctx.translate(f.x, 0);
    ctx.scale(dir, 1);

    // Legs: two thick lines from the hip, swinging with walk or tucked in air.
    const swing = f.state === STATE.WALK ? Math.sin(f.walkPhase) * 16 : 0;
    const legSpread = f.state === STATE.BLOCK ? 14 : 10;
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    const frontLeg = this.legPose(f, swing, legSpread, reach);
    this.limb(0, hipY + bob, frontLeg.backX, frontLeg.backY, frontLeg.backFootX, frontLeg.backFootY);
    this.limb(0, hipY + bob, frontLeg.x, frontLeg.y, frontLeg.footX, frontLeg.footY);

    // Torso: a leaning rounded bar from hip to shoulders.
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 30;
    ctx.beginPath();
    ctx.moveTo(lean * 6, hipY + bob);
    ctx.lineTo(lean * 14, shoulderY + bob);
    ctx.stroke();
    // Belt / sash.
    ctx.strokeStyle = def.trim;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(lean * 6 - 12, hipY + bob + 2);
    ctx.lineTo(lean * 6 + 14, hipY + bob + 2);
    ctx.stroke();

    // Arms: guard up, or one extended in a strike.
    const arms = this.armPose(f, shoulderY + bob, reach);
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 11;
    this.limb(0, shoulderY + bob, arms.backX, arms.backY, arms.backHandX, arms.backHandY);
    ctx.strokeStyle = def.color;
    this.limb(0, shoulderY + bob, arms.x, arms.y, arms.handX, arms.handY);
    // Fists.
    ctx.fillStyle = def.trim;
    ctx.beginPath();
    ctx.arc(arms.handX, arms.handY, 8, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(arms.backHandX, arms.backHandY, 7, 0, TAU);
    ctx.fill();

    // Head with headband; Kira's flame tails stream behind her.
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(lean * 16, headY + bob, 15, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(lean * 16 - 14, headY + bob - 4);
    ctx.lineTo(lean * 16 + 14, headY + bob - 6);
    ctx.stroke();
    if (def.id === 'kira') {
      ctx.strokeStyle = COLORS.kiraTrim;
      ctx.lineWidth = 5;
      const wave = Math.sin(tick * 0.2) * 6;
      ctx.beginPath();
      ctx.moveTo(lean * 16 - 14, headY + bob - 4);
      ctx.quadraticCurveTo(-34, headY + bob - 14 + wave, -52, headY + bob - 4 + wave);
      ctx.stroke();
    } else {
      // Orin's topknot.
      ctx.fillStyle = '#2b2b33';
      ctx.beginPath();
      ctx.arc(lean * 16 + 2, headY + bob - 14, 6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // How far the body leans forward (-1 back, 1 forward) for the current state.
  poseLean(f) {
    if (f.state === STATE.ATTACK && f.attack) {
      const move = f.attack.move;
      const t = f.stateT;
      if (f.attack.kind === 'kick' || f.attack.kind === 'airKick') return t < move.startup ? 0.3 : -0.4;
      return t < move.startup ? 0.2 : 0.9;
    }
    if (f.state === STATE.HURT) return -0.9;
    if (f.state === STATE.BLOCK) return -0.3;
    if (f.state === STATE.WIN) return 0.1;
    return 0.15;
  }

  // 0..1: how far the striking limb extends right now.
  poseReach(f) {
    if (f.state !== STATE.ATTACK || !f.attack) return 0;
    const move = f.attack.move;
    const t = f.stateT;
    if (t < move.startup) return (t / move.startup) * 0.25;
    if (t < move.startup + move.active) return 1;
    const rec = t - move.startup - move.active;
    return Math.max(0, 1 - rec / Math.max(1, move.recover));
  }

  legPose(f, swing, spread, reach) {
    const hipY = f.y - f.height * 0.52;
    if (f.state === STATE.ATTACK && f.attack && (f.attack.kind === 'kick' || f.attack.kind === 'airKick')) {
      const ext = 46 + reach * 44;
      return {
        x: ext * 0.55, y: hipY + 26, footX: ext, footY: hipY + 34,
        backX: -spread, backY: hipY + 46, backFootX: -spread - 8, backFootY: f.y,
      };
    }
    if (!f.onGround) {
      return {
        x: 12, y: hipY + 34, footX: 22, footY: hipY + 52,
        backX: -12, backY: hipY + 30, backFootX: -26, backFootY: hipY + 44,
      };
    }
    return {
      x: spread + swing, y: hipY + 44, footX: spread + swing * 1.6, footY: f.y,
      backX: -spread - swing, backY: hipY + 44, backFootX: -spread - swing * 1.6, backFootY: f.y,
    };
  }

  armPose(f, shoulderY, reach) {
    if (f.state === STATE.ATTACK && f.attack && f.attack.kind === 'punch') {
      const ext = 30 + reach * 46;
      return {
        x: ext * 0.6, y: shoulderY + 6, handX: ext, handY: shoulderY + 2,
        backX: -8, backY: shoulderY + 14, backHandX: 6, backHandY: shoulderY + 22,
      };
    }
    if (f.state === STATE.ATTACK && f.attack && f.attack.kind === 'special') {
      const ext = 26 + reach * 40;
      return {
        x: ext * 0.6, y: shoulderY + 4, handX: ext, handY: shoulderY,
        backX: -10, backY: shoulderY + 16, backHandX: 2, backHandY: shoulderY + 26,
      };
    }
    if (f.state === STATE.BLOCK) {
      return {
        x: 14, y: shoulderY + 12, handX: 34, handY: shoulderY - 2,
        backX: 10, backY: shoulderY + 22, backHandX: 32, backHandY: shoulderY + 12,
      };
    }
    if (f.state === STATE.HURT) {
      return {
        x: -6, y: shoulderY - 6, handX: -20, handY: shoulderY - 26,
        backX: 4, backY: shoulderY + 10, backHandX: -8, backHandY: shoulderY - 14,
      };
    }
    if (f.state === STATE.WIN) {
      return {
        x: 6, y: shoulderY - 8, handX: 14, handY: shoulderY - 44,
        backX: 10, backY: shoulderY + 14, backHandX: 26, backHandY: shoulderY + 8,
      };
    }
    // Guard.
    return {
      x: 12, y: shoulderY + 10, handX: 30, handY: shoulderY - 4,
      backX: 8, backY: shoulderY + 20, backHandX: 24, backHandY: shoulderY + 8,
    };
  }

  limb(x1, y1, x2, y2, x3, y3) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
  }

  drawFallen(f) {
    const { ctx } = this;
    const def = f.def;
    const dir = f.facing;
    ctx.save();
    ctx.translate(f.x, STAGE.floorY - 12);
    ctx.scale(dir, 1);
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 28;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-58, 0);
    ctx.lineTo(18, 0);
    ctx.stroke();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(34, -4, 14, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-58, 0);
    ctx.lineTo(-78, -16);
    ctx.moveTo(-52, 0);
    ctx.lineTo(-66, 14);
    ctx.stroke();
    ctx.restore();
  }

  drawProjectiles(c) {
    const { ctx } = this;
    for (const pr of c.projectiles) {
      ctx.save();
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = 24;
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius * 0.45, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  // ---- HUD ----

  drawHud(c) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = COLORS.hudBack;
    ctx.fillRect(0, 0, VIEW.width, 104);

    this.healthBar(48, 18, 480, 26, c.p1.hp, 1, c.p1);
    this.healthBar(VIEW.width - 48 - 480, 18, 480, 26, c.p2.hp, -1, c.p2);
    this.meterBar(48, 50, 300, 10, c.p1);
    this.meterBar(VIEW.width - 48 - 300, 50, 300, 10, c.p2);

    // Names and round pips.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(c.p1.name, 48, 98);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = c.p1.def.trim;
    ctx.fillText(c.p1.def.title, 130, 98);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(c.p2.name, VIEW.width - 48, 98);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = c.p2.def.trim;
    ctx.fillText(c.p2.def.title, VIEW.width - 130, 98);
    this.roundPips(48 + 480, 76, c.p1);
    this.roundPips(VIEW.width - 48 - 480, 76, c.p2, true);

    // Timer in the middle.
    ctx.fillStyle = COLORS.hudFrame;
    ctx.beginPath();
    ctx.arc(VIEW.width / 2, 46, 30, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1a1033';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(c.timer), VIEW.width / 2, 56);

    // Round label.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '13px sans-serif';
    ctx.fillText(`ROUND ${c.round}`, VIEW.width / 2, 100);
    ctx.restore();
  }

  healthBar(x, y, w, h, hp, dir, fighter) {
    const { ctx } = this;
    ctx.fillStyle = '#3a0d12';
    ctx.fillRect(x, y, w, h);
    const frac = hp / 100;
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, fighter.def.color);
    grad.addColorStop(1, '#ffd23c');
    ctx.fillStyle = grad;
    if (dir === 1) ctx.fillRect(x, y, w * frac, h);
    else ctx.fillRect(x + w * (1 - frac), y, w * frac, h);
    ctx.strokeStyle = COLORS.hudFrame;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    if (hp <= 25) {
      ctx.fillStyle = `rgba(255, 60, 40, ${0.25 + 0.2 * Math.sin((this.lastTick || 0) / 9)})`;
      ctx.fillRect(x, y, w, h);
    }
  }

  meterBar(x, y, w, h, fighter) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fighter.meter >= 50 ? '#ffd23c' : fighter.def.trim;
    ctx.fillRect(x, y, w * (fighter.meter / 100), h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    if (fighter.meter >= 50) {
      ctx.fillStyle = '#ffd23c';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(fighter.def.specialName + ' READY', x, y + h + 13);
    }
  }

  roundPips(x, y, fighter, right = false) {
    const { ctx } = this;
    for (let i = 0; i < 2; i += 1) {
      const px = right ? x + 8 + i * 22 : x - 8 - i * 22;
      ctx.beginPath();
      ctx.arc(px, y, 7, 0, TAU);
      ctx.fillStyle = i < fighter.roundsWon ? '#ffd23c' : 'rgba(255,255,255,0.25)';
      ctx.fill();
      ctx.strokeStyle = COLORS.hudFrame;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // ---- banners ----

  drawBanner(c, state) {
    const { ctx } = this;
    const t = c.phaseT;
    ctx.save();
    ctx.textAlign = 'center';
    if (c.phase === 'intro') {
      const label = t < 55 ? `ROUND ${c.round}` : 'FIGHT!';
      const scale = t < 55 ? 1 : 1 + Math.max(0, 0.25 - (t - 55) * 0.02);
      ctx.translate(VIEW.width / 2, 330);
      ctx.scale(scale, scale);
      ctx.font = 'bold 84px sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillText(label, 4, 6);
      ctx.fillStyle = t < 55 ? '#ffffff' : '#ffd23c';
      ctx.fillText(label, 0, 0);
    } else if (c.phase === 'roundEnd' && c.roundWinner) {
      ctx.font = 'bold 96px sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillText('K.O.!', VIEW.width / 2 + 4, 336);
      ctx.fillStyle = '#ff3b2f';
      ctx.fillText('K.O.!', VIEW.width / 2, 330);
      ctx.font = 'bold 30px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${c.roundWinner.name} TAKES ROUND ${c.round}`, VIEW.width / 2, 392);
    } else if (c.phase === 'roundEnd' && !c.roundWinner) {
      ctx.font = 'bold 84px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('DRAW', VIEW.width / 2, 330);
    } else if (c.phase === 'matchEnd' && c.matchWinner) {
      ctx.font = 'bold 72px sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillText(`${c.matchWinner.name} WINS!`, VIEW.width / 2 + 4, 306);
      ctx.fillStyle = '#ffd23c';
      ctx.fillText(`${c.matchWinner.name} WINS!`, VIEW.width / 2, 300);
      ctx.font = '24px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('Press R or click for a rematch', VIEW.width / 2, 360);
    }
    if (c.phase === 'fight') {
      ctx.font = '15px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillText('P1: A/D move · W jump · S block · F punch · G kick · H special      P2: ←/→ move · ↑ jump · ↓ block · , punch · . kick · / special', VIEW.width / 2, 706);
    }
    ctx.restore();
  }

  // ---- title screen ----

  drawTitleFighters(state) {
    const c = state.combat;
    this.drawFighter(c.p1, state.tick);
    this.drawFighter(c.p2, state.tick);
  }

  drawTitle(state) {
    const { ctx } = this;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 8, 20, 0.45)';
    ctx.fillRect(0, 96, VIEW.width, 250);
    ctx.font = 'bold 92px sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillText('EMBER CLASH', VIEW.width / 2 + 4, 196);
    const grad = ctx.createLinearGradient(340, 120, 940, 200);
    grad.addColorStop(0, COLORS.kira);
    grad.addColorStop(0.5, '#ffd23c');
    grad.addColorStop(1, COLORS.orin);
    ctx.fillStyle = grad;
    ctx.fillText('EMBER CLASH', VIEW.width / 2, 190);
    ctx.font = '26px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('A two-player rooftop duel — best of three rounds', VIEW.width / 2, 238);
    ctx.font = '17px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('KIRA, the Ember Brawler  vs  ORIN, the Gale Monk', VIEW.width / 2, 272);
    ctx.fillText('Land hits to charge your meter, then unleash a special at 50.', VIEW.width / 2, 300);

    const blink = Math.floor(state.tick / 30) % 2 === 0;
    if (blink) {
      ctx.font = 'bold 26px sans-serif';
      ctx.fillStyle = '#ffd23c';
      ctx.fillText('PRESS ENTER OR CLICK TO START', VIEW.width / 2, 388);
    }

    ctx.font = '16px monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.textAlign = 'left';
    ctx.fillText('PLAYER 1 — KIRA', 64, 448);
    ctx.fillText('A / D ... move', 64, 476);
    ctx.fillText('W ..... jump', 64, 502);
    ctx.fillText('S ..... block', 64, 528);
    ctx.fillText('F ..... punch', 64, 554);
    ctx.fillText('G ..... kick', 64, 580);
    ctx.fillText('H ..... special', 64, 606);
    ctx.textAlign = 'right';
    ctx.fillText('PLAYER 2 — ORIN', 1216, 448);
    ctx.fillText('← / → ... move', 1216, 476);
    ctx.fillText('↑ ..... jump', 1216, 502);
    ctx.fillText('↓ ..... block', 1216, 528);
    ctx.fillText(', ..... punch', 1216, 554);
    ctx.fillText('. ..... kick', 1216, 580);
    ctx.fillText('/ ..... special', 1216, 606);
    ctx.textAlign = 'center';
    ctx.font = '14px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('An original game — art, fighters and moves made for this entry. No network, no files beyond this page.', VIEW.width / 2, 690);
    ctx.restore();
  }

  // ---- particles ----

  drawSparks() {
    const { ctx } = this;
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const s of this.sparks) {
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.25;
      s.life -= 1;
      ctx.globalAlpha = Math.max(0, s.life / 14);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  drawEmbers(tick) {
    const { ctx } = this;
    ctx.save();
    for (const e of this.embers) {
      const y = ((e.y - tick * e.v) % VIEW.height + VIEW.height) % VIEW.height;
      const x = (e.x + Math.sin(tick * 0.01 + e.y) * 6 + tick * e.drift * 0.1) % VIEW.width;
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(tick * 0.05 + e.x);
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(x < 0 ? x + VIEW.width : x, y, e.s, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}
