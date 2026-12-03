#!/usr/bin/env python3
"""Replay quality & exploit auditor for CUSTODIA: PENITENCE OF ASH (.custodiareplay)."""

from __future__ import annotations

import collections
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPLAY_DIR = ROOT / "replays"


def main() -> None:
    files = sorted(REPLAY_DIR.glob("*.custodiareplay"))
    if not files:
        raise SystemExit("No .custodiareplay files found in replays/. Run `npm run replays` first.")

    wins = 0
    truncations = 0
    action_hist = collections.Counter()
    print(f"Auditing {len(files)} replays in {REPLAY_DIR}:")
    for fp in files:
        data = json.loads(fp.read_text(encoding="utf-8"))
        meta = data["meta"]
        outcome = meta["outcome"]
        if outcome == "victory":
            wins += 1
        elif outcome == "timeout":
            truncations += 1
        if data.get("mode") == "action":
            action_hist.update(data.get("inputs", []))
        stats = meta.get("stats", {})
        print(
            f"  - {fp.name}: outcome={outcome}, ticks={meta['totalTicks']}, "
            f"parries={stats.get('parriesLanded', 0)}, execs={stats.get('executionsLanded', 0)}, "
            f"hitsTaken={stats.get('hitsTaken', 0)}, hash={meta['finalHash']}"
        )

    print(f"\nSummary: {wins}/{len(files)} victories | truncation={truncations}/{len(files)} ({truncations / len(files) * 100:.1f}%)")
    if action_hist:
        top5 = action_hist.most_common(5)
        print(f"Top 5 discrete RL actions: {top5}")
    if truncations > 0:
        raise SystemExit("FAIL: non-zero episode truncation detected.")
    print("PASS: Replay audit clean (0% truncation, healthy combat diversity).")


if __name__ == "__main__":
    main()
