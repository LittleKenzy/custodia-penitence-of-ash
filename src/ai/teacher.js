/**
 * Deterministic Scripted Teacher Policy for CUSTODIA: PENITENCE OF ASH.
 * Zero hidden RNG — purely reactive to visible simulation state, obeying legal action masks.
 * Used both for RL Behavioral Cloning (BC) data generation and automated 6-boss playtest QA.
 */

import { ARENA, PRAYERS, WEAPONS } from '../sim/constants.js';

export function selectTeacherAction(sim) {
  const p = sim.player;
  const b = sim.boss;
  const mask = sim.getLegalActionMask();

  const dx = b.x - p.x;
  const absDx = Math.abs(dx);
  const dirToBoss = dx >= 0 ? 1 : -1;
  const awayDir = -dirToBoss;

  // 1. Execution priority whenever boss is staggered!
  if (mask[17] === 1) return 17;
  if (b.state === 'staggered') {
    if (absDx > 110) return dirToBoss > 0 ? 2 : 1;
    return dirToBoss > 0 ? 10 : 9;
  }

  // 2. Dodge lethal telegraphing beam/spike hazards directly underneath player
  for (const hz of sim.hazards) {
    if (Math.abs(hz.x - p.x) < hz.w * 0.72 && hz.warnTicks <= 16) {
      const escapeRight = p.x < ARENA.width * 0.5 ? (hz.x <= p.x) : (hz.x < p.x);
      if (escapeRight && mask[7]) return 7;
      if (!escapeRight && mask[6]) return 6;
      return escapeRight ? 2 : 1;
    }
  }

  // 3. Jump over approaching ground shockwaves
  for (const sw of sim.shockwaves) {
    const dist = (p.x - sw.x) * sw.dir;
    if (dist > -20 && dist < 135 && p.onGround) {
      if (mask[3]) return sw.dir > 0 ? (mask[4] ? 4 : 3) : (mask[5] ? 5 : 3);
    }
  }

  // 4. Dash or jump away from incoming projectiles
  for (const pr of sim.projectiles) {
    const dist = Math.hypot(pr.x - p.x, pr.y - (p.y - 32));
    if (dist < 108) {
      // Check if heading toward player
      const closing = (p.x - pr.x) * pr.vx + (p.y - 32 - pr.y) * pr.vy > 0;
      if (closing) {
        if (mask[6] && p.x > ARENA.leftWall + 140) return 6;
        if (mask[7] && p.x < ARENA.rightWall - 140) return 7;
        if (mask[3]) return 3;
      }
    }
  }

  // 5. Perfect Parry against close parryable boss attacks!
  if (b.parryable && (b.state === 'telegraph' || b.state === 'active') && absDx < 205) {
    if ((b.state === 'telegraph' && b.stateTimer <= 8) || b.state === 'active') {
      if (mask[12]) return 12;
      // Fallback: shadow dash away if parry on cooldown
      if (awayDir < 0 && mask[6]) return 6;
      if (awayDir > 0 && mask[7]) return 7;
    }
  }

  // 6. Dodge unparryable close boss active moves (plunge / leap / slam)
  if (!b.parryable && b.state === 'active' && absDx < 150) {
    if (awayDir < 0 && mask[6]) return 6;
    if (awayDir > 0 && mask[7]) return 7;
    return awayDir < 0 ? 1 : 2;
  }

  // 7. Safe Bile Flask healing when HP < 58% and boss is not mid-strike nearby
  if (mask[13] && p.hp < p.maxHp * 0.58 && (b.state === 'recover' || absDx > 260)) {
    return 13;
  }

  // 8. Activate Ruego Blood Pact when gauge is full!
  if (mask[15] && p.weaponIdx === 1 && p.ruegoBloodGauge >= 80) {
    return 15;
  }

  // 9. Cast Prayer (Debla / Taranto) when boss is idle/recovering and Fervour ready
  const prayer = PRAYERS[p.prayerIdx];
  if (mask[14] && p.fervour >= prayer.cost + 10 && (b.state === 'recover' || b.state === 'idle') && absDx < 360) {
    return 14;
  }

  // 10. Prefer Ruego Al Alba (widest parry + balanced DPS + heal on blood pact) or Sarmiento when punishing flying bosses
  if (p.weaponIdx !== 1 && b.parryable && mask[16]) {
    return 16;
  }

  // 11. Engage flying / elevated bosses with jump-attacks!
  const weap = WEAPONS[p.weaponIdx];
  const bossHeightAbove = p.y - b.y;
  if (bossHeightAbove > 55 && absDx < 165) {
    if (p.onGround && mask[3]) return dirToBoss > 0 ? 5 : 4;
    if (!p.onGround) {
      if (Math.abs(p.y - b.y) < 125 && absDx < weap.reachX * 1.15) {
        return dirToBoss > 0 ? 10 : 9;
      }
      if (mask[3] && p.vy > 0) return dirToBoss > 0 ? 5 : 4;
      return dirToBoss > 0 ? 2 : 1;
    }
  }

  // 12. Close distance & attack within weapon reach
  const idealReach = weap.reachX * 0.85;
  if (absDx > idealReach) {
    if (absDx > 300 && b.state === 'recover') {
      if (dirToBoss > 0 && mask[7]) return 7;
      if (dirToBoss < 0 && mask[6]) return 6;
    }
    return dirToBoss > 0 ? 2 : 1;
  }

  // Maintain slight spacing against boss body contact while swinging
  if (absDx < 52) {
    if (awayDir < 0 && mask[6]) return 6;
    if (awayDir > 0 && mask[7]) return 7;
    return awayDir < 0 ? 1 : 2;
  }

  // Strike!
  return dirToBoss > 0 ? 10 : 9;
}
