# Autoresearch Lab Notebook — custodia_penitence

- Environment mode: `byog` (Pure Deterministic Node/ES-Module 60Hz Headless Sim — `src/sim/`)
- Outer loop mode: `campaign`
- Goal type: `budget` ($10 cap / 2h cap; `$0` spent so far — local verification complete)
- Cloud compute default: Modal (`L40S` / `H100`, ready in `modal_bench.py`)

## Current Contract & Endpoints
- Primary objective: Zero-bug, high-mechanic Blasphemous-2-inspired 2D gothic boss-rush game (`CUSTODIA: PENITENCE OF ASH`) with 3 switchable sacred weapons, 6 multi-phase bosses, deterministic headless simulation, scripted teacher bot, and real-PNG Visual Replay Verifier.
- Composite pass/fail gates: 100% bit-exact determinism, 0 NaN/OOB across 12,000 random-input fuzz ticks, 6/6 bosses defeated by deterministic scripted teacher (`0%` truncation), 32/32 PNG sprites loaded with zero 404s.
- Seed partitions: Train (`1000..1999`) / Validation (`2000..2099`) / Locked Test (`3000..3099`).

## Baseline & Throughput Measurements (Phase 1–2)
- Pure headless sim SPS (local Node v26 single thread): **1,043,143 steps/sec** (zero rewrite to Rust needed — exceeds `5,000 SPS` gate by >200×!).
- Visual Replay Verifier: `http://127.0.0.1:4173/viewer.html` (`32/32` real PNG sprite assets, `<2 ms` frame scrubbing).

## Experiment Log

| Run ID | Hypothesis | Changes | GPU | Cost ($) | Val Metric | Replay Audit | Decision |
|---|---|---|---|---:|---|---|---|
| `smoke0` | Build decoupled 60Hz sim + 32 PNG sprites + 6-boss teacher + verifier | Fixed Dive Slam platform pass-through, Wall-Jump vs Coyote priority, flying boss hoverY reachability | local | 0.00 | 6/6 bosses beaten (100%), 1.04M SPS | 0% truncation, 6/6 victories | PASS |
