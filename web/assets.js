/**
 * Real PNG AssetManifest Loader — 100% original game sprites from /assets/*.
 * Tracks exact load coverage and logs any missing asset loudly.
 */

export class AssetStore {
  constructor() {
    this.manifest = null;
    this.images = new Map();
    this.loadedCount = 0;
    this.totalCount = 0;
    this.missing = [];
    this.ready = false;
  }

  async loadAll() {
    const res = await fetch('/api/assets/manifest', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Failed to fetch /api/assets/manifest (${res.status})`);
    this.manifest = await res.json();
    const entries = Object.entries(this.manifest.sprites || {});
    this.totalCount = entries.length;
    this.loadedCount = 0;
    this.missing = [];

    await Promise.all(
      entries.map(([key, meta]) => new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          this.images.set(key, { img, ...meta });
          this.loadedCount++;
          resolve();
        };
        img.onerror = () => {
          console.error(`[AssetStore] Missing sprite asset: ${key} (/assets/${meta.path})`);
          this.missing.push(key);
          resolve();
        };
        img.src = `/assets/${meta.path}`;
      }))
    );

    this.ready = true;
    return {
      loaded: this.loadedCount,
      total: this.totalCount,
      missing: this.missing,
    };
  }

  get(key) {
    return this.images.get(key) || null;
  }

  drawFrame(ctx, key, frameIndex, dx, dy, dw, dh, flipX = false, alpha = 1) {
    const entry = this.images.get(key);
    if (!entry) return false;
    const totalFrames = Math.max(1, entry.frames || 1);
    const f = ((frameIndex | 0) % totalFrames + totalFrames) % totalFrames;
    const sx = f * entry.w;
    ctx.save();
    if (alpha < 1) ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = false;
    if (flipX) {
      ctx.translate(dx + dw * 0.5, dy + dh * 0.5);
      ctx.scale(-1, 1);
      ctx.drawImage(entry.img, sx, 0, entry.w, entry.h, -dw * 0.5, -dh * 0.5, dw, dh);
    } else {
      ctx.drawImage(entry.img, sx, 0, entry.w, entry.h, dx, dy, dw, dh);
    }
    ctx.restore();
    return true;
  }
}
