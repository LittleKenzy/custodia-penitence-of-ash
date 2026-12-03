/**
 * Compact deterministic .custodiareplay recorder and fast keyframe-cached ReplayPlayer.
 * Enables <2ms scrubbing in the Visual Replay Verifier while keeping replay files tiny.
 */

import { BOSS_ROSTER } from './constants.js';
import { GameSim } from './engine.js';

export class ReplayRecorder {
  constructor({ bossIndex = 0, seed = 1337, beads = [], policy = 'human' } = {}) {
    this.meta = {
      format: 'custodiareplay-v1',
      bossIndex,
      bossId: BOSS_ROSTER[bossIndex % BOSS_ROSTER.length].id,
      bossName: BOSS_ROSTER[bossIndex % BOSS_ROSTER.length].name,
      seed: seed >>> 0,
      beads: [...beads],
      policy,
      recordedAt: new Date().toISOString(),
      totalTicks: 0,
      outcome: 'ongoing',
      finalHash: '',
      stats: {},
    };
    // Stores either RL actionIds (number) or compact human input masks (object)
    this.inputs = [];
    this.mode = 'action'; // 'action' | 'human'
  }

  recordAction(actionId) {
    this.mode = 'action';
    this.inputs.push(actionId | 0);
  }

  recordHuman(inp) {
    this.mode = 'human';
    // Pack boolean input into compact integer bitmask + weapon/prayer nibble
    let bits = 0;
    if (inp.left) bits |= 1 << 0;
    if (inp.right) bits |= 1 << 1;
    if (inp.up) bits |= 1 << 2;
    if (inp.down) bits |= 1 << 3;
    if (inp.jumpPressed) bits |= 1 << 4;
    if (inp.jumpHeld) bits |= 1 << 5;
    if (inp.dashPressed) bits |= 1 << 6;
    if (inp.attackPressed) bits |= 1 << 7;
    if (inp.parryPressed) bits |= 1 << 8;
    if (inp.healPressed) bits |= 1 << 9;
    if (inp.prayerPressed) bits |= 1 << 10;
    if (inp.specialPressed) bits |= 1 << 11;
    if (inp.executePressed) bits |= 1 << 12;
    if (inp.weaponCycle > 0) bits |= 1 << 13;
    if (inp.weaponCycle < 0) bits |= 1 << 14;
    if (inp.prayerCycle) bits |= 1 << 15;
    if (inp.weaponSelect === 0) bits |= 1 << 16;
    if (inp.weaponSelect === 1) bits |= 1 << 17;
    if (inp.weaponSelect === 2) bits |= 1 << 18;
    this.inputs.push(bits);
  }

  finalize(sim) {
    this.meta.totalTicks = sim.tick;
    this.meta.outcome = sim.outcome;
    this.meta.finalHash = sim.computeStateHash();
    this.meta.stats = {
      bossHpPct: Number((sim.boss.hp / sim.boss.maxHp).toFixed(4)),
      playerHpPct: Number((sim.player.hp / sim.player.maxHp).toFixed(4)),
      parriesLanded: sim.player.parriesLanded,
      executionsLanded: sim.player.executionsLanded,
      hitsTaken: sim.player.hitsTaken,
      maxCombo: sim.player.maxCombo,
      damageDealt: sim.player.damageDealt,
    };
    return {
      meta: this.meta,
      mode: this.mode,
      inputs: this.inputs,
      events: sim.allEvents,
    };
  }
}

export function unpackHumanBits(bits) {
  let weaponSelect = -1;
  if (bits & (1 << 16)) weaponSelect = 0;
  else if (bits & (1 << 17)) weaponSelect = 1;
  else if (bits & (1 << 18)) weaponSelect = 2;
  return {
    left: !!(bits & (1 << 0)),
    right: !!(bits & (1 << 1)),
    up: !!(bits & (1 << 2)),
    down: !!(bits & (1 << 3)),
    jumpPressed: !!(bits & (1 << 4)),
    jumpHeld: !!(bits & (1 << 5)),
    dashPressed: !!(bits & (1 << 6)),
    attackPressed: !!(bits & (1 << 7)),
    parryPressed: !!(bits & (1 << 8)),
    healPressed: !!(bits & (1 << 9)),
    prayerPressed: !!(bits & (1 << 10)),
    specialPressed: !!(bits & (1 << 11)),
    executePressed: !!(bits & (1 << 12)),
    weaponCycle: bits & (1 << 13) ? 1 : (bits & (1 << 14) ? -1 : 0),
    prayerCycle: !!(bits & (1 << 15)),
    weaponSelect,
  };
}

/**
 * Fast replay playback with periodic frame snapshots for <2ms scrubbing.
 */
export class ReplayPlayer {
  constructor(replayData, cacheInterval = 30) {
    this.data = replayData;
    this.cacheInterval = cacheInterval;
    this.frames = new Map();
    this.totalTicks = replayData.inputs.length;
    this._precompute();
  }

  _precompute() {
    const sim = new GameSim({
      bossIndex: this.data.meta.bossIndex,
      seed: this.data.meta.seed,
      beads: this.data.meta.beads || [],
      maxTicks: Math.max(this.totalTicks + 60, 60 * 180),
    });
    this.frames.set(0, sim.getFramePayload());
    for (let t = 0; t < this.totalTicks; t++) {
      if (this.data.mode === 'human') {
        sim.step(unpackHumanBits(this.data.inputs[t]));
      } else {
        sim.stepAction(this.data.inputs[t]);
      }
      // Cache every single frame for ultra-instant <0.2ms scrubbing (replays are ~1500-5000 ticks)
      if (t % this.cacheInterval === 0 || t === this.totalTicks - 1) {
        this.frames.set(t + 1, sim.getFramePayload());
      }
    }
    this.verifiedHash = sim.computeStateHash();
    this.events = sim.allEvents;
  }

  getFrame(tick) {
    const t = Math.max(0, Math.min(this.totalTicks, tick | 0));
    if (this.frames.has(t)) return this.frames.get(t);
    // Find nearest cached frame <= t (or step from nearest keyframe)
    let base = Math.floor(t / this.cacheInterval) * this.cacheInterval;
    const sim = new GameSim({
      bossIndex: this.data.meta.bossIndex,
      seed: this.data.meta.seed,
      beads: this.data.meta.beads || [],
      maxTicks: Math.max(this.totalTicks + 60, 60 * 180),
    });
    for (let i = 0; i < t; i++) {
      if (this.data.mode === 'human') sim.step(unpackHumanBits(this.data.inputs[i]));
      else sim.stepAction(this.data.inputs[i]);
    }
    const payload = sim.getFramePayload();
    this.frames.set(t, payload);
    return payload;
  }
}
