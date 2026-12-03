#!/usr/bin/env node
/**
 * Records deterministic Teacher Bot replays for all 6 bosses into replays/*.custodiareplay
 * so the Visual Replay Verifier and audit_replays.py have verified real episodes immediately.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOSS_ROSTER } from '../src/sim/constants.js';
import { GameSim } from '../src/sim/engine.js';
import { ReplayRecorder } from '../src/sim/replay.js';
import { selectTeacherAction } from '../src/ai/teacher.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPLAY_DIR = path.resolve(__dirname, '../replays');
fs.mkdirSync(REPLAY_DIR, { recursive: true });

for (let b = 0; b < BOSS_ROSTER.length; b++) {
  const beads = [];
  if (b >= 1) beads.push('bead_vitality');
  if (b >= 2) beads.push('bead_steel');
  if (b >= 3) beads.push('bead_fervour');
  if (b >= 4) beads.push('bead_poise');

  let bestReplay = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const seed = 1000 + b * 31 + attempt;
    const sim = new GameSim({ bossIndex: b, seed, beads, maxTicks: 60 * 120 });
    const rec = new ReplayRecorder({ bossIndex: b, seed, beads, policy: 'teacher_v1' });
    while (sim.outcome === 'ongoing') {
      const a = selectTeacherAction(sim);
      sim.stepAction(a);
      rec.recordAction(a);
    }
    const replay = rec.finalize(sim);
    bestReplay = replay;
    if (sim.outcome === 'victory') break;
  }

  const fname = `boss_${b + 1}_${BOSS_ROSTER[b].id}_teacher.custodiareplay`;
  const outPath = path.join(REPLAY_DIR, fname);
  fs.writeFileSync(outPath, JSON.stringify(bestReplay));
  console.log(
    `Saved ${fname} (${bestReplay.meta.outcome}, ${bestReplay.meta.totalTicks} ticks, parries=${bestReplay.meta.stats.parriesLanded}, hash=${bestReplay.meta.finalHash})`
  );
}
