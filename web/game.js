/**
 * CUSTODIA: PENITENCE OF ASH — Interactive 60Hz Fixed-Timestep Playable Game Loop.
 * Supports Keyboard + Mouse + Gamepad, Pilgrimage 6-Boss Campaign with Rosary Beads,
 * Boss Rush Selector, Live AI Teacher Autopilot toggle, and deterministic Replay Upload.
 */

import { BOSS_ROSTER, ROSARY_BEADS, TICK_RATE } from '/src/sim/constants.js';
import { GameSim, actionIdToInput } from '/src/sim/engine.js';
import { ReplayRecorder } from '/src/sim/replay.js';
import { selectTeacherAction } from '/src/ai/teacher.js';
import { AssetStore } from '/assets.js';
import { GothicAudio } from '/audio.js';
import { GothicRenderer } from '/renderer.js';

const canvas = document.getElementById('gameCanvas');
const menuOverlay = document.getElementById('menuOverlay');
const resultOverlay = document.getElementById('resultOverlay');
const bossGrid = document.getElementById('bossGrid');
const beadSection = document.getElementById('beadSection');
const beadGrid = document.getElementById('beadGrid');
const arenaLabel = document.getElementById('arenaLabel');
const assetStatus = document.getElementById('assetStatus');
const resultTitle = document.getElementById('resultTitle');
const resultStats = document.getElementById('resultStats');
const btnNextOrRetry = document.getElementById('btnNextOrRetry');
const btnSaveReplay = document.getElementById('btnSaveReplay');
const btnAutopilot = document.getElementById('btnAutopilot');
const btnDebug = document.getElementById('btnDebug');
const btnMute = document.getElementById('btnMute');

const assets = new AssetStore();
const audio = new GothicAudio();
const renderer = new GothicRenderer(canvas, assets);

let sim = new GameSim({ bossIndex: 0, seed: 1337 });
let recorder = null;
let lastFinalizedReplay = null;
let mode = 'menu'; // menu | playing | result
let campaignMode = false;
let unlockedBeads = [];
let autopilot = false;
let bossRanks = {};

// Input state (edge-triggered pressed flags cleared cleanly each fixed 60Hz tick)
const keys = new Set();
const edge = {
  jump: false,
  dash: false,
  attack: false,
  parry: false,
  heal: false,
  prayer: false,
  special: false,
  execute: false,
  weaponSelect: -1,
  weaponCycle: 0,
  prayerCycle: 0,
};

function clearEdges() {
  edge.jump = false;
  edge.dash = false;
  edge.attack = false;
  edge.parry = false;
  edge.heal = false;
  edge.prayer = false;
  edge.special = false;
  edge.execute = false;
  edge.weaponSelect = -1;
  edge.weaponCycle = 0;
  edge.prayerCycle = 0;
}

window.addEventListener('keydown', (e) => {
  audio.unlock();
  const k = e.code;
  const fresh = !keys.has(k);
  keys.add(k);

  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(k)) {
    e.preventDefault();
  }
  if (!fresh) return;

  if (k === 'KeyG') toggleDebug();
  else if (k === 'KeyM') toggleMute();
  else if (k === 'KeyT') toggleAutopilot();
  else if (k === 'Escape') showMenu();

  if (mode !== 'playing') return;
  if (k === 'Space' || k === 'KeyW' || k === 'ArrowUp') edge.jump = true;
  if (k === 'ShiftLeft' || k === 'ShiftRight' || k === 'KeyL') edge.dash = true;
  if (k === 'KeyJ' || k === 'KeyZ') edge.attack = true;
  if (k === 'KeyF' || k === 'KeyK' || k === 'KeyX') edge.parry = true;
  if (k === 'KeyH') edge.heal = true;
  if (k === 'KeyR') edge.prayer = true;
  if (k === 'KeyC') edge.special = true;
  if (k === 'KeyE') edge.execute = true;
  if (k === 'Digit1') edge.weaponSelect = 0;
  if (k === 'Digit2') edge.weaponSelect = 1;
  if (k === 'Digit3') edge.weaponSelect = 2;
  if (k === 'KeyQ') edge.weaponCycle = 1;
  if (k === 'KeyV' || k === 'Tab') edge.prayerCycle = 1;
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

canvas.addEventListener('mousedown', (e) => {
  audio.unlock();
  if (mode !== 'playing') return;
  if (e.button === 0) edge.attack = true;
  if (e.button === 2) edge.parry = true;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function readHumanInput() {
  const gp = navigator.getGamepads ? navigator.getGamepads()[0] : null;
  const gpLeft = gp && (gp.axes[0] < -0.35 || gp.buttons[14]?.pressed);
  const gpRight = gp && (gp.axes[0] > 0.35 || gp.buttons[15]?.pressed);
  const gpDown = gp && (gp.axes[1] > 0.45 || gp.buttons[13]?.pressed);

  const inp = {
    left: keys.has('KeyA') || keys.has('ArrowLeft') || !!gpLeft,
    right: keys.has('KeyD') || keys.has('ArrowRight') || !!gpRight,
    up: keys.has('KeyW') || keys.has('ArrowUp'),
    down: keys.has('KeyS') || keys.has('ArrowDown') || !!gpDown,
    jumpPressed: edge.jump,
    jumpHeld: keys.has('Space') || keys.has('KeyW') || keys.has('ArrowUp'),
    dashPressed: edge.dash,
    attackPressed: edge.attack,
    parryPressed: edge.parry,
    healPressed: edge.heal,
    prayerPressed: edge.prayer,
    specialPressed: edge.special,
    executePressed: edge.execute,
    weaponSelect: edge.weaponSelect,
    weaponCycle: edge.weaponCycle,
    prayerCycle: edge.prayerCycle,
  };
  clearEdges();
  return inp;
}

function toggleDebug() {
  renderer.showDebug = !renderer.showDebug;
  btnDebug.classList.toggle('active', renderer.showDebug);
}

function toggleMute() {
  audio.setMuted(!audio.muted);
  btnMute.classList.toggle('active', audio.muted);
  btnMute.textContent = audio.muted ? 'Muted [M]' : 'Audio [M]';
}

function toggleAutopilot() {
  autopilot = !autopilot;
  btnAutopilot.classList.toggle('active', autopilot);
  btnAutopilot.textContent = autopilot ? 'AI Active [T]' : 'AI Demo [T]';
}

function renderBossGrid() {
  bossGrid.innerHTML = '';
  BOSS_ROSTER.forEach((b, idx) => {
    const rank = bossRanks[b.id] ? ` • RANK ${bossRanks[b.id]}` : '';
    const card = document.createElement('div');
    card.className = 'boss-card';
    card.innerHTML = `
      <div class="num">PENANCE ${idx + 1} / 6${rank}</div>
      <div class="bname">${b.name}</div>
      <div class="bmeta">${b.epithet} — ${b.arenaName}</div>
      <div class="bmeta" style="color:${b.theme.accent};margin-top:4px;">HP ${b.maxHp} • ${b.flying ? 'Aerial' : 'Grounded'} • 2 Phases</div>
    `;
    card.addEventListener('click', () => {
      campaignMode = false;
      unlockedBeads = ['bead_vitality', 'bead_steel']; // Balanced Boss Rush loadout
      startFight(idx);
    });
    bossGrid.appendChild(card);
  });
}

function showMenu() {
  mode = 'menu';
  renderBossGrid();
  menuOverlay.classList.remove('hidden');
  resultOverlay.classList.add('hidden');
}

function startFight(bossIndex) {
  audio.unlock();
  const seed = (Date.now() & 0xfffff) ^ ((bossIndex + 1) * 7919);
  sim = new GameSim({ bossIndex, seed, beads: unlockedBeads });
  recorder = new ReplayRecorder({
    bossIndex,
    seed,
    beads: unlockedBeads,
    policy: autopilot ? 'teacher_live' : 'human',
  });
  lastFinalizedReplay = null;
  renderer.resetVfx();
  arenaLabel.textContent = `${BOSS_ROSTER[bossIndex].arenaName} (${bossIndex + 1}/6)`;
  mode = 'playing';
  menuOverlay.classList.add('hidden');
  resultOverlay.classList.add('hidden');
}

function computeRank(simInst) {
  if (simInst.outcome !== 'victory') return 'DEFEATED';
  if (simInst.player.hitsTaken === 0) return 'S+ HITLESS';
  if (simInst.player.hitsTaken <= 2 && simInst.player.parriesLanded >= 1) return 'S';
  if (simInst.player.hitsTaken <= 5) return 'A';
  return 'B';
}

function showResult() {
  mode = 'result';
  lastFinalizedReplay = recorder ? recorder.finalize(sim) : null;
  const bDef = BOSS_ROSTER[sim.bossIndex];
  const won = sim.outcome === 'victory';
  const rank = computeRank(sim);
  if (won) bossRanks[bDef.id] = rank;

  resultTitle.textContent = won ? `✝ ${bDef.name} VANQUISHED ✝` : 'EXEMPLARIS EXCOMUNICATIONIS';
  resultTitle.style.color = won ? '#f3d586' : '#e83b4c';
  resultStats.textContent = `RANK: ${rank}  •  TIME: ${(sim.tick / 60).toFixed(1)}s  •  PARRIES: ${sim.player.parriesLanded}  •  EXECUTIONS: ${sim.player.executionsLanded}  •  HITS TAKEN: ${sim.player.hitsTaken}`;

  // Rosary Bead upgrade offer in Pilgrimage mode before next boss!
  const hasNextBoss = campaignMode && won && sim.bossIndex < BOSS_ROSTER.length - 1;
  const availableBeads = ROSARY_BEADS.filter((rb) => !unlockedBeads.includes(rb.id));
  if (hasNextBoss && availableBeads.length > 0) {
    beadSection.classList.remove('hidden');
    beadGrid.innerHTML = '';
    availableBeads.forEach((rb) => {
      const div = document.createElement('div');
      div.className = 'bead-card';
      div.innerHTML = `<div style="color:#f3d586;font-weight:700;font-size:13px;">✦ ${rb.name}</div><div style="color:#b8a58c;font-size:11px;margin-top:4px;">${rb.desc}</div>`;
      div.addEventListener('click', () => {
        unlockedBeads.push(rb.id);
        startFight(sim.bossIndex + 1);
      });
      beadGrid.appendChild(div);
    });
    btnNextOrRetry.textContent = `SKIP BEAD → NEXT BOSS (${sim.bossIndex + 2}/6)`;
    btnNextOrRetry.onclick = () => startFight(sim.bossIndex + 1);
  } else {
    beadSection.classList.add('hidden');
    if (won && campaignMode && sim.bossIndex === BOSS_ROSTER.length - 1) {
      resultTitle.textContent = '✝ PILGRIMAGE COMPLETE — ALL 6 BOSSES SLAIN ✝';
      btnNextOrRetry.textContent = 'NEW PILGRIMAGE';
      btnNextOrRetry.onclick = () => { unlockedBeads = []; startFight(0); };
    } else if (hasNextBoss) {
      btnNextOrRetry.textContent = `NEXT BOSS (${sim.bossIndex + 2}/6)`;
      btnNextOrRetry.onclick = () => startFight(sim.bossIndex + 1);
    } else {
      btnNextOrRetry.textContent = 'RETRY PENANCE';
      btnNextOrRetry.onclick = () => startFight(sim.bossIndex);
    }
  }

  resultOverlay.classList.remove('hidden');
}

// Button wiring
document.getElementById('btnSanctum').addEventListener('click', showMenu);
document.getElementById('btnBackMenu').addEventListener('click', showMenu);
document.getElementById('btnStartPilgrimage').addEventListener('click', () => {
  campaignMode = true;
  unlockedBeads = [];
  startFight(0);
});
btnAutopilot.addEventListener('click', toggleAutopilot);
btnDebug.addEventListener('click', toggleDebug);
btnMute.addEventListener('click', toggleMute);

btnSaveReplay.addEventListener('click', async () => {
  if (!lastFinalizedReplay) return;
  try {
    const res = await fetch('/api/replays/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lastFinalizedReplay),
    });
    const data = await res.json();
    if (data.id) {
      window.location.href = `/viewer.html?replay=${encodeURIComponent(data.id)}`;
    }
  } catch (err) {
    console.error('Replay upload failed:', err);
  }
});

// Fixed 60Hz Accumulator Main Loop (Zero framerate drift on 60/120/144Hz monitors!)
let lastTs = performance.now();
let acc = 0;
const STEP_MS = 1000 / TICK_RATE;

function loop(now) {
  const dt = Math.min(50, now - lastTs);
  lastTs = now;
  acc += dt;

  while (acc >= STEP_MS) {
    acc -= STEP_MS;
    if (mode === 'playing') {
      let frame;
      if (autopilot) {
        const act = selectTeacherAction(sim);
        recorder.recordHuman(actionIdToInput(act, sim));
        sim.stepAction(act);
        frame = sim.getFramePayload();
      } else {
        const inp = readHumanInput();
        recorder.recordHuman(inp);
        frame = sim.step(inp);
      }
      renderer.ingestEvents(frame.events);
      for (const ev of frame.events) audio.playEvent(ev);
      renderer.updateVfx();

      if (sim.outcome !== 'ongoing') {
        showResult();
      }
    } else {
      renderer.updateVfx();
    }
  }

  renderer.render(sim.getFramePayload(), { showHud: mode !== 'menu' });
  requestAnimationFrame(loop);
}

async function boot() {
  const stats = await assets.loadAll();
  assetStatus.textContent = `Sprites: ${stats.loaded}/${stats.total} PNG`;
  if (stats.missing.length > 0) {
    assetStatus.style.color = '#ff6b6b';
  }
  renderBossGrid();
  requestAnimationFrame(loop);
}

boot();
