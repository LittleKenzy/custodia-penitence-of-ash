/**
 * Multi-phase AI & telegraphed move state machines for all 6 gothic bosses.
 * Pure deterministic logic — operates solely on GameSim state and SeededRng.
 */

import { ARENA, BOSS_ROSTER } from './constants.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createBossState(bossIndex) {
  const def = BOSS_ROSTER[bossIndex % BOSS_ROSTER.length];
  return {
    defIndex: def.index,
    id: def.id,
    name: def.name,
    epithet: def.epithet,
    arenaName: def.arenaName,
    spriteKey: def.spriteKey,
    x: ARENA.width * 0.76,
    y: def.flying ? def.hoverY : ARENA.floorY,
    vx: 0,
    vy: 0,
    w: def.w,
    h: def.h,
    facing: -1,
    hp: def.maxHp,
    maxHp: def.maxHp,
    poise: 0,
    maxPoise: def.maxPoise,
    phase: 1,
    flying: def.flying,
    hoverY: def.hoverY || ARENA.floorY,
    state: 'intro', // intro | idle | telegraph | active | recover | staggered | phase_shift | dead
    stateTimer: 48,
    moveId: null,
    moveStep: 0,
    moveData: {},
    parryable: false,
    parriedThisMove: false,
    hitPlayerThisSwing: false,
    flashTimer: 0,
    activeHitbox: null, // { x, y, w, h, damage, parryable, knockback }
    lastMoveId: null,
    animTick: 0,
  };
}

function chooseNextMove(sim, b, def) {
  const p = sim.player;
  const dist = Math.abs(p.x - b.x);
  const candidates = def.moves.filter((m) => {
    if (b.phase === 1 && (m === 'furnace_leap' || m === 'mirage_flurry' || m === 'cross_nova' || m === 'molten_barrage' || m === 'eclipse_judgment' || m === 'ascended_fracture')) {
      return false;
    }
    return true;
  });

  // Slight distance preference while keeping full variety & avoiding repeating same move twice
  const filtered = candidates.filter((m) => m !== b.lastMoveId);
  const pool = filtered.length > 0 ? filtered : candidates;

  // Weight closer melee moves when close, ranged when far
  if (dist < 220 && sim.rng.nextFloat() < 0.55) {
    const closePreferred = pool.filter((m) =>
      ['bell_slam', 'chain_sweep', 'triple_dash_slash', 'gauntlet_crush', 'iron_charge', 'celestial_cleave', 'blink_thrust', 'swoop_dive'].includes(m)
    );
    if (closePreferred.length > 0) return sim.rng.pick(closePreferred);
  }
  return sim.rng.pick(pool);
}

function getTelegraphSpec(moveId, phase) {
  const fast = phase === 2 ? 0.84 : 1.0;
  const t = (base) => Math.max(18, Math.round(base * fast));
  switch (moveId) {
    case 'bell_slam': return { telegraph: t(34), active: 14, recover: t(28), parryable: true };
    case 'chain_sweep': return { telegraph: t(28), active: 18, recover: t(24), parryable: true };
    case 'ember_rain': return { telegraph: t(30), active: 36, recover: t(24), parryable: false };
    case 'furnace_leap': return { telegraph: t(26), active: 40, recover: t(30), parryable: false };

    case 'triple_dash_slash': return { telegraph: t(24), active: 56, recover: t(28), parryable: true };
    case 'blood_wheel': return { telegraph: t(26), active: 20, recover: t(22), parryable: false };
    case 'ceiling_plunge': return { telegraph: t(28), active: 36, recover: t(26), parryable: false };
    case 'mirage_flurry': return { telegraph: t(24), active: 46, recover: t(28), parryable: true };

    case 'judgement_pillars': return { telegraph: t(34), active: 26, recover: t(24), parryable: false };
    case 'skull_barrage': return { telegraph: t(26), active: 32, recover: t(22), parryable: false };
    case 'thorn_eruption': return { telegraph: t(32), active: 26, recover: t(24), parryable: false };
    case 'cross_nova': return { telegraph: t(28), active: 28, recover: t(26), parryable: false };

    case 'iron_charge': return { telegraph: t(32), active: 44, recover: t(32), parryable: true };
    case 'spike_quake': return { telegraph: t(32), active: 22, recover: t(28), parryable: false };
    case 'gauntlet_crush': return { telegraph: t(28), active: 14, recover: t(26), parryable: true };
    case 'molten_barrage': return { telegraph: t(26), active: 54, recover: t(30), parryable: false };

    case 'feather_fan': return { telegraph: t(26), active: 24, recover: t(20), parryable: false };
    case 'spear_rain': return { telegraph: t(30), active: 34, recover: t(24), parryable: false };
    case 'swoop_dive': return { telegraph: t(28), active: 34, recover: t(24), parryable: true };
    case 'eclipse_judgment': return { telegraph: t(32), active: 44, recover: t(28), parryable: false };

    case 'celestial_cleave': return { telegraph: t(26), active: 34, recover: t(24), parryable: true };
    case 'blink_thrust': return { telegraph: t(24), active: 22, recover: t(22), parryable: true };
    case 'sanctum_pillars': return { telegraph: t(30), active: 30, recover: t(22), parryable: false };
    case 'radiant_nova': return { telegraph: t(28), active: 26, recover: t(24), parryable: false };
    case 'ascended_fracture': return { telegraph: t(26), active: 52, recover: t(28), parryable: true };
    default: return { telegraph: 30, active: 20, recover: 24, parryable: true };
  }
}

export function stepBoss(sim) {
  const b = sim.boss;
  const p = sim.player;
  const def = BOSS_ROSTER[b.defIndex];
  b.animTick++;
  if (b.flashTimer > 0) b.flashTimer--;
  b.activeHitbox = null;

  if (b.state === 'dead') {
    b.vx *= 0.85;
    if (!b.flying) {
      b.vy = Math.min(b.vy + 1400 * (1 / 60), 700);
      b.y = Math.min(ARENA.floorY, b.y + b.vy * (1 / 60));
    }
    return;
  }

  // Trigger Phase 2 at <= 50% HP!
  if (b.phase === 1 && b.hp <= b.maxHp * 0.5 && b.state !== 'phase_shift') {
    b.phase = 2;
    b.state = 'phase_shift';
    b.stateTimer = 54;
    b.vx = 0;
    b.vy = 0;
    b.parryable = false;
    b.moveId = null;
    sim.cameraShake = Math.max(sim.cameraShake, 16);
    sim.pushEvent('phase2', { boss: b.id, x: b.x, y: b.y - b.h * 0.5 });
    return;
  }

  // Phase Shift roar & crimson shockwave push
  if (b.state === 'phase_shift') {
    b.stateTimer--;
    if (b.stateTimer === 24) {
      sim.spawnShockwave(b.x, ARENA.floorY, -1, 380, 14, def.theme.accent);
      sim.spawnShockwave(b.x, ARENA.floorY, 1, 380, 14, def.theme.accent);
    }
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.stateTimer = 18;
    }
    return;
  }

  // Intro brief dramatic pause
  if (b.state === 'intro') {
    b.facing = p.x < b.x ? -1 : 1;
    b.stateTimer--;
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.stateTimer = 22;
    }
    return;
  }

  // Staggered / Penance Break state!
  if (b.state === 'staggered') {
    b.vx *= 0.82;
    b.parryable = false;
    b.stateTimer--;
    if (!b.flying) {
      b.vy = Math.min(b.vy + 1500 / 60, 720);
      b.y = Math.min(ARENA.floorY, b.y + b.vy / 60);
    } else {
      b.y += (ARENA.floorY - 40 - b.y) * 0.12;
    }
    if (b.stateTimer <= 0) {
      b.poise = 0;
      b.state = 'idle';
      b.stateTimer = 18;
    }
    return;
  }

  // IDLE / Reposition
  if (b.state === 'idle') {
    b.facing = p.x < b.x ? -1 : 1;
    const dx = p.x - b.x;
    const desiredDist = b.flying ? 175 : 145;
    if (Math.abs(dx) > desiredDist) {
      b.vx = Math.sign(dx) * def.speed * (b.phase === 2 ? 1.18 : 1.0);
    } else if (b.flying && Math.abs(dx) < 68) {
      b.vx = -Math.sign(dx || 1) * def.speed * 0.55;
    } else {
      b.vx *= 0.8;
    }
    if (b.flying) {
      const targetY = b.hoverY + Math.sin(b.animTick * 0.08) * 24;
      b.vy = (targetY - b.y) * 4;
    } else {
      b.vy = Math.min(b.vy + 1600 / 60, 760);
    }
    integrateBossPos(b);

    b.stateTimer--;
    if (b.stateTimer <= 0) {
      const nextMove = chooseNextMove(sim, b, def);
      const spec = getTelegraphSpec(nextMove, b.phase);
      b.moveId = nextMove;
      b.lastMoveId = nextMove;
      b.state = 'telegraph';
      b.stateTimer = spec.telegraph;
      b.moveStep = 0;
      b.parryable = spec.parryable;
      b.parriedThisMove = false;
      b.hitPlayerThisSwing = false;
      b.moveData = {
        spec,
        targetX: p.x,
        targetY: p.y,
        startX: b.x,
        startY: b.y,
      };

      // Pre-telegraph hazard warnings for ground pillars/spikes
      if (nextMove === 'judgement_pillars' || nextMove === 'sanctum_pillars' || nextMove === 'eclipse_judgment') {
        const count = b.phase === 2 ? 4 : 3;
        const xs = [clamp(p.x, 140, ARENA.width - 140)];
        for (let i = 1; i < count; i++) {
          xs.push(150 + Math.floor(((ARENA.width - 300) * i) / count) + sim.rng.int(-50, 50));
        }
        b.moveData.pillarXs = xs;
        for (const px of xs) {
          sim.spawnHazard('beam', px, ARENA.floorY, 54, ARENA.floorY - ARENA.ceilingY, spec.telegraph, 22, 24, def.theme.accent);
        }
      } else if (nextMove === 'thorn_eruption' || nextMove === 'spike_quake') {
        const count = b.phase === 2 ? 5 : 4;
        for (let i = 0; i < count; i++) {
          const sx = 170 + i * ((ARENA.width - 340) / Math.max(1, count - 1)) + sim.rng.int(-30, 30);
          sim.spawnHazard('spike', sx, ARENA.floorY, 46, 108, spec.telegraph, 24, 22, '#e03448');
        }
      } else if (nextMove === 'blink_thrust') {
        // Blink behind or near player at start of telegraph so player sees the golden flash!
        const side = p.x > ARENA.width * 0.5 ? -1 : 1;
        b.x = clamp(p.x + side * 195, ARENA.leftWall + b.w * 0.5, ARENA.rightWall - b.w * 0.5);
        b.y = ARENA.floorY - 8;
        b.facing = p.x < b.x ? -1 : 1;
        sim.pushEvent('teleport', { x: b.x, y: b.y - 50, color: def.theme.accent });
      }
      sim.pushEvent('boss_telegraph', {
        boss: b.id,
        move: nextMove,
        parryable: spec.parryable,
        x: b.x,
        y: b.y - b.h * 0.7,
      });
    }
    return;
  }

  // TELEGRAPH
  if (b.state === 'telegraph') {
    b.vx *= 0.8;
    if (!b.flying) {
      b.vy = Math.min(b.vy + 1600 / 60, 760);
    } else {
      b.vy *= 0.85;
    }
    if (b.moveId !== 'iron_charge') {
      b.facing = p.x < b.x ? -1 : 1;
    }
    if (b.moveId === 'ceiling_plunge') {
      b.y += (160 - b.y) * 0.14;
      b.x += (clamp(p.x, 140, ARENA.width - 140) - b.x) * 0.1;
    }
    integrateBossPos(b);
    b.stateTimer--;
    if (b.stateTimer <= 0) {
      b.state = 'active';
      b.stateTimer = b.moveData.spec.active;
      b.moveStep = 0;
      b.hitPlayerThisSwing = false;
      onBossMoveStart(sim, b, def);
    }
    return;
  }

  // ACTIVE MOVE EXECUTION
  if (b.state === 'active') {
    b.moveStep++;
    stepBossActiveMove(sim, b, def);
    integrateBossPos(b);
    b.stateTimer--;
    if (b.stateTimer <= 0 && b.state === 'active') {
      b.state = 'recover';
      b.stateTimer = b.moveData.spec.recover;
      b.parryable = false;
      b.vx *= 0.4;
    }
    return;
  }

  // RECOVER
  if (b.state === 'recover') {
    b.vx *= 0.82;
    if (b.flying) {
      b.vy = (b.hoverY - b.y) * 3.5;
    } else {
      b.vy = Math.min(b.vy + 1600 / 60, 760);
    }
    integrateBossPos(b);
    b.stateTimer--;
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.stateTimer = b.phase === 2 ? 16 : 26;
    }
  }
}

function onBossMoveStart(sim, b, def) {
  const p = sim.player;
  switch (b.moveId) {
    case 'bell_slam':
      b.vx = b.facing * 220;
      break;
    case 'furnace_leap':
      b.vy = -680;
      b.vx = clamp((p.x - b.x) * 1.9, -460, 460);
      break;
    case 'ceiling_plunge':
      b.vx = 0;
      b.vy = 940;
      break;
    case 'iron_charge':
      b.vx = b.facing * (b.phase === 2 ? 690 : 580);
      break;
    case 'swoop_dive':
      b.facing = p.x < b.x ? -1 : 1;
      b.vx = b.facing * 560;
      b.vy = 220;
      break;
    case 'blink_thrust':
      b.vx = b.facing * 680;
      break;
    case 'cross_nova': {
      b.x = clamp(ARENA.width * 0.5 + sim.rng.range(-180, 180), 220, ARENA.width - 220);
      b.y = 290;
      const count = b.phase === 2 ? 10 : 8;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (b.phase === 2 ? 0.2 : 0);
        sim.spawnProjectile('proj_holy_orb', b.x, b.y - 45, Math.cos(ang) * 310, Math.sin(ang) * 310, 18, 12, 'boss', false);
      }
      sim.pushEvent('teleport', { x: b.x, y: b.y - 45, color: def.theme.accent });
      break;
    }
    case 'radiant_nova': {
      const count = b.phase === 2 ? 12 : 8;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count;
        sim.spawnProjectile('proj_holy_orb', b.x, b.y - 52, Math.cos(ang) * 330, Math.sin(ang) * 330, 18, 12, 'boss', false);
      }
      sim.spawnShockwave(b.x, ARENA.floorY, -1, 410, 18, def.theme.accent);
      sim.spawnShockwave(b.x, ARENA.floorY, 1, 410, 18, def.theme.accent);
      break;
    }
    default:
      break;
  }
}

function stepBossActiveMove(sim, b, def) {
  const p = sim.player;
  const s = b.moveStep;

  switch (b.moveId) {
    case 'bell_slam': {
      b.vx *= 0.86;
      b.activeHitbox = {
        x: b.x + b.facing * 72,
        y: b.y - 54,
        w: 118,
        h: 96,
        damage: 24,
        parryable: true,
        knockback: b.facing * 320,
      };
      if (s === 4) {
        sim.cameraShake = Math.max(sim.cameraShake, 10);
        sim.spawnShockwave(b.x + b.facing * 60, ARENA.floorY, b.facing, 390, 16, '#f08a24');
        if (b.phase === 2) {
          sim.spawnShockwave(b.x + b.facing * 60, ARENA.floorY, -b.facing, 340, 16, '#f08a24');
        }
        sim.pushEvent('shockwave', { x: b.x + b.facing * 60, y: ARENA.floorY, color: '#f08a24' });
      }
      break;
    }
    case 'chain_sweep': {
      b.vx = b.facing * 170;
      b.activeHitbox = {
        x: b.x + b.facing * 84,
        y: b.y - 58,
        w: 146,
        h: 72,
        damage: 22,
        parryable: true,
        knockback: b.facing * 360,
      };
      break;
    }
    case 'ember_rain': {
      b.vx *= 0.85;
      if (s % (b.phase === 2 ? 7 : 10) === 1) {
        const rx = clamp(p.x + sim.rng.range(-240, 240), 110, ARENA.width - 110);
        sim.spawnProjectile('proj_fire_orb', rx, ARENA.ceilingY + 12, sim.rng.range(-40, 40), 310, 16, 13, 'boss', false);
      }
      break;
    }
    case 'furnace_leap': {
      b.vy = Math.min(b.vy + 1680 / 60, 860);
      if (b.y >= ARENA.floorY - 2 && s > 8 && !b.moveData.landed) {
        b.moveData.landed = true;
        b.vx = 0;
        sim.cameraShake = Math.max(sim.cameraShake, 14);
        sim.spawnShockwave(b.x, ARENA.floorY, -1, 440, 20, '#ff8e2b');
        sim.spawnShockwave(b.x, ARENA.floorY, 1, 440, 20, '#ff8e2b');
        for (let i = -2; i <= 2; i++) {
          sim.spawnProjectile('proj_fire_orb', b.x, ARENA.floorY - 30, i * 130, -340, 15, 11, 'boss', true);
        }
      }
      b.activeHitbox = {
        x: b.x,
        y: b.y - 52,
        w: 112,
        h: 98,
        damage: 26,
        parryable: false,
        knockback: b.facing * 350,
      };
      break;
    }
    case 'triple_dash_slash': {
      if (s === 1 || s === 19 || s === 37) {
        b.facing = p.x < b.x ? -1 : 1;
        b.vx = b.facing * (b.phase === 2 ? 640 : 540);
        b.hitPlayerThisSwing = false;
        sim.pushEvent('boss_slash', { x: b.x + b.facing * 44, y: b.y - 54, facing: b.facing, color: '#e03448' });
      } else {
        b.vx *= 0.9;
      }
      b.activeHitbox = {
        x: b.x + b.facing * 56,
        y: b.y - 54,
        w: 116,
        h: 78,
        damage: 19,
        parryable: true,
        knockback: b.facing * 260,
      };
      break;
    }
    case 'blood_wheel': {
      b.vx *= 0.85;
      if (s === 4 || (b.phase === 2 && s === 13)) {
        const dir = p.x < b.x ? -1 : 1;
        b.facing = dir;
        sim.spawnProjectile('proj_blood_crescent', b.x + dir * 40, b.y - 56, dir * 430, 0, 18, 15, 'boss', false);
        sim.spawnProjectile('proj_blood_crescent', b.x + dir * 40, b.y - 56, dir * 370, -140, 16, 13, 'boss', false);
      }
      break;
    }
    case 'ceiling_plunge': {
      if (b.y >= ARENA.floorY - 2 && !b.moveData.landed) {
        b.moveData.landed = true;
        b.vy = 0;
        sim.cameraShake = Math.max(sim.cameraShake, 12);
        sim.spawnShockwave(b.x, ARENA.floorY, -1, 450, 18, '#e03448');
        sim.spawnShockwave(b.x, ARENA.floorY, 1, 450, 18, '#e03448');
      }
      b.activeHitbox = {
        x: b.x,
        y: b.y - 54,
        w: 94,
        h: 100,
        damage: 24,
        parryable: false,
        knockback: b.facing * 300,
      };
      break;
    }
    case 'mirage_flurry': {
      if (s === 1 || s === 22) {
        b.facing = p.x < b.x ? -1 : 1;
        b.vx = b.facing * 620;
        b.hitPlayerThisSwing = false;
        sim.spawnProjectile('proj_blood_crescent', b.x, b.y - 54, -b.facing * 390, 0, 16, 13, 'boss', false);
      } else {
        b.vx *= 0.91;
      }
      b.activeHitbox = {
        x: b.x + b.facing * 60,
        y: b.y - 52,
        w: 122,
        h: 80,
        damage: 21,
        parryable: true,
        knockback: b.facing * 290,
      };
      break;
    }
    case 'judgement_pillars':
    case 'sanctum_pillars':
    case 'thorn_eruption':
    case 'spike_quake': {
      b.vx *= 0.85;
      if (s === 3) {
        sim.cameraShake = Math.max(sim.cameraShake, 9);
      }
      break;
    }
    case 'skull_barrage': {
      b.vx *= 0.85;
      if (s % (b.phase === 2 ? 7 : 10) === 1) {
        const dx = p.x - b.x;
        const dy = p.y - 30 - (b.y - 56);
        const len = Math.hypot(dx, dy) || 1;
        const spd = b.phase === 2 ? 360 : 300;
        sim.spawnProjectile('proj_skull', b.x, b.y - 56, (dx / len) * spd, (dy / len) * spd, 17, 13, 'boss', false, true);
      }
      break;
    }
    case 'iron_charge': {
      b.activeHitbox = {
        x: b.x + b.facing * 24,
        y: b.y - 60,
        w: 118,
        h: 112,
        damage: 28,
        parryable: true,
        knockback: b.facing * 420,
      };
      // Wall slam self-stagger if player dodges!
      if ((b.facing < 0 && b.x <= ARENA.leftWall + b.w * 0.52) || (b.facing > 0 && b.x >= ARENA.rightWall - b.w * 0.52)) {
        b.vx = -b.facing * 120;
        b.state = 'recover';
        b.stateTimer = 58;
        b.poise = Math.min(b.maxPoise, b.poise + 22);
        sim.cameraShake = Math.max(sim.cameraShake, 15);
        sim.pushEvent('wall_crash', { x: b.x, y: b.y - 60 });
      }
      break;
    }
    case 'gauntlet_crush': {
      b.vx = b.facing * 180;
      b.activeHitbox = {
        x: b.x + b.facing * 72,
        y: b.y - 54,
        w: 126,
        h: 98,
        damage: 26,
        parryable: true,
        knockback: b.facing * 380,
      };
      if (s === 4) {
        sim.cameraShake = Math.max(sim.cameraShake, 11);
        sim.spawnShockwave(b.x + b.facing * 64, ARENA.floorY, b.facing, 380, 17, '#d87038');
      }
      break;
    }
    case 'molten_barrage': {
      if (s === 1 || s === 22) {
        b.vy = -590;
        b.vx = clamp((p.x - b.x) * 2.1, -440, 440);
      }
      b.vy = Math.min(b.vy + 1680 / 60, 840);
      if (b.y >= ARENA.floorY - 2 && (s === 18 || s === 42)) {
        sim.cameraShake = Math.max(sim.cameraShake, 12);
        for (let i = -2; i <= 2; i++) {
          sim.spawnProjectile('proj_fire_orb', b.x, ARENA.floorY - 28, i * 145, -360, 16, 11, 'boss', true);
        }
      }
      b.activeHitbox = {
        x: b.x,
        y: b.y - 58,
        w: 108,
        h: 108,
        damage: 24,
        parryable: false,
        knockback: b.facing * 320,
      };
      break;
    }
    case 'feather_fan': {
      b.vx *= 0.86;
      if (s === 3 || (b.phase === 2 && s === 15)) {
        const baseAng = Math.atan2(p.y - 30 - (b.y - 56), p.x - b.x);
        const fan = b.phase === 2 ? [-0.46, -0.23, 0, 0.23, 0.46] : [-0.36, -0.18, 0, 0.18, 0.36];
        for (const da of fan) {
          const a = baseAng + da;
          sim.spawnProjectile('proj_feather', b.x, b.y - 56, Math.cos(a) * 390, Math.sin(a) * 390, 15, 11, 'boss', false);
        }
      }
      break;
    }
    case 'spear_rain': {
      b.vx *= 0.85;
      if (s % (b.phase === 2 ? 6 : 8) === 1) {
        const sx = clamp(p.x + sim.rng.range(-220, 220), 110, ARENA.width - 110);
        sim.spawnProjectile('proj_spear', sx, ARENA.ceilingY + 14, 0, 480, 18, 12, 'boss', false);
      }
      break;
    }
    case 'swoop_dive': {
      if (s > 16) b.vy = -220;
      b.activeHitbox = {
        x: b.x + b.facing * 34,
        y: b.y - 50,
        w: 118,
        h: 88,
        damage: 22,
        parryable: true,
        knockback: b.facing * 320,
      };
      break;
    }
    case 'eclipse_judgment': {
      b.vx *= 0.88;
      if (s === 10 || s === 28) {
        const angBase = s * 0.2;
        for (let i = 0; i < 6; i++) {
          const a = angBase + (Math.PI * 2 * i) / 6;
          sim.spawnProjectile('proj_feather', b.x, b.y - 56, Math.cos(a) * 340, Math.sin(a) * 340, 16, 11, 'boss', false);
        }
      }
      break;
    }
    case 'celestial_cleave': {
      if (s === 1 || s === 18) {
        b.facing = p.x < b.x ? -1 : 1;
        b.vx = b.facing * 390;
        b.hitPlayerThisSwing = false;
        sim.pushEvent('boss_slash', { x: b.x + b.facing * 72, y: b.y - 58, facing: b.facing, color: '#ffd86b' });
      } else {
        b.vx *= 0.88;
      }
      b.activeHitbox = {
        x: b.x + b.facing * 76,
        y: b.y - 58,
        w: 148,
        h: 102,
        damage: 25,
        parryable: true,
        knockback: b.facing * 340,
      };
      break;
    }
    case 'blink_thrust': {
      b.vx *= 0.92;
      b.activeHitbox = {
        x: b.x + b.facing * 68,
        y: b.y - 52,
        w: 142,
        h: 64,
        damage: 24,
        parryable: true,
        knockback: b.facing * 350,
      };
      break;
    }
    case 'ascended_fracture': {
      if (s === 1) {
        const side = p.x > ARENA.width * 0.5 ? -1 : 1;
        b.x = clamp(p.x + side * 175, ARENA.leftWall + 64, ARENA.rightWall - 64);
        b.y = ARENA.floorY - 6;
        b.facing = p.x < b.x ? -1 : 1;
        b.vx = b.facing * 520;
        sim.pushEvent('teleport', { x: b.x, y: b.y - 56, color: '#ffd86b' });
      } else if (s === 26) {
        b.vx = 0;
        for (let i = 0; i < 10; i++) {
          const a = (Math.PI * 2 * i) / 10;
          sim.spawnProjectile('proj_holy_orb', b.x, b.y - 58, Math.cos(a) * 340, Math.sin(a) * 340, 18, 12, 'boss', false);
        }
        sim.spawnShockwave(b.x, ARENA.floorY, -1, 440, 18, '#ffd86b');
        sim.spawnShockwave(b.x, ARENA.floorY, 1, 440, 18, '#ffd86b');
      } else {
        b.vx *= 0.9;
      }
      if (s <= 20) {
        b.activeHitbox = {
          x: b.x + b.facing * 72,
          y: b.y - 54,
          w: 144,
          h: 92,
          damage: 26,
          parryable: true,
          knockback: b.facing * 360,
        };
      }
      break;
    }
    default:
      break;
  }
}

function integrateBossPos(b) {
  b.x += b.vx / 60;
  b.y += b.vy / 60;
  const halfW = b.w * 0.5;
  b.x = clamp(b.x, ARENA.leftWall + halfW, ARENA.rightWall - halfW);
  if (b.y > ARENA.floorY) {
    b.y = ARENA.floorY;
    b.vy = 0;
  }
  if (b.y < ARENA.ceilingY + b.h) {
    b.y = ARENA.ceilingY + b.h;
    b.vy = Math.max(0, b.vy);
  }
}
