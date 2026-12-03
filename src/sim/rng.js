/**
 * Deterministic PRNG (Mulberry32) and fast FNV-1a 32-bit state hashing.
 * Zero Math.random() calls anywhere in the simulation core.
 */

export class SeededRng {
  constructor(seed = 1337) {
    this.seed = seed >>> 0;
    this.state = (seed >>> 0) || 0x9e3779b9;
  }

  nextUint32() {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0);
  }

  nextFloat() {
    return this.nextUint32() / 4294967296;
  }

  range(min, max) {
    return min + (max - min) * this.nextFloat();
  }

  int(min, maxInclusive) {
    return min + Math.floor(this.nextFloat() * (maxInclusive - min + 1));
  }

  pick(arr) {
    return arr[this.int(0, arr.length - 1)];
  }

  clone() {
    const r = new SeededRng(this.seed);
    r.state = this.state;
    return r;
  }
}

export function fnv1aHash(values) {
  let h = 0x811c9dc5;
  for (let i = 0; i < values.length; i++) {
    const v = Math.round((values[i] || 0) * 100) | 0;
    h ^= v & 0xff;
    h = Math.imul(h, 0x01000193);
    h ^= (v >>> 8) & 0xff;
    h = Math.imul(h, 0x01000193);
    h ^= (v >>> 16) & 0xff;
    h = Math.imul(h, 0x01000193);
    h ^= (v >>> 24) & 0xff;
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
