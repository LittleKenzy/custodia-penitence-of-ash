/**
 * CUSTODIA: PENITENCE OF ASH — Pure Deterministic Headless 60Hz Game Engine.
 * Zero DOM dependencies: runs identically in Node.js (headless sim/RL/testing) and Browser Canvas.
 */

import {
  ARENA,
  BOSS_ROSTER,
  DT,
  PLAYER_CFG,
  PRAYERS,
  RL_ACTIONS,
  WEAPONS,
} from './constants.js';
import { createBossState, stepBoss } from './bosses.js';
import { SeededRng, fnv1aHash } from './rng.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function aabbOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return (
    ax - aw * 0.5 < bx + bw * 0.5 &&
    ax + aw * 0.5 > bx - bw * 0.5 &&
    ay - ah < by &&
    ay > by - bh
  );
}

function rectCenterOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return (
    Math.abs(ax - bx) < (aw + bw) * 0.5 &&
    Math.abs(ay - by) < (ah + bh) * 0.5
  );
}

export function normalizeInput(raw = {}) {
  return {
    left: !!raw.left,
    right: !!raw.right,
    up: !!raw.up,
    down: !!raw.down,
    jumpPressed: !!raw.jumpPressed,
    jumpHeld: !!raw.jumpHeld,
    dashPressed: !!raw.dashPressed,
    attackPressed: !!raw.attackPressed,
    parryPressed: !!raw.parryPressed,
    healPressed: !!raw.healPressed,
    prayerPressed: !!raw.prayerPressed,
    specialPressed: !!raw.specialPressed,
    executePressed: !!raw.executePressed,
    weaponSelect: typeof raw.weaponSelect === 'number' ? raw.weaponSelect : -1,
    weaponCycle: raw.weaponCycle ? (raw.weaponCycle > 0 ? 1 : -1) : 0,
    prayerCycle: raw.prayerCycle ? 1 : 0,
  };
}

export function actionIdToInput(actionId, sim) {
  const inp = normalizeInput();
  const bossDir = sim.boss.x >= sim.player.x ? 1 : -1;
  switch (actionId) {
    case 0: break; // NOOP
    case 1: inp.left = true; break;
    case 2: inp.right = true; break;
    case 3: inp.jumpPressed = true; inp.jumpHeld = true; break;
    case 4: inp.left = true; inp.jumpPressed = true; inp.jumpHeld = true; break;
    case 5: inp.right = true; inp.jumpPressed = true; inp.jumpHeld = true; break;
    case 6: inp.left = true; inp.dashPressed = true; break;
    case 7: inp.right = true; inp.dashPressed = true; break;
    case 8: inp.attackPressed = true; break;
    case 9: inp.left = true; inp.attackPressed = true; break;
    case 10: inp.right = true; inp.attackPressed = true; break;
    case 11: inp.down = true; inp.attackPressed = true; break; // Dive Slam
    case 12: inp.parryPressed = true; break;
    case 13: inp.healPressed = true; break;
    case 14: inp.prayerPressed = true; break;
    case 15: inp.specialPressed = true; break;
    case 16: inp.weaponCycle = 1; break;
    case 17:
      if (bossDir < 0) inp.left = true; else inp.right = true;
      inp.executePressed = true;
      break;
    default: break;
  }
  return inp;
}

export class GameSim {
  constructor({ bossIndex = 0, seed = 1337, beads = [], maxTicks = 60 * 180 } = {}) {
    this.bossIndex = bossIndex % BOSS_ROSTER.length;
    this.seed = seed >>> 0;
    this.beads = [...beads];
    this.maxTicks = maxTicks;
    this.reset(this.bossIndex, this.seed, this.beads);
  }

  reset(bossIndex = this.bossIndex, seed = this.seed, beads = this.beads) {
    this.bossIndex = bossIndex % BOSS_ROSTER.length;
    this.seed = seed >>> 0;
    this.beads = [...beads];
    this.rng = new SeededRng(this.seed);

    const hasVitality = this.beads.includes('bead_vitality');
    const maxHp = PLAYER_CFG.maxHp + (hasVitality ? 25 : 0);
    const maxFlasks = PLAYER_CFG.maxFlasks + (hasVitality ? 1 : 0);

    this.tick = 0;
    this.hitstop = 0;
    this.cameraShake = 0;
    this.outcome = 'ongoing'; // ongoing | victory | defeat | timeout
    this.lastActionId = 0;

    this.player = {
      x: ARENA.width * 0.22,
      y: ARENA.floorY,
      vx: 0,
      vy: 0,
      w: PLAYER_CFG.w,
      h: PLAYER_CFG.h,
      facing: 1,
      onGround: true,
      onWall: 0, // -1 left wall, 1 right wall, 0 none
      coyoteTimer: PLAYER_CFG.coyoteTicks,
      jumpBuffer: 0,
      jumpsLeft: 2,
      airDashReady: true,
      dropThroughTimer: 0,

      hp: maxHp,
      maxHp,
      fervour: 35,
      maxFervour: PLAYER_CFG.maxFervour,
      flasks: maxFlasks,
      maxFlasks,

      weaponIdx: 1, // Start with iconic Ruego Al Alba
      prayerIdx: 0,

      // Weapon unique gauges
      veredictoIgnited: false,
      ruegoBloodGauge: 0, // 0..100
      ruegoBloodPactTimer: 0,
      sarmientoHits: 0, // 0..9 -> tier 0..3

      // Combat states & timers
      state: 'idle', // idle | run | jump | fall | wall | dash | attack | dive | parry | heal | hurt | dead
      attackTimer: 0,
      attackDuration: 0,
      attackCombo: 0,
      attackHitDone: false,
      diveStartY: 0,
      dashTimer: 0,
      dashCooldown: 0,
      parryTimer: 0,
      parryCooldown: 0,
      healTimer: 0,
      invulnTimer: 0,
      tientoTimer: 0,
      hurtTimer: 0,
      flashTimer: 0,
      afterimages: [],

      // Stats for ranking & RL metrics
      damageDealt: 0,
      damageTaken: 0,
      parriesLanded: 0,
      executionsLanded: 0,
      hitsTaken: 0,
      comboCount: 0,
      maxCombo: 0,
      comboDecay: 0,
      animTick: 0,
    };

    this.boss = createBossState(this.bossIndex);
    this.projectiles = [];
    this.shockwaves = [];
    this.hazards = [];
    this.prayersActive = [];
    this.events = []; // Events generated during the current tick
    this.allEvents = []; // Compact milestone timeline for replays
    this.nextProjId = 1;
    this.prevScore = 0;

    return this.getFramePayload();
  }

  getBeadMultipliers() {
    return {
      dmg: this.beads.includes('bead_steel') ? 1.18 : 1.0,
      fervour: this.beads.includes('bead_fervour') ? 1.3 : 1.0,
      prayer: this.beads.includes('bead_fervour') ? 1.15 : 1.0,
      poise: this.beads.includes('bead_poise') ? 1.3 : 1.0,
    };
  }

  pushEvent(type, payload = {}) {
    const ev = { tick: this.tick, type, ...payload };
    this.events.push(ev);
    if (['parry', 'phase2', 'stagger', 'execution', 'heal', 'prayer', 'victory', 'defeat'].includes(type)) {
      this.allEvents.push(ev);
    }
  }

  spawnProjectile(spriteKey, x, y, vx, vy, damage, radius, owner = 'boss', gravity = false, homing = false) {
    if (this.projectiles.length >= 48) return;
    this.projectiles.push({
      id: this.nextProjId++,
      spriteKey,
      x,
      y,
      vx,
      vy,
      damage,
      radius,
      owner,
      gravity,
      homing,
      life: 240,
    });
  }

  spawnShockwave(x, y, dir, speed, damage, color) {
    if (this.shockwaves.length >= 16) return;
    this.shockwaves.push({
      id: this.nextProjId++,
      x,
      y,
      dir,
      speed,
      damage,
      color,
      w: 38,
      h: 46,
      life: 75,
    });
  }

  spawnHazard(kind, x, y, w, h, warnTicks, activeTicks, damage, color) {
    if (this.hazards.length >= 20) return;
    this.hazards.push({
      id: this.nextProjId++,
      kind, // beam | spike
      x,
      y,
      w,
      h,
      warnTicks,
      maxWarnTicks: warnTicks,
      activeTicks,
      damage,
      color,
      hitDone: false,
    });
  }

  stepAction(actionId) {
    this.lastActionId = actionId;
    const prevBossHp = this.boss.hp;
    const prevPlayerHp = this.player.hp;
    const prevParries = this.player.parriesLanded;
    const prevExecs = this.player.executionsLanded;

    const inp = actionIdToInput(actionId, this);
    this.step(inp);

    // Shaped step reward for RL (strictly zero on terminal / non-progress)
    let reward = 0;
    const dmgDealt = prevBossHp - this.boss.hp;
    const dmgTaken = prevPlayerHp - this.player.hp;
    if (dmgDealt > 0) reward += dmgDealt * 0.04;
    if (dmgTaken > 0) reward -= dmgTaken * 0.05;
    if (this.player.parriesLanded > prevParries) reward += 1.5;
    if (this.player.executionsLanded > prevExecs) reward += 2.0;
    if (this.outcome === 'victory') reward += 15.0 + (this.player.hp / this.player.maxHp) * 5.0;
    if (this.outcome === 'defeat') reward -= 10.0;
    reward -= 0.002; // Slight time pressure against stalling

    return {
      obs: this.getObservation(),
      reward,
      done: this.outcome !== 'ongoing',
      info: {
        tick: this.tick,
        outcome: this.outcome,
        bossHpPct: this.boss.hp / this.boss.maxHp,
        playerHpPct: this.player.hp / this.player.maxHp,
        parries: this.player.parriesLanded,
      },
    };
  }

  step(rawInput = {}) {
    this.events = [];
    if (this.outcome !== 'ongoing') return this.getFramePayload();

    const inp = normalizeInput(rawInput);
    this.tick++;
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake * 0.84 - 0.15);

    // Hit-stop freezes world motion briefly for visceral melee/parry impact!
    if (this.hitstop > 0) {
      this.hitstop--;
      return this.getFramePayload();
    }

    this.stepPlayer(inp);
    stepBoss(this);
    this.stepPrayers();
    this.stepProjectiles();
    this.stepShockwaves();
    this.stepHazards();
    this.resolveCombat();

    // Terminal checks
    if (this.boss.hp <= 0 && this.boss.state !== 'dead') {
      this.boss.hp = 0;
      this.boss.state = 'dead';
      this.outcome = 'victory';
      this.hitstop = 14;
      this.cameraShake = 18;
      this.pushEvent('victory', { boss: this.boss.id, tick: this.tick, hitsTaken: this.player.hitsTaken });
    } else if (this.player.hp <= 0 && this.player.state !== 'dead') {
      this.player.hp = 0;
      this.player.state = 'dead';
      this.outcome = 'defeat';
      this.hitstop = 10;
      this.cameraShake = 14;
      this.pushEvent('defeat', { boss: this.boss.id, tick: this.tick });
    } else if (this.tick >= this.maxTicks) {
      this.outcome = 'timeout';
      this.pushEvent('timeout', { boss: this.boss.id, tick: this.tick });
    }

    return this.getFramePayload();
  }

  stepPlayer(inp) {
    const p = this.player;
    p.animTick++;

    if (p.invulnTimer > 0) p.invulnTimer--;
    if (p.tientoTimer > 0) p.tientoTimer--;
    if (p.flashTimer > 0) p.flashTimer--;
    if (p.dashCooldown > 0) p.dashCooldown--;
    if (p.parryCooldown > 0) p.parryCooldown--;
    if (p.dropThroughTimer > 0) p.dropThroughTimer--;
    if (p.hurtTimer > 0) p.hurtTimer--;
    if (p.comboDecay > 0) {
      p.comboDecay--;
      if (p.comboDecay === 0) p.comboCount = 0;
    }
    if (p.ruegoBloodPactTimer > 0) {
      p.ruegoBloodPactTimer--;
      p.ruegoBloodGauge = Math.max(0, (p.ruegoBloodPactTimer / 420) * 100);
    }

    // Decay ghost afterimages
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= 0.12;
      if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
    }

    // Weapon & Prayer switching (allowed anytime except dead/heal)
    if (p.state !== 'dead' && p.state !== 'heal') {
      if (inp.weaponSelect >= 0 && inp.weaponSelect < WEAPONS.length && inp.weaponSelect !== p.weaponIdx) {
        p.weaponIdx = inp.weaponSelect;
        this.pushEvent('weapon_switch', { weapon: WEAPONS[p.weaponIdx].id });
      } else if (inp.weaponCycle !== 0) {
        p.weaponIdx = (p.weaponIdx + inp.weaponCycle + WEAPONS.length) % WEAPONS.length;
        this.pushEvent('weapon_switch', { weapon: WEAPONS[p.weaponIdx].id });
      }
      if (inp.prayerCycle) {
        p.prayerIdx = (p.prayerIdx + 1) % PRAYERS.length;
      }
    }

    const weap = WEAPONS[p.weaponIdx];

    // Jump buffer
    if (inp.jumpPressed) p.jumpBuffer = PLAYER_CFG.jumpBufferTicks;
    else if (p.jumpBuffer > 0) p.jumpBuffer--;

    // Weapon Special [C]
    if (inp.specialPressed && p.state !== 'dead' && p.state !== 'heal') {
      if (weap.id === 'veredicto') {
        if (!p.veredictoIgnited && p.fervour >= 10) {
          p.veredictoIgnited = true;
          this.pushEvent('ignite', { x: p.x, y: p.y - 34, active: true });
        } else {
          p.veredictoIgnited = false;
        }
      } else if (weap.id === 'ruego' && p.ruegoBloodGauge >= 60 && p.ruegoBloodPactTimer <= 0) {
        p.ruegoBloodPactTimer = 420;
        this.cameraShake = Math.max(this.cameraShake, 6);
        this.pushEvent('blood_pact', { x: p.x, y: p.y - 34 });
      } else if (weap.id === 'sarmiento' && p.fervour >= 15) {
        // Quick lightning charge surge
        p.fervour = Math.max(0, p.fervour - 15);
        p.sarmientoHits = Math.min(9, p.sarmientoHits + 3);
        this.pushEvent('lightning', { x: p.x, y: p.y - 34, tier: Math.floor(p.sarmientoHits / 3) });
      }
    }

    // Execution on staggered boss!
    if ((inp.executePressed || (inp.attackPressed && this.boss.state === 'staggered')) &&
        this.boss.state === 'staggered' &&
        Math.hypot(this.boss.x - p.x, (this.boss.y - 50) - (p.y - 30)) < 165 &&
        p.state !== 'dead' && p.state !== 'heal') {
      const mult = this.getBeadMultipliers();
      const dmg = Math.round(PLAYER_CFG.executionDamage * mult.dmg);
      this.damageBoss(dmg, 0, true);
      p.fervour = Math.min(p.maxFervour, p.fervour + 28 * mult.fervour);
      p.executionsLanded++;
      p.invulnTimer = Math.max(p.invulnTimer, 24);
      this.boss.state = 'recover';
      this.boss.stateTimer = 26;
      this.boss.poise = 0;
      this.hitstop = 12;
      this.cameraShake = 16;
      this.pushEvent('execution', { x: this.boss.x, y: this.boss.y - 60, damage: dmg });
      return;
    }

    // Prayer Casting [R]
    const prayer = PRAYERS[p.prayerIdx];
    if (inp.prayerPressed && p.fervour >= prayer.cost && p.state !== 'dead' && p.state !== 'heal' && p.state !== 'hurt') {
      p.fervour = Math.max(0, p.fervour - prayer.cost);
      if (prayer.id === 'tiento') {
        p.tientoTimer = prayer.duration;
      } else {
        this.prayersActive.push({
          id: prayer.id,
          x: this.boss.x,
          y: ARENA.floorY,
          timer: prayer.duration,
          maxTimer: prayer.duration,
          color: prayer.color,
        });
      }
      this.cameraShake = Math.max(this.cameraShake, 7);
      this.pushEvent('prayer', { prayer: prayer.id, x: p.x, y: p.y - 40, targetX: this.boss.x });
    }

    // Bile Flask Heal [H]
    if (inp.healPressed && p.flasks > 0 && p.hp < p.maxHp && p.onGround &&
        p.state !== 'heal' && p.state !== 'dash' && p.state !== 'hurt' && p.state !== 'dead') {
      p.state = 'heal';
      p.healTimer = PLAYER_CFG.flaskDuration;
      p.vx *= 0.25;
      return;
    }

    if (p.state === 'heal') {
      p.vx *= 0.8;
      p.healTimer--;
      if (p.healTimer === 4) {
        p.flasks--;
        const healed = Math.min(p.maxHp - p.hp, PLAYER_CFG.flaskHeal);
        p.hp += healed;
        this.pushEvent('heal', { x: p.x, y: p.y - 36, amount: healed });
      }
      if (p.healTimer <= 0) {
        p.state = 'idle';
      }
      this.integratePlayerPhysics(inp);
      return;
    }

    // Parry Start [F / Right-Click] — can cancel idle/run/jump/attack recovery!
    const inRecovery = p.state === 'attack' && p.attackTimer <= weap.recovery;
    if (inp.parryPressed && p.parryCooldown <= 0 &&
        (p.state === 'idle' || p.state === 'run' || p.state === 'jump' || p.state === 'fall' || inRecovery)) {
      p.state = 'parry';
      p.parryTimer = weap.parryWindow;
      p.parryCooldown = PLAYER_CFG.parryCooldown;
      p.vx *= 0.3;
      this.pushEvent('parry_stance', { x: p.x, y: p.y - 34, facing: p.facing });
    }

    if (p.state === 'parry') {
      p.vx *= 0.85;
      p.parryTimer--;
      if (p.parryTimer <= 0) {
        p.state = p.onGround ? 'idle' : 'fall';
      }
      this.integratePlayerPhysics(inp);
      return;
    }

    // Shadow Dash [Shift / K] — cancels attack recovery & works mid-air!
    const canDash = p.dashCooldown <= 0 && (p.onGround || p.airDashReady) && p.state !== 'dash' && p.state !== 'hurt';
    if (inp.dashPressed && canDash) {
      if (inp.left) p.facing = -1;
      else if (inp.right) p.facing = 1;
      p.state = 'dash';
      p.dashTimer = PLAYER_CFG.dashTicks;
      p.dashCooldown = PLAYER_CFG.dashCooldown;
      p.invulnTimer = Math.max(p.invulnTimer, PLAYER_CFG.dashIframes);
      if (!p.onGround) p.airDashReady = false;
      p.vx = p.facing * PLAYER_CFG.dashSpeed;
      p.vy = 0;
      p.attackTimer = 0;
      this.pushEvent('dash', { x: p.x, y: p.y - 30, facing: p.facing });
    }

    if (p.state === 'dash') {
      if (p.dashTimer % 3 === 0) {
        p.afterimages.push({ x: p.x, y: p.y, facing: p.facing, alpha: 0.72, color: weap.color });
      }
      p.vx = p.facing * PLAYER_CFG.dashSpeed;
      p.vy = 0;
      p.dashTimer--;
      if (p.dashTimer <= 0) {
        p.vx = p.facing * PLAYER_CFG.moveSpeed * 0.65;
        p.state = p.onGround ? 'idle' : 'fall';
      }
      this.integratePlayerPhysics(inp);
      return;
    }

    // Ruego Al Alba Air Dive Slam [Down + Attack in Air]
    if (inp.attackPressed && inp.down && !p.onGround && p.weaponIdx === 1 && p.state !== 'dive' && p.state !== 'hurt') {
      p.state = 'dive';
      p.diveStartY = p.y;
      p.vx *= 0.2;
      p.vy = 780;
      p.attackHitDone = false;
      this.pushEvent('dive_start', { x: p.x, y: p.y - 30 });
    }

    if (p.state === 'dive') {
      p.vy = 840;
      p.dropThroughTimer = Math.max(p.dropThroughTimer, 4);
      p.invulnTimer = Math.max(p.invulnTimer, 4);
      p.afterimages.push({ x: p.x, y: p.y, facing: p.facing, alpha: 0.65, color: '#e03448' });
      this.integratePlayerPhysics(inp);
      if (p.onGround) {
        const dropHeight = Math.max(0, p.y - p.diveStartY);
        const mult = this.getBeadMultipliers();
        const slamDmg = Math.round((WEAPONS[1].diveSlamBaseDmg + dropHeight * 0.14) * mult.dmg);
        this.cameraShake = Math.max(this.cameraShake, 12);
        this.pushEvent('dive_slam', { x: p.x, y: p.y, damage: slamDmg });
        if (Math.abs(this.boss.x - p.x) < 175 && Math.abs(this.boss.y - p.y) < 150) {
          this.damageBoss(slamDmg, Math.round(28 * mult.poise), false);
          p.fervour = Math.min(p.maxFervour, p.fervour + 14 * mult.fervour);
          p.ruegoBloodGauge = Math.min(100, p.ruegoBloodGauge + 18);
          this.hitstop = 7;
        }
        p.state = 'idle';
      }
      return;
    }

    // Melee Attack Start [J / Z / Left-Click]
    const canAttack = p.state !== 'attack' && p.state !== 'hurt' && p.state !== 'dead';
    if (inp.attackPressed && canAttack) {
      if (inp.left) p.facing = -1;
      else if (inp.right) p.facing = 1;
      p.state = 'attack';
      p.attackDuration = weap.startup + weap.active + weap.recovery;
      p.attackTimer = p.attackDuration;
      p.attackCombo = (p.attackCombo + 1) % 3;
      p.attackHitDone = false;
      if (weap.id === 'sarmiento') {
        p.vx = p.facing * weap.lungeVx;
      } else if (p.onGround) {
        p.vx = p.facing * 95;
      }
      this.pushEvent('player_swing', {
        weapon: weap.id,
        x: p.x + p.facing * 42,
        y: p.y - 34,
        facing: p.facing,
        ignited: p.veredictoIgnited,
        bloodPact: p.ruegoBloodPactTimer > 0,
        lightningTier: Math.floor(p.sarmientoHits / 3),
      });
    }

    // Horizontal Movement
    const moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (p.state !== 'hurt') {
      if (p.state !== 'attack') {
        if (moveDir !== 0) p.facing = moveDir;
        const accel = p.onGround ? PLAYER_CFG.accel : PLAYER_CFG.airAccel;
        if (moveDir !== 0) {
          p.vx += moveDir * accel * DT;
          p.vx = clamp(p.vx, -PLAYER_CFG.moveSpeed, PLAYER_CFG.moveSpeed);
        } else if (p.onGround) {
          const fr = PLAYER_CFG.friction * DT;
          if (Math.abs(p.vx) <= fr) p.vx = 0;
          else p.vx -= Math.sign(p.vx) * fr;
        } else {
          p.vx *= 0.94;
        }
      } else {
        // Attack steering/decay
        if (!p.onGround && moveDir !== 0) {
          p.vx += moveDir * PLAYER_CFG.airAccel * 0.45 * DT;
          p.vx = clamp(p.vx, -PLAYER_CFG.moveSpeed * 0.85, PLAYER_CFG.moveSpeed * 0.85);
        } else {
          p.vx *= 0.84;
        }
      }
    }

    // Drop through one-way platform [Down + Jump]
    if (inp.down && inp.jumpPressed && p.onGround && p.y < ARENA.floorY - 4) {
      p.dropThroughTimer = 14;
      p.onGround = false;
      p.y += 4;
      p.jumpBuffer = 0;
    }

    // Jump / Coyote Jump / Wall Jump / Double Jump
    if (p.jumpBuffer > 0 && p.state !== 'hurt') {
      if (p.onGround || (p.coyoteTimer > 0 && p.onWall === 0)) {
        p.vy = PLAYER_CFG.jumpVel;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBuffer = 0;
        p.jumpsLeft = 1;
        this.pushEvent('jump', { x: p.x, y: p.y, kind: 'ground' });
      } else if (p.onWall !== 0) {
        p.vx = -p.onWall * PLAYER_CFG.wallJumpVx;
        p.vy = PLAYER_CFG.wallJumpVy;
        p.facing = -p.onWall;
        p.onWall = 0;
        p.coyoteTimer = 0;
        p.jumpBuffer = 0;
        p.jumpsLeft = 1;
        p.airDashReady = true;
        this.pushEvent('jump', { x: p.x, y: p.y - 24, kind: 'wall' });
      } else if (p.jumpsLeft > 0) {
        p.vy = PLAYER_CFG.doubleJumpVel;
        p.jumpsLeft--;
        p.jumpBuffer = 0;
        this.pushEvent('jump', { x: p.x, y: p.y - 10, kind: 'double' });
      }
    }

    // Variable jump height cut when releasing jump early
    if (!inp.jumpHeld && p.vy < -220) {
      p.vy *= 0.68;
    }

    // Attack Timer Progression
    if (p.state === 'attack') {
      p.attackTimer--;
      const elapsed = p.attackDuration - p.attackTimer;
      const inActive = elapsed >= weap.startup && elapsed < weap.startup + weap.active;
      if (inActive && !p.attackHitDone) {
        this.checkPlayerMeleeHit(weap);
      }
      if (p.attackTimer <= 0) {
        p.state = p.onGround ? 'idle' : 'fall';
      }
    }

    this.integratePlayerPhysics(inp);

    // Update non-locked state label for sprite rendering
    if (p.state !== 'attack' && p.state !== 'hurt' && p.state !== 'dead') {
      if (p.onWall !== 0 && !p.onGround && p.vy > 0) p.state = 'wall';
      else if (!p.onGround) p.state = p.vy < 0 ? 'jump' : 'fall';
      else if (Math.abs(p.vx) > 25) p.state = 'run';
      else p.state = 'idle';
    } else if (p.state === 'hurt' && p.hurtTimer <= 0) {
      p.state = p.onGround ? 'idle' : 'fall';
    }
  }

  integratePlayerPhysics(inp) {
    const p = this.player;
    const prevY = p.y;

    // Gravity (reduced during wall slide)
    if (p.state !== 'dash') {
      p.vy += PLAYER_CFG.gravity * DT;
      const maxFall = p.onWall !== 0 && p.vy > 0 ? PLAYER_CFG.wallSlideMaxFall : PLAYER_CFG.maxFall;
      p.vy = Math.min(p.vy, maxFall);
    }

    p.x += p.vx * DT;
    p.y += p.vy * DT;

    // Walls & Wall Cling detection
    p.onWall = 0;
    const halfW = p.w * 0.5;
    if (p.x <= ARENA.leftWall + halfW) {
      p.x = ARENA.leftWall + halfW;
      if (!p.onGround && inp.left) p.onWall = -1;
      if (p.vx < 0) p.vx = 0;
    } else if (p.x >= ARENA.rightWall - halfW) {
      p.x = ARENA.rightWall - halfW;
      if (!p.onGround && inp.right) p.onWall = 1;
      if (p.vx > 0) p.vx = 0;
    }

    // Ceiling clamp
    if (p.y - p.h < ARENA.ceilingY) {
      p.y = ARENA.ceilingY + p.h;
      p.vy = Math.max(0, p.vy);
    }

    // Floor & One-Way Platform landing
    p.onGround = false;
    if (p.vy >= 0 && p.dropThroughTimer <= 0) {
      for (const plat of ARENA.platforms) {
        if (
          p.x + halfW * 0.7 > plat.x &&
          p.x - halfW * 0.7 < plat.x + plat.w &&
          prevY <= plat.y + 4 &&
          p.y >= plat.y
        ) {
          p.y = plat.y;
          p.vy = 0;
          p.onGround = true;
          break;
        }
      }
    }

    if (p.y >= ARENA.floorY) {
      p.y = ARENA.floorY;
      p.vy = 0;
      p.onGround = true;
    }

    if (p.onGround) {
      p.coyoteTimer = PLAYER_CFG.coyoteTicks;
      p.jumpsLeft = 2;
      p.airDashReady = true;
    } else if (p.coyoteTimer > 0) {
      p.coyoteTimer--;
    }

    // NaN / Safety Guard
    if (!Number.isFinite(p.x)) p.x = ARENA.width * 0.5;
    if (!Number.isFinite(p.y)) p.y = ARENA.floorY;
    if (!Number.isFinite(p.vx)) p.vx = 0;
    if (!Number.isFinite(p.vy)) p.vy = 0;
  }

  checkPlayerMeleeHit(weap) {
    const p = this.player;
    const b = this.boss;
    if (b.state === 'dead') return;

    const hx = p.x + p.facing * (weap.reachX * 0.54);
    const hy = p.y - p.h * 0.52;
    const ry = weap.reachY * (p.onGround ? 1.0 : 1.28);
    const bossCy = b.y - b.h * 0.5;

    if (!rectCenterOverlap(hx, hy, weap.reachX, ry, b.x, bossCy, b.w, b.h)) {
      return;
    }

    p.attackHitDone = true;
    const mult = this.getBeadMultipliers();
    let dmg = weap.damage * mult.dmg;
    let poise = weap.poiseDamage * mult.poise;

    // Weapon-unique combat mechanics!
    if (weap.id === 'veredicto' && p.veredictoIgnited) {
      if (p.fervour >= weap.igniteFervourCost) {
        p.fervour -= weap.igniteFervourCost;
        dmg += weap.igniteBonusDmg * mult.dmg;
        poise += 10;
        this.pushEvent('fire_burst', { x: b.x, y: bossCy });
      } else {
        p.veredictoIgnited = false;
      }
    } else if (weap.id === 'ruego') {
      p.ruegoBloodGauge = Math.min(100, p.ruegoBloodGauge + 12);
      if (p.ruegoBloodPactTimer > 0) {
        dmg *= weap.bloodPactBonus;
        p.hp = Math.min(p.maxHp, p.hp + weap.bloodPactHeal);
      }
    } else if (weap.id === 'sarmiento') {
      p.sarmientoHits = Math.min(9, p.sarmientoHits + 1);
      const tier = Math.floor(p.sarmientoHits / 3);
      dmg *= weap.lightningMultipliers[tier];
      if (tier > 0) {
        this.pushEvent('lightning', { x: b.x, y: bossCy, tier });
      }
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    this.damageBoss(finalDmg, Math.round(poise), false);
    p.fervour = Math.min(p.maxFervour, p.fervour + weap.fervourGain * mult.fervour);
    p.comboCount++;
    p.maxCombo = Math.max(p.maxCombo, p.comboCount);
    p.comboDecay = 150;
    this.hitstop = Math.max(this.hitstop, weap.hitstop);
    this.cameraShake = Math.max(this.cameraShake, weap.id === 'veredicto' ? 8 : 4);
  }

  damageBoss(rawDmg, poiseDmg, isExecution) {
    const b = this.boss;
    if (b.state === 'dead') return;
    const dmg = Math.round(rawDmg * (b.state === 'staggered' && !isExecution ? 1.55 : 1.0));
    b.hp = Math.max(0, b.hp - dmg);
    b.flashTimer = 6;
    this.player.damageDealt += dmg;
    this.pushEvent('boss_hit', { x: b.x, y: b.y - b.h * 0.55, damage: dmg, weapon: WEAPONS[this.player.weaponIdx].id });

    if (poiseDmg > 0 && b.state !== 'staggered' && b.state !== 'phase_shift' && b.hp > 0) {
      b.poise = Math.min(b.maxPoise, b.poise + poiseDmg);
      if (b.poise >= b.maxPoise) {
        b.state = 'staggered';
        b.stateTimer = 170; // ~2.83 seconds stagger window for Execution or heavy combo!
        b.parryable = false;
        b.vx = 0;
        this.hitstop = Math.max(this.hitstop, 8);
        this.cameraShake = Math.max(this.cameraShake, 12);
        this.pushEvent('stagger', { boss: b.id, x: b.x, y: b.y - b.h * 0.6 });
      }
    }
  }

  damagePlayer(dmg, knockbackX, parryable) {
    const p = this.player;
    const b = this.boss;
    if (p.state === 'dead') return;

    // Perfect Parry check!
    if (p.state === 'parry' && parryable) {
      const mult = this.getBeadMultipliers();
      p.parriesLanded++;
      p.invulnTimer = Math.max(p.invulnTimer, 22);
      p.parryTimer = 0;
      p.parryCooldown = 8; // Reward chaining parries!
      p.state = p.onGround ? 'idle' : 'fall';
      p.fervour = Math.min(p.maxFervour, p.fervour + 32 * mult.fervour);
      p.ruegoBloodGauge = Math.min(100, p.ruegoBloodGauge + 26);

      // Riposte counter-slash + huge poise break!
      const riposteDmg = Math.round(PLAYER_CFG.riposteDamage * mult.dmg);
      this.damageBoss(riposteDmg, Math.round(42 * mult.poise), false);
      if (b.state !== 'staggered' && b.state !== 'dead' && b.state !== 'phase_shift') {
        b.state = 'recover';
        b.stateTimer = 46;
        b.vx = -b.facing * 180;
        b.parriedThisMove = true;
      }
      this.hitstop = 11;
      this.cameraShake = 14;
      this.pushEvent('parry', { x: p.x + p.facing * 26, y: p.y - 38, damage: riposteDmg });
      return;
    }

    if (p.invulnTimer > 0 || p.tientoTimer > 0) return;

    p.hp = Math.max(0, p.hp - dmg);
    p.damageTaken += dmg;
    p.hitsTaken++;
    p.sarmientoHits = 0; // Verdadera Destreza resets on taking damage!
    p.comboCount = 0;
    p.invulnTimer = PLAYER_CFG.hurtIframes;
    p.hurtTimer = 14;
    p.flashTimer = 12;
    p.state = 'hurt';
    p.attackTimer = 0;
    p.healTimer = 0;
    p.vx = clamp(knockbackX || -p.facing * 260, -380, 380);
    p.vy = -240;
    this.hitstop = 6;
    this.cameraShake = Math.max(this.cameraShake, 10);
    this.pushEvent('player_hit', { x: p.x, y: p.y - 34, damage: dmg });
  }

  stepPrayers() {
    const mult = this.getBeadMultipliers();
    const b = this.boss;
    for (let i = this.prayersActive.length - 1; i >= 0; i--) {
      const pr = this.prayersActive[i];
      pr.timer--;
      if (pr.id === 'debla') {
        if (pr.timer % 6 === 0 && b.state !== 'dead') {
          if (Math.abs(b.x - pr.x) < 110) {
            this.damageBoss(Math.round(PRAYERS[0].damagePerTick * mult.prayer), 6, false);
          }
        }
      } else if (pr.id === 'taranto') {
        if (pr.timer % 7 === 0 && b.state !== 'dead') {
          const strikeX = clamp(b.x + this.rng.range(-55, 55), 100, ARENA.width - 100);
          pr.lastBoltX = strikeX;
          if (Math.abs(b.x - strikeX) < 95) {
            this.damageBoss(Math.round(PRAYERS[1].damagePerBolt * mult.prayer), 8, false);
          }
          this.pushEvent('lightning', { x: strikeX, y: b.y - 50, tier: 3 });
        }
      }
      if (pr.timer <= 0) this.prayersActive.splice(i, 1);
    }
  }

  stepProjectiles() {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life--;
      if (pr.gravity) pr.vy += 900 * DT;
      if (pr.homing && pr.life > 160) {
        const dx = p.x - pr.x;
        const dy = p.y - 32 - pr.y;
        const len = Math.hypot(dx, dy) || 1;
        pr.vx += (dx / len) * 280 * DT;
        pr.vy += (dy / len) * 280 * DT;
        const spd = Math.hypot(pr.vx, pr.vy);
        if (spd > 340) {
          pr.vx = (pr.vx / spd) * 340;
          pr.vy = (pr.vy / spd) * 340;
        }
      }
      pr.x += pr.vx * DT;
      pr.y += pr.vy * DT;

      // Hit player?
      if (pr.owner === 'boss' && rectCenterOverlap(pr.x, pr.y, pr.radius * 1.8, pr.radius * 1.8, p.x, p.y - p.h * 0.5, p.w, p.h)) {
        this.damagePlayer(pr.damage, Math.sign(pr.vx || 1) * 220, false);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.life <= 0 || pr.x < ARENA.leftWall - 40 || pr.x > ARENA.rightWall + 40 || pr.y > ARENA.floorY + 20 || pr.y < 0) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  stepShockwaves() {
    const p = this.player;
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life--;
      sw.x += sw.dir * sw.speed * DT;
      if (aabbOverlap(sw.x, sw.y, sw.w, sw.h, p.x, p.y, p.w, p.h)) {
        this.damagePlayer(sw.damage, sw.dir * 260, false);
      }
      if (sw.life <= 0 || sw.x < ARENA.leftWall || sw.x > ARENA.rightWall) {
        this.shockwaves.splice(i, 1);
      }
    }
  }

  stepHazards() {
    const p = this.player;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      if (hz.warnTicks > 0) {
        hz.warnTicks--;
      } else {
        hz.activeTicks--;
        if (!hz.hitDone && aabbOverlap(hz.x, hz.y, hz.w, hz.h, p.x, p.y, p.w, p.h)) {
          this.damagePlayer(hz.damage, (p.x < hz.x ? -1 : 1) * 240, false);
          hz.hitDone = true;
        }
        if (hz.activeTicks <= 0) {
          this.hazards.splice(i, 1);
        }
      }
    }
  }

  resolveCombat() {
    const p = this.player;
    const b = this.boss;
    if (b.state === 'dead' || p.state === 'dead') return;

    // Boss Active Attack Hitbox
    if (b.activeHitbox && !b.hitPlayerThisSwing && !b.parriedThisMove) {
      const hb = b.activeHitbox;
      if (rectCenterOverlap(hb.x, hb.y, hb.w, hb.h, p.x, p.y - p.h * 0.5, p.w, p.h)) {
        b.hitPlayerThisSwing = true;
        this.damagePlayer(hb.damage, hb.knockback, hb.parryable);
      }
    }

    // Contact damage (only when boss is NOT staggered/phase_shift/intro and player not dashing)
    if (b.state !== 'staggered' && b.state !== 'phase_shift' && b.state !== 'intro' && p.state !== 'dash') {
      if (aabbOverlap(b.x, b.y, b.w * 0.65, b.h * 0.78, p.x, p.y, p.w * 0.75, p.h * 0.85)) {
        const kb = (p.x < b.x ? -1 : 1) * 280;
        this.damagePlayer(12, kb, false);
      }
    }
  }

  getLegalActionMask() {
    const p = this.player;
    const b = this.boss;
    const mask = new Array(RL_ACTIONS.length).fill(1);
    const prayer = PRAYERS[p.prayerIdx];
    const weap = WEAPONS[p.weaponIdx];

    // Block dead actions
    if (p.state === 'dead' || this.outcome !== 'ongoing') {
      return mask.fill(0);
    }
    // Jumps when out of jumps & not on wall
    if (p.coyoteTimer <= 0 && p.jumpsLeft <= 0 && p.onWall === 0) {
      mask[3] = mask[4] = mask[5] = 0;
    }
    // Dash cooldown / air dash spent
    if (p.dashCooldown > 0 || (!p.onGround && !p.airDashReady)) {
      mask[6] = mask[7] = 0;
    }
    // Dive slam only airborne with Ruego
    if (p.onGround || p.weaponIdx !== 1) {
      mask[11] = 0;
    }
    // Parry cooldown
    if (p.parryCooldown > 0) mask[12] = 0;
    // Heal only on ground with flasks & missing HP
    if (!p.onGround || p.flasks <= 0 || p.hp >= p.maxHp) mask[13] = 0;
    // Prayer only with sufficient Fervour
    if (p.fervour < prayer.cost) mask[14] = 0;
    // Weapon special legality
    if (weap.id === 'veredicto' && !p.veredictoIgnited && p.fervour < 10) mask[15] = 0;
    if (weap.id === 'ruego' && (p.ruegoBloodGauge < 60 || p.ruegoBloodPactTimer > 0)) mask[15] = 0;
    if (weap.id === 'sarmiento' && p.fervour < 15) mask[15] = 0;
    // Execute only when boss staggered & nearby
    if (b.state !== 'staggered' || Math.hypot(b.x - p.x, (b.y - 50) - (p.y - 30)) >= 165) {
      mask[17] = 0;
    }
    return mask;
  }

  getObservation() {
    const p = this.player;
    const b = this.boss;
    // Nearest projectile
    let nearPx = 0, nearPy = 0, nearPvx = 0, nearPvy = 0, nearDist = 9999;
    for (const pr of this.projectiles) {
      const d = Math.hypot(pr.x - p.x, pr.y - (p.y - 30));
      if (d < nearDist) {
        nearDist = d;
        nearPx = (pr.x - p.x) / ARENA.width;
        nearPy = (pr.y - p.y) / ARENA.height;
        nearPvx = pr.vx / 500;
        nearPvy = pr.vy / 500;
      }
    }
    // Nearest active/warning hazard
    let nearHx = 0, nearHWarn = 0;
    let bestH = 9999;
    for (const hz of this.hazards) {
      const d = Math.abs(hz.x - p.x);
      if (d < bestH) {
        bestH = d;
        nearHx = (hz.x - p.x) / ARENA.width;
        nearHWarn = hz.warnTicks > 0 ? hz.warnTicks / 40 : -1;
      }
    }
    return [
      p.x / ARENA.width,
      p.y / ARENA.height,
      p.vx / 800,
      p.vy / 900,
      p.facing,
      p.onGround ? 1 : 0,
      p.hp / p.maxHp,
      p.fervour / p.maxFervour,
      p.flasks / Math.max(1, p.maxFlasks),
      p.weaponIdx / 2,
      p.dashCooldown / PLAYER_CFG.dashCooldown,
      p.parryCooldown / PLAYER_CFG.parryCooldown,
      p.invulnTimer > 0 || p.tientoTimer > 0 ? 1 : 0,
      p.veredictoIgnited ? 1 : 0,
      p.ruegoBloodGauge / 100,
      Math.floor(p.sarmientoHits / 3) / 3,
      (b.x - p.x) / ARENA.width,
      (b.y - p.y) / ARENA.height,
      b.vx / 700,
      b.vy / 800,
      b.hp / b.maxHp,
      b.poise / b.maxPoise,
      b.phase - 1,
      b.state === 'telegraph' ? 1 : 0,
      b.state === 'active' ? 1 : 0,
      b.state === 'staggered' ? 1 : 0,
      b.parryable ? 1 : 0,
      b.stateTimer / 60,
      nearPx,
      nearPy,
      nearPvx,
      nearPvy,
      nearHx,
      nearHWarn,
      this.shockwaves.length > 0 ? (this.shockwaves[0].x - p.x) / ARENA.width : 0,
      this.bossIndex / 5,
    ];
  }

  computeStateHash() {
    const p = this.player;
    const b = this.boss;
    return fnv1aHash([
      this.tick,
      p.x, p.y, p.vx, p.vy, p.hp, p.fervour, p.flasks, p.weaponIdx, p.sarmientoHits,
      b.x, b.y, b.vx, b.vy, b.hp, b.poise, b.phase, b.stateTimer,
      this.projectiles.length, this.shockwaves.length, this.hazards.length,
    ]);
  }

  getFramePayload() {
    const p = this.player;
    const b = this.boss;
    const def = BOSS_ROSTER[this.bossIndex];
    return {
      tick: this.tick,
      outcome: this.outcome,
      hitstop: this.hitstop,
      cameraShake: this.cameraShake,
      bossIndex: this.bossIndex,
      arenaName: def.arenaName,
      theme: def.theme,
      player: {
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        w: p.w,
        h: p.h,
        facing: p.facing,
        onGround: p.onGround,
        onWall: p.onWall,
        hp: p.hp,
        maxHp: p.maxHp,
        fervour: p.fervour,
        maxFervour: p.maxFervour,
        flasks: p.flasks,
        maxFlasks: p.maxFlasks,
        weaponIdx: p.weaponIdx,
        prayerIdx: p.prayerIdx,
        veredictoIgnited: p.veredictoIgnited,
        ruegoBloodGauge: p.ruegoBloodGauge,
        ruegoBloodPactTimer: p.ruegoBloodPactTimer,
        sarmientoTier: Math.floor(p.sarmientoHits / 3),
        state: p.state,
        attackTimer: p.attackTimer,
        attackDuration: p.attackDuration,
        parryTimer: p.parryTimer,
        invulnTimer: p.invulnTimer,
        tientoTimer: p.tientoTimer,
        flashTimer: p.flashTimer,
        afterimages: p.afterimages.map((a) => ({ ...a })),
        comboCount: p.comboCount,
        maxCombo: p.maxCombo,
        parriesLanded: p.parriesLanded,
        executionsLanded: p.executionsLanded,
        hitsTaken: p.hitsTaken,
        animTick: p.animTick,
      },
      boss: {
        id: b.id,
        name: b.name,
        epithet: b.epithet,
        spriteKey: b.spriteKey,
        x: b.x,
        y: b.y,
        w: b.w,
        h: b.h,
        facing: b.facing,
        hp: b.hp,
        maxHp: b.maxHp,
        poise: b.poise,
        maxPoise: b.maxPoise,
        phase: b.phase,
        state: b.state,
        stateTimer: b.stateTimer,
        moveId: b.moveId,
        parryable: b.parryable,
        flashTimer: b.flashTimer,
        activeHitbox: b.activeHitbox ? { ...b.activeHitbox } : null,
        animTick: b.animTick,
      },
      projectiles: this.projectiles.map((pr) => ({
        id: pr.id, spriteKey: pr.spriteKey, x: pr.x, y: pr.y, vx: pr.vx, vy: pr.vy, radius: pr.radius,
      })),
      shockwaves: this.shockwaves.map((sw) => ({
        id: sw.id, x: sw.x, y: sw.y, dir: sw.dir, w: sw.w, h: sw.h, color: sw.color, life: sw.life,
      })),
      hazards: this.hazards.map((hz) => ({
        id: hz.id, kind: hz.kind, x: hz.x, y: hz.y, w: hz.w, h: hz.h,
        warnTicks: hz.warnTicks, maxWarnTicks: hz.maxWarnTicks, activeTicks: hz.activeTicks, color: hz.color,
      })),
      prayersActive: this.prayersActive.map((pr) => ({ ...pr })),
      events: this.events.map((e) => ({ ...e })),
      rl: {
        actionId: this.lastActionId,
        actionName: RL_ACTIONS[this.lastActionId] || 'NOOP',
        legalMask: this.getLegalActionMask(),
      },
    };
  }
}
