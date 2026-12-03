#!/usr/bin/env node
/**
 * Zero-dependency HTTP/1.1 Local Game & Visual Replay Verifier Server.
 * Implements the full game-autoresearch server contract on http://127.0.0.1:4173
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOSS_ROSTER } from '../src/sim/constants.js';
import { GameSim } from '../src/sim/engine.js';
import { ReplayPlayer, ReplayRecorder } from '../src/sim/replay.js';
import { selectTeacherAction } from '../src/ai/teacher.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WEB_DIR = path.join(ROOT, 'web');
const SRC_DIR = path.join(ROOT, 'src');
const ASSET_DIR = path.join(ROOT, 'assets', 'sprites');
const MANIFEST_PATH = path.join(ROOT, 'assets', 'manifest.json');
const REPLAY_DIR = path.join(ROOT, 'replays');

fs.mkdirSync(REPLAY_DIR, { recursive: true });

const PORT = Number(process.env.PORT || (process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : 4173));
const BOOT_ID = crypto.randomBytes(6).toString('hex');

let activePlayer = null;
let activeReplayId = null;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 8 * 1024 * 1024) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function computeWebHash() {
  const h = crypto.createHash('md5');
  for (const f of fs.readdirSync(WEB_DIR).sort()) {
    const st = fs.statSync(path.join(WEB_DIR, f));
    h.update(`${f}:${st.size}:${st.mtimeMs};`);
  }
  return h.digest('hex').slice(0, 12);
}

function serveFile(res, filePath) {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  fs.createReadStream(filePath).pipe(res);
}

function safeResolve(baseDir, relPath) {
  const resolved = path.resolve(baseDir, relPath.replace(/^\/+/, ''));
  if (!resolved.startsWith(baseDir)) return null;
  return resolved;
}

function loadReplayFile(id) {
  const safeId = path.basename(id);
  const fp = path.join(REPLAY_DIR, safeId);
  if (!fs.existsSync(fp)) return null;
  const parsed = JSON.parse(fs.readFileSync(fp, 'utf8'));
  activePlayer = new ReplayPlayer(parsed, 15);
  activeReplayId = safeId;
  return {
    id: safeId,
    meta: parsed.meta,
    events: activePlayer.events,
    totalTicks: activePlayer.totalTicks,
    verifiedHash: activePlayer.verifiedHash,
    frame: activePlayer.getFrame(0),
  };
}

function listReplays() {
  const files = fs.readdirSync(REPLAY_DIR).filter((f) => f.endsWith('.custodiareplay')).sort();
  return files.map((f) => {
    const fp = path.join(REPLAY_DIR, f);
    const st = fs.statSync(fp);
    try {
      const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
      return {
        id: f,
        size: st.size,
        bossId: data.meta?.bossId,
        bossName: data.meta?.bossName,
        outcome: data.meta?.outcome,
        policy: data.meta?.policy,
        totalTicks: data.meta?.totalTicks ?? data.inputs?.length ?? 0,
      };
    } catch {
      return { id: f, size: st.size, outcome: 'corrupt', totalTicks: 0 };
    }
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    const p = url.pathname;

    if (p === '/api/health') {
      return sendJson(res, 200, { ok: true, port: PORT, boot_id: BOOT_ID });
    }
    if (p === '/api/version') {
      return sendJson(res, 200, { boot_id: BOOT_ID, web_hash: computeWebHash() });
    }
    if (p === '/api/assets/manifest') {
      if (!fs.existsSync(MANIFEST_PATH)) return sendJson(res, 404, { error: 'manifest missing' });
      const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
      const total = Object.keys(manifest.sprites || {}).length;
      let existing = 0;
      for (const s of Object.values(manifest.sprites || {})) {
        if (fs.existsSync(path.join(ASSET_DIR, s.path))) existing++;
      }
      return sendJson(res, 200, { ...manifest, coverage: { existing, total } });
    }
    if (p.startsWith('/assets/')) {
      const fp = safeResolve(ASSET_DIR, p.slice('/assets/'.length));
      if (!fp) { res.writeHead(403); return res.end('Forbidden'); }
      return serveFile(res, fp);
    }
    if (p.startsWith('/src/')) {
      const fp = safeResolve(SRC_DIR, p.slice('/src/'.length));
      if (!fp) { res.writeHead(403); return res.end('Forbidden'); }
      return serveFile(res, fp);
    }
    if (p === '/api/replays' && req.method === 'GET') {
      return sendJson(res, 200, { replays: listReplays(), activeId: activeReplayId });
    }
    if (p === '/api/replays/load' && req.method === 'POST') {
      const body = JSON.parse((await readBody(req)) || '{}');
      const loaded = loadReplayFile(body.id || '');
      if (!loaded) return sendJson(res, 404, { error: 'Replay not found' });
      return sendJson(res, 200, loaded);
    }
    if (p === '/api/replays/upload' && req.method === 'POST') {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const stamp = Date.now().toString(36);
      const bossId = parsed.meta?.bossId || 'custom';
      const id = `live_${bossId}_${stamp}.custodiareplay`;
      fs.writeFileSync(path.join(REPLAY_DIR, id), JSON.stringify(parsed));
      const loaded = loadReplayFile(id);
      return sendJson(res, 200, loaded);
    }
    if (p === '/api/replays/generate' && req.method === 'POST') {
      const body = JSON.parse((await readBody(req)) || '{}');
      const bossIndex = Number(body.bossIndex || 0) % BOSS_ROSTER.length;
      const seed = Number(body.seed || 1337) >>> 0;
      const beads = ['bead_vitality', 'bead_steel', 'bead_fervour', 'bead_poise'];
      const sim = new GameSim({ bossIndex, seed, beads, maxTicks: 60 * 120 });
      const rec = new ReplayRecorder({ bossIndex, seed, beads, policy: 'teacher_ondemand' });
      while (sim.outcome === 'ongoing') {
        const a = selectTeacherAction(sim);
        sim.stepAction(a);
        rec.recordAction(a);
      }
      const finalized = rec.finalize(sim);
      const id = `gen_${BOSS_ROSTER[bossIndex].id}_${seed}.custodiareplay`;
      fs.writeFileSync(path.join(REPLAY_DIR, id), JSON.stringify(finalized));
      const loaded = loadReplayFile(id);
      return sendJson(res, 200, loaded);
    }
    if (p === '/api/frame' && req.method === 'GET') {
      if (!activePlayer) {
        const list = listReplays();
        if (list.length > 0) loadReplayFile(list[0].id);
      }
      if (!activePlayer) return sendJson(res, 404, { error: 'No replay loaded' });
      const tick = Number(url.searchParams.get('tick') || 0);
      return sendJson(res, 200, activePlayer.getFrame(tick));
    }

    // Static web files
    const rel = p === '/' ? 'index.html' : p.slice(1);
    const fp = safeResolve(WEB_DIR, rel);
    if (!fp) { res.writeHead(403); return res.end('Forbidden'); }
    return serveFile(res, fp);
  } catch (err) {
    console.error('[Server error]', err);
    sendJson(res, 500, { error: String(err?.message || err) });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  const manifest = fs.existsSync(MANIFEST_PATH) ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) : { sprites: {} };
  const spriteCount = Object.keys(manifest.sprites || {}).length;
  const replayCount = listReplays().length;
  console.log(`CUSTODIA: PENITENCE OF ASH server listening on http://127.0.0.1:${PORT}`);
  console.log(`  Play Game:       http://127.0.0.1:${PORT}/`);
  console.log(`  Replay Verifier: http://127.0.0.1:${PORT}/viewer.html`);
  console.log(`  Assets Ready:    ${spriteCount} PNG sprites | Replays: ${replayCount}`);
});
