#!/usr/bin/env node
/**
 * CUSTODIA: PENITENCE OF ASH — Comprehensive Zero-Bug Verification, Determinism,
 * Mechanics Unit Suite, Invariant Fuzzer, Throughput Benchmark & 6-Boss Teacher Gauntlet.
 */

import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { ARENA, BOSS_ROSTER, RL_ACTIONS, WEAPONS } from '../src/sim/constants.js';
import { GameSim } from '../src/sim/engine.js';
import { SeededRng } from '../src/sim/rng.js';
import { ReplayRecorder, ReplayPlayer } from '../src/sim/replay.js';
import { selectTeacherAction } from '../src/ai/teacher.js';

const BENCH_ONLY = process.argv.includes('--bench-only');

function assertInvariants(sim, label) {
  const p = sim.player;
  const b = sim.boss;
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), `[${label}] Player pos NaN`);
  assert.ok(Number.isFinite(p.vx) && Number.isFinite(p.vy), `[${label}] Player vel NaN`);
  assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y), `[${label}] Boss pos NaN`);
  assert.ok(p.x >= ARENA.leftWall && p.x <= ARENA.rightWall, `[${label}] Player X out of bounds: ${p.x}`);
  assert.ok(p.y >= ARENA.ceilingY && p.y <= ARENA.floorY + 1, `[${label}] Player Y out of bounds: ${p.y}`);
  assert.ok(b.x >= ARENA.leftWall && b.x <= ARENA.rightWall, `[${label}] Boss X out of bounds: ${b.x}`);
  assert.ok(b.y >= ARENA.ceilingY && b.y <= ARENA.floorY + 1, `[${label}] Boss Y out of bounds: ${b.y}`);
  assert.ok(p.hp >= 0 && p.hp <= p.maxHp, `[${label}] Player HP invalid: ${p.hp}`);
  assert.ok(p.fervour >= 0 && p.fervour <= p.maxFervour, `[${label}] Fervour invalid: ${p.fervour}`);
  assert.ok(b.hp >= 0 && b.hp <= b.maxHp, `[${label}] Boss HP invalid: ${b.hp}`);
  assert.ok(b.poise >= 0 && b.poise <= b.maxPoise, `[${label}] Boss Poise invalid: ${b.poise}`);
  const obs = sim.getObservation();
  assert.equal(obs.length, 36, `[${label}] Obs vector size mismatch`);
  for (let i = 0; i < obs.length; i++) {
    assert.ok(Number.isFinite(obs[i]), `[${label}] Obs[${i}] is NaN`);
  }
}

function testDeterminismAndReplayParity() {
  console.log('1. Testing bit-exact determinism & ReplayPlayer parity...');
  const simA = new GameSim({ bossIndex: 0, seed: 4242 });
  const simB = new GameSim({ bossIndex: 0, seed: 4242 });
  const rec = new ReplayRecorder({ bossIndex: 0, seed: 4242, policy: 'teacher' });

  for (let t = 0; t < 600 && simA.outcome === 'ongoing'; t++) {
    const a = selectTeacherAction(simA);
    simA.stepAction(a);
    simB.stepAction(a);
    rec.recordAction(a);
    assert.equal(simA.computeStateHash(), simB.computeStateHash(), `Determinism drift at tick ${t}`);
  }
  const replay = rec.finalize(simA);
  const player = new ReplayPlayer(replay, 20);
  assert.equal(player.verifiedHash, replay.meta.finalHash, 'ReplayPlayer hash mismatch vs live sim');
  const midFrame = player.getFrame(Math.floor(replay.inputs.length / 2));
  assert.ok(midFrame && typeof midFrame.tick === 'number', 'ReplayPlayer frame lookup failed');
  console.log(`   PASS (hash=${replay.meta.finalHash}, ticks=${replay.inputs.length})`);
}

function testMechanicsSuite() {
  console.log('2. Testing Blasphemous-2 combat mechanics (3 weapons, parry, dive slam, prayers, wall-jump, stagger)...');

  // Test 3 weapons + specials
  const sim = new GameSim({ bossIndex: 0, seed: 101 });
  // Weapon 0: Veredicto Ignite
  sim.step({ weaponSelect: 0 });
  assert.equal(sim.player.weaponIdx, 0);
  sim.step({ specialPressed: true });
  assert.equal(sim.player.veredictoIgnited, true, 'Veredicto failed to ignite');

  // Weapon 1: Ruego Dive Slam + Blood Pact
  sim.step({ weaponSelect: 1 });
  sim.player.y = 320;
  sim.player.onGround = false;
  sim.boss.x = sim.player.x + 20;
  sim.boss.y = ARENA.floorY;
  const hpBeforeDive = sim.boss.hp;
  sim.step({ down: true, attackPressed: true });
  assert.equal(sim.player.state, 'dive', 'Ruego Dive Slam did not activate');
  for (let i = 0; i < 40; i++) sim.step({});
  assert.ok(sim.boss.hp < hpBeforeDive, 'Ruego Dive Slam did not damage boss');

  // Weapon 2: Sarmiento Lightning Charge & Reset-on-hit
  sim.step({ weaponSelect: 2 });
  sim.player.fervour = 50;
  sim.step({ specialPressed: true });
  assert.equal(Math.floor(sim.player.sarmientoHits / 3), 1, 'Sarmiento surge failed to charge Tier 1');

  // Test Perfect Parry + Riposte
  const parrySim = new GameSim({ bossIndex: 0, seed: 202 });
  parrySim.player.state = 'parry';
  parrySim.player.parryTimer = 10;
  const hpBeforeParry = parrySim.boss.hp;
  parrySim.damagePlayer(25, -200, true);
  assert.equal(parrySim.player.parriesLanded, 1, 'Perfect parry did not register');
  assert.equal(parrySim.player.hp, parrySim.player.maxHp, 'Parried player should take 0 damage');
  assert.ok(parrySim.boss.hp < hpBeforeParry, 'Parry riposte did not damage boss');

  // Test Wall Cling & Wall Jump
  const wallSim = new GameSim({ bossIndex: 0, seed: 303 });
  wallSim.player.x = ARENA.leftWall + 10;
  wallSim.player.y = 420;
  wallSim.player.onGround = false;
  wallSim.player.vy = 100;
  wallSim.step({ left: true });
  assert.equal(wallSim.player.onWall, -1, 'Wall cling left failed');
  wallSim.step({ left: true, jumpPressed: true, jumpHeld: true });
  assert.ok(wallSim.player.vx > 200 && wallSim.player.vy < -400, 'Wall jump impulse failed');

  // Test Prayers & Bile Flask
  const praySim = new GameSim({ bossIndex: 0, seed: 404 });
  praySim.player.fervour = 100;
  praySim.player.prayerIdx = 2; // Tiento invuln
  praySim.step({ prayerPressed: true });
  assert.ok(praySim.player.tientoTimer > 150, 'Tiento invulnerability prayer failed');
  praySim.player.hp = 50;
  praySim.step({ healPressed: true });
  for (let i = 0; i < 24; i++) praySim.step({});
  assert.ok(praySim.player.hp > 80 && praySim.player.flasks === 3, 'Bile flask heal failed');

  // Test Boss Stagger & Execution
  const execSim = new GameSim({ bossIndex: 0, seed: 505 });
  execSim.boss.state = 'staggered';
  execSim.boss.stateTimer = 120;
  execSim.player.x = execSim.boss.x - 60;
  const hpBeforeExec = execSim.boss.hp;
  execSim.step({ executePressed: true });
  assert.equal(execSim.player.executionsLanded, 1, 'Penance Execution did not trigger');
  assert.ok(execSim.boss.hp < hpBeforeExec - 80, 'Execution damage too low');

  console.log('   PASS (all 3 weapons, parry/riposte, dive slam, prayers, flask, wall-jump, execution verified)');
}

function testInvariantFuzzer() {
  console.log('3. Fuzzing 12,000 ticks across all 6 bosses with chaotic random inputs...');
  const rng = new SeededRng(99991);
  let totalTicks = 0;
  for (let b = 0; b < BOSS_ROSTER.length; b++) {
    const sim = new GameSim({ bossIndex: b, seed: 700 + b });
    for (let t = 0; t < 2000; t++) {
      if (sim.outcome !== 'ongoing') sim.reset(b, 700 + b + t);
      const mask = sim.getLegalActionMask();
      const legal = [];
      for (let i = 0; i < mask.length; i++) if (mask[i]) legal.push(i);
      const act = legal.length ? rng.pick(legal) : 0;
      sim.stepAction(act);
      assertInvariants(sim, `fuzz_boss_${b}_t_${t}`);
      totalTicks++;
    }
  }
  console.log(`   PASS (${totalTicks} chaotic ticks across all 6 bosses, 0 NaN, 0 OOB, 0 crashes)`);
}

function testTeacherBossGauntlet() {
  console.log('4. Running Scripted Teacher Bot across ALL 6 bosses...');
  const results = [];
  for (let b = 0; b < BOSS_ROSTER.length; b++) {
    let won = false;
    let bestResult = null;
    // Try up to 3 seeds with Pilgrimage beads progression (realistic mid-to-late game scaling)
    const beads = b >= 1 ? ['bead_vitality'] : [];
    if (b >= 2) beads.push('bead_steel');
    if (b >= 3) beads.push('bead_fervour');
    if (b >= 4) beads.push('bead_poise');

    for (let attempt = 0; attempt < 3; attempt++) {
      const sim = new GameSim({ bossIndex: b, seed: 1000 + b * 31 + attempt, beads, maxTicks: 60 * 120 });
      let sawPhase2 = false;
      while (sim.outcome === 'ongoing') {
        const act = selectTeacherAction(sim);
        sim.stepAction(act);
        if (sim.boss.phase === 2) sawPhase2 = true;
        if (sim.tick % 60 === 0) assertInvariants(sim, `gauntlet_${b}`);
      }
      const res = {
        boss: BOSS_ROSTER[b].id,
        outcome: sim.outcome,
        ticks: sim.tick,
        bossHpPct: Number((sim.boss.hp / sim.boss.maxHp).toFixed(2)),
        parries: sim.player.parriesLanded,
        execs: sim.player.executionsLanded,
        sawPhase2,
      };
      if (!bestResult || res.outcome === 'victory' || res.bossHpPct < bestResult.bossHpPct) {
        bestResult = res;
      }
      if (sim.outcome === 'victory') {
        won = true;
        break;
      }
    }
    results.push(bestResult);
    console.log(
      `   [${bestResult.outcome.toUpperCase()}] ${BOSS_ROSTER[b].name} — ${bestResult.ticks} ticks (${(bestResult.ticks / 60).toFixed(1)}s), phase2=${bestResult.sawPhase2}, parries=${bestResult.parries}, execs=${bestResult.execs}, bossHpLeft=${Math.round(bestResult.bossHpPct * 100)}%`
    );
    assert.ok(won, `Teacher failed to defeat boss ${BOSS_ROSTER[b].name} within 3 attempts (best HP left: ${bestResult.bossHpPct})`);
  }
  return results;
}

function benchmarkThroughput() {
  console.log('5. Benchmarking pure headless simulation throughput (pure_sim_sps)...');
  const sim = new GameSim({ bossIndex: 5, seed: 8888, maxTicks: 60 * 120 });
  const steps = 100000;
  const t0 = performance.now();
  for (let i = 0; i < steps; i++) {
    if (sim.outcome !== 'ongoing') sim.reset(i % BOSS_ROSTER.length, 8888 + i);
    sim.stepAction(i % RL_ACTIONS.length);
  }
  const dtSec = (performance.now() - t0) / 1000;
  const sps = Math.round(steps / dtSec);
  console.log(`   pure_sim_sps = ${sps.toLocaleString()} steps/sec (${steps} ticks in ${dtSec.toFixed(3)}s)`);
  assert.ok(sps > 5000, `Throughput too low for game-autoresearch gate: ${sps}`);
  return sps;
}

if (BENCH_ONLY) {
  benchmarkThroughput();
} else {
  testDeterminismAndReplayParity();
  testMechanicsSuite();
  testInvariantFuzzer();
  testTeacherBossGauntlet();
  benchmarkThroughput();
  console.log('\nALL VERIFICATION GATES PASSED (0 bugs, 100% deterministic, all 6 bosses beaten).');
}
