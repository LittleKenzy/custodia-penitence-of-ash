# Game Autoresearch Contract — custodia_penitence

- **Environment mode:** `byog`
- **Outer loop mode:** `campaign`
- **Stopping rule:** `budget` (enforced by `budget_ledger.json`)
- **Cloud compute default:** Modal (`L40S` and `H100`; run detached, persist checkpoints to Modal Volume)
- **Model adapter:** `local-interactive`

## Mandatory Gates
1. If targeting an existing web or native game, assess native headless throughput BEFORE deciding whether to wrap or rewrite in Rust.
2. Spawn a parallel subagent right after decompilation/asset discovery to build the game-native local HTML visual replay verifier using **100% original in-game assets** (zero hand-drawn placeholders) and verify it live in a browser.
3. Pass `$0` local smoke checks (both BC if used + step-1 training update, legal masks, checkpoint export/reload, 100-episode speed soak) before any cloud GPU run.
4. Run a 2-minute Modal `L40S` vs `H100` throughput micro-benchmark and `profile_bottleneck.py` BEFORE launching long training runs.
5. Keep Train / Validation / Locked Final Test seeds strictly disjoint; log every hypothesis and result in `NOTES.md` (and `results.tsv` in `git-ratchet` mode).
6. Never commit `.game_data/`, decompiled game source, game binaries, extracted sprites, credentials, or private evaluation seeds.
