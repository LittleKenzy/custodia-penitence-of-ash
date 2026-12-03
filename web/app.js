/**
 * Game-Native HTML5 Canvas Visual Replay Verifier for CUSTODIA: PENITENCE OF ASH.
 * Connects to /api/replays, /api/replays/load, /api/replays/generate, /api/frame?tick=T,
 * and /api/assets/manifest — renders 100% real PNG sprites + clickable timeline events + RL debug overlay.
 */

import { AssetStore } from '/assets.js';
import { GothicRenderer } from '/renderer.js';

const canvas = document.getElementById('gameCanvas');
const replaySelect = document.getElementById('replaySelect');
const replayMetaLabel = document.getElementById('replayMetaLabel');
const assetCoverage = document.getElementById('assetCoverage');
const eventStrip = document.getElementById('eventStrip');
const scrubber = document.getElementById('scrubber');
const tickCounter = document.getElementById('tickCounter');
const btnPlayPause = document.getElementById('btnPlayPause');
const btnStepBack = document.getElementById('btnStepBack');
const btnStepFwd = document.getElementById('btnStepFwd');
const speedSelect = document.getElementById('speedSelect');
const btnToggleRl = document.getElementById('btnToggleRl');
const btnGenReplay = document.getElementById('btnGenReplay');

const assets = new AssetStore();
const renderer = new GothicRenderer(canvas, assets);
renderer.showDebug = true;

let currentReplay = null;
let currentTick = 0;
let totalTicks = 0;
let playing = false;
let speed = 1;
let frameCache = new Map();
let currentFrame = null;
let genBossIdx = 0;

async function fetchFrame(tick) {
  const t = Math.max(0, Math.min(totalTicks, tick | 0));
  if (frameCache.has(t)) return frameCache.get(t);
  const res = await fetch(`/api/frame?tick=${t}`, { cache: 'no-cache' });
  if (!res.ok) return null;
  const data = await res.json();
  if (frameCache.size > 600) frameCache.clear();
  frameCache.set(t, data);
  return data;
}

async function seekTo(tick, triggerVfx = false) {
  currentTick = Math.max(0, Math.min(totalTicks, tick | 0));
  scrubber.value = String(currentTick);
  tickCounter.textContent = `${currentTick} / ${totalTicks} (${(currentTick / 60).toFixed(1)}s)`;
  const frame = await fetchFrame(currentTick);
  if (frame) {
    currentFrame = frame;
    if (triggerVfx) {
      renderer.ingestEvents(frame.events);
    }
    renderer.updateVfx();
    renderer.render(frame, { showHud: true });
  }
}

async function loadReplayById(id) {
  playing = false;
  btnPlayPause.textContent = '▶ Play';
  frameCache.clear();
  renderer.resetVfx();

  const res = await fetch('/api/replays/load', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  });
  if (!res.ok) throw new Error(`Failed to load replay ${id}`);
  const data = await res.json();
  currentReplay = data;
  totalTicks = data.totalTicks || 0;
  scrubber.max = String(totalTicks);
  replayMetaLabel.textContent = `${data.meta.bossName} • ${data.meta.outcome.toUpperCase()} • policy=${data.meta.policy} • hash=${data.verifiedHash}`;

  // Build clickable event timeline chips
  eventStrip.innerHTML = '';
  for (const ev of data.events || []) {
    const chip = document.createElement('button');
    chip.className = `event-chip ${ev.type}`;
    chip.textContent = `t=${ev.tick} ${ev.type.toUpperCase()}`;
    chip.addEventListener('click', () => {
      playing = false;
      btnPlayPause.textContent = '▶ Play';
      seekTo(ev.tick, true);
    });
    eventStrip.appendChild(chip);
  }

  if (data.frame) {
    frameCache.set(0, data.frame);
    currentFrame = data.frame;
    renderer.render(data.frame, { showHud: true });
  }
  await seekTo(0, false);
}

async function refreshReplayList(preferredId = null) {
  const res = await fetch('/api/replays', { cache: 'no-cache' });
  const list = await res.json();
  replaySelect.innerHTML = '';
  for (const item of list.replays || []) {
    const opt = document.createElement('option');
    opt.value = item.id;
    opt.textContent = `${item.id} (${item.outcome}, ${item.totalTicks}t)`;
    replaySelect.appendChild(opt);
  }
  const target = preferredId || (list.replays?.[0]?.id ?? null);
  if (target) {
    replaySelect.value = target;
    await loadReplayById(target);
  }
}

replaySelect.addEventListener('change', () => loadReplayById(replaySelect.value));
scrubber.addEventListener('input', () => {
  playing = false;
  btnPlayPause.textContent = '▶ Play';
  seekTo(Number(scrubber.value), false);
});
btnPlayPause.addEventListener('click', () => {
  playing = !playing;
  btnPlayPause.textContent = playing ? '⏸ Pause' : '▶ Play';
});
btnStepBack.addEventListener('click', () => {
  playing = false;
  btnPlayPause.textContent = '▶ Play';
  seekTo(currentTick - 1, false);
});
btnStepFwd.addEventListener('click', () => {
  playing = false;
  btnPlayPause.textContent = '▶ Play';
  seekTo(currentTick + 1, true);
});
speedSelect.addEventListener('change', () => {
  speed = Number(speedSelect.value) || 1;
});
btnToggleRl.addEventListener('click', () => {
  renderer.showDebug = !renderer.showDebug;
  btnToggleRl.classList.toggle('active', renderer.showDebug);
  if (currentFrame) renderer.render(currentFrame, { showHud: true });
});
btnGenReplay.addEventListener('click', async () => {
  btnGenReplay.disabled = true;
  btnGenReplay.textContent = 'Recording...';
  try {
    const res = await fetch('/api/replays/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bossIndex: genBossIdx % 6, seed: (Date.now() & 0xffff) + genBossIdx }),
    });
    const data = await res.json();
    genBossIdx++;
    await refreshReplayList(data.id);
  } finally {
    btnGenReplay.disabled = false;
    btnGenReplay.textContent = 'Generate Boss Replay';
  }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); btnPlayPause.click(); }
  else if (e.code === 'ArrowLeft') seekTo(currentTick - 1, false);
  else if (e.code === 'ArrowRight') seekTo(currentTick + 1, true);
});

let acc = 0;
let lastTs = performance.now();
let busy = false;

async function animLoop(now) {
  const dt = Math.min(50, now - lastTs);
  lastTs = now;
  if (playing && !busy && totalTicks > 0) {
    acc += dt * speed;
    if (acc >= 1000 / 60) {
      const adv = Math.max(1, Math.floor(acc / (1000 / 60)));
      acc %= 1000 / 60;
      busy = true;
      const next = currentTick + adv;
      if (next >= totalTicks) {
        await seekTo(totalTicks, true);
        playing = false;
        btnPlayPause.textContent = '▶ Play';
      } else {
        await seekTo(next, true);
      }
      busy = false;
    }
  }
  requestAnimationFrame(animLoop);
}

async function boot() {
  const stats = await assets.loadAll();
  assetCoverage.textContent = stats.missing.length === 0
    ? `${stats.loaded}/${stats.total} PNG OK`
    : `${stats.loaded}/${stats.total} (${stats.missing.length} MISSING)`;
  const params = new URLSearchParams(window.location.search);
  const requested = params.get('replay');
  await refreshReplayList(requested);
  requestAnimationFrame(animLoop);
}

boot();
