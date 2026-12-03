<div align="center">

<img src="docs/banner.png" alt="CUSTODIA: PENITENCE OF ASH" width="100%" />

<br />

# ⚔️ CUSTODIA: PENITENCE OF ASH

**A dark-baroque 2D gothic boss-rush action game inspired by *Blasphemous 2* — compiled to a zero-dependency standalone Windows `.exe`, complete with a Web Canvas edition, Visual Replay Verifier, and a 1.08M+ SPS deterministic simulation engine.**

<p>
  <a href="https://github.com/LittleKenzy/custodia-penitence-of-ash/releases/latest">
    <img src="https://img.shields.io/badge/Download-v1.0.0%20Windows%20.exe-b82936?style=for-the-badge&logo=windows&logoColor=white" alt="Download Windows Release" />
  </a>
  <a href="#-quick-start">
    <img src="https://img.shields.io/badge/Zero_Dependencies-3.6_MB_Single_File-d49b3b?style=for-the-badge" alt="Zero Dependencies" />
  </a>
  <a href="#-deterministic-engine--benchmarks">
    <img src="https://img.shields.io/badge/Headless_Sim-1.08M_SPS-7b4bc4?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="1.08M SPS" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-2d333b?style=for-the-badge" alt="MIT License" />
  </a>
</p>

<p>
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-sacred-arsenal">Weapons</a> •
  <a href="#-the-six-boss-pantheon">Bosses</a> •
  <a href="#-controls">Controls</a> •
  <a href="#-deterministic-engine--benchmarks">Engine & AI</a> •
  <a href="#-build-from-source">Build</a>
</p>

</div>

---

## ✨ Highlights

- **Zero-Dependency Native Binary (`CustodiaPenitence.exe`)** — Double-click and play on Windows. No browser, no runtime, no external DLLs. All **32 pixel-art sprite sheets** and procedural dark-baroque **WinMM audio** are baked straight into a single ~3.6 MB C++20 executable.
- **High-Skill Gothic Combat** — Swap mid-combo between **3 Sacred Weapons**, chain **Perfect Parries & Ripostes**, cancel attack recovery with **Shadow Air-Dash**, trigger **Penance Executions** on staggered bosses, and channel **3 Sacred Prayers** + **4 Rosary Beads**.
- **6 Multi-Phase Guardians** — Every boss has bespoke telegraphed attacks, stagger/poise gauges, themed cathedral arenas, and a **Phase 2 enrage at 50% HP**.
- **Playable in Browser & Visual Replay Verifier** — Run locally with `npm start` for the HTML5 Canvas edition plus a frame-accurate `.custodiareplay` scrubber with hitbox & RL action overlays.
- **Built for RL & Autoresearch** — Pure 60Hz bit-exact deterministic headless simulation running at **1,084,125 steps/sec** on a single CPU thread, complete with an 18-action discrete RL interface and a deterministic **Scripted Teacher Bot** that clears all 6 bosses.

---

## 🚀 Quick Start

### Option A — Instant Play on Windows (Recommended)

1. Head to the [**Latest Release (`v1.0.0`)**](https://github.com/LittleKenzy/custodia-penitence-of-ash/releases/latest).
2. Download **`CustodiaPenitence-v1.0.0-win64.exe`** (single-file binary) or **`CustodiaPenitence-v1.0.0-win64-portable.zip`**.
3. Double-click to play immediately — zero installation required.

> **Modders & Sprite Collectors:** Grab **`CustodiaPenitence-v1.0.0-sprites-and-assets.zip`** from the same release for all 32 raw PNG sprite sheets, `manifest.json`, and 6 verified boss-kill replay files.

### Option B — Play in Browser & Inspect Replays (Node.js 18+)

```bash
git clone https://github.com/LittleKenzy/custodia-penitence-of-ash.git
cd custodia-penitence-of-ash
npm start
```

| Endpoint | Description |
| :--- | :--- |
| `http://127.0.0.1:4173` | Full Web Canvas Edition (playable with keyboard/mouse + Web Audio) |
| `http://127.0.0.1:4173/viewer.html` | Visual Replay Verifier — frame-by-frame scrubber (`<2 ms`) with 32 real PNG sprites |

---

## ⚔️ Sacred Arsenal

Switch weapons seamlessly mid-combat with `1`, `2`, `3`, or `Q`.

<div align="center">
  <img src="docs/arsenal.png" alt="The Three Sacred Weapons" width="100%" />
</div>

<br />

| Key | Weapon | Role | Startup / Active / Rec | DMG | Poise | Parry Window | Signature Mechanic |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `1` | **Veredicto** *(War Censer of Ash)* | Heavy AoE & Stagger | `11f / 8f / 16f` | `34` | `26` | `11f` | **`[C]` Ignite Censer** — +18 fire AoE damage & massive poise shred (4 Fervour) |
| `2` | **Ruego Al Alba** *(Crimson Blade)* | Balanced & Counter | `6f / 7f / 11f` | `24` | `16` | **`15f`** | **`[C]` Blood Pact** (1.38× DMG + lifesteal) & **Air Dive Slam** (`S + Atk`) |
| `3` | **Sarmiento & Centella** *(Twin Rapiers)* | Blistering DPS | **`3f / 5f / 7f`** | `14` | `9` | `12f` | **Verdadera Destreza** — Unbroken hits scale up to **2.05×** lightning DMG (resets if hit) |

<details>
<summary><strong>🙏 Sacred Prayers & Rosary Beads (click to expand)</strong></summary>

### Sacred Prayers (`R` to cast, `V` to cycle)
| Prayer | Fervour Cost | Effect |
| :--- | :---: | :--- |
| **Debla of the Lights** | `35` | Summons a towering vertical pillar of celestial light (`14 DMG/tick`, 42f duration) |
| **Taranto to My Sister** | `30` | Calls down 5 rapid sacred lightning bolts across the arena (`26 DMG/bolt`) |
| **Tiento to Your Thorned Hairs** | `40` | Grants **3.5 seconds** (`210f`) of golden invulnerability |

### Rosary Beads
| Bead | Passive Bonus |
| :--- | :--- |
| **Bead of Crimson Wax** | `+25 Max HP` & `+1 Bile Flask` |
| **Bead of Gilded Incense** | `+30% Fervour Gain` & `+15% Prayer Power` |
| **Bead of Tempered Thorns** | `+18% Weapon & Riposte Damage` |
| **Bead of the Shattered Bell** | `+30% Boss Stagger / Poise Damage` |

</details>

---

## 💀 The Six-Boss Pantheon

<div align="center">
  <img src="docs/boss-pantheon.png" alt="The Six-Boss Pantheon of Custodia" width="100%" />
</div>

<br />

| # | Boss | Arena | Type | HP | Poise | Moveset (incl. Phase 2 Enrage) |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| `01` | **Facilis, The Iron Censer-Bearer** | Cathedral of the Tolling Bell | Ground | `560` | `120` | Bell Slam, Chain Sweep, Ember Rain, *Furnace Leap* |
| `02` | **Soror Carmina, The Weeping Blade** | Choir of Endless Thorns | Ground | `640` | `110` | Triple Dash Slash, Blood Wheel, Ceiling Plunge, *Mirage Flurry* |
| `03` | **Arzobispo Malacor, Voice of Ash** | The Sunken Nave | Flying | `700` | `115` | Judgement Pillars, Skull Barrage, Thorn Eruption, *Cross Nova* |
| `04` | **El Custodio de Hierro** | Ossuary Vault of Penance | Ground | `780` | `150` | Iron Charge, Spike Quake, Gauntlet Crush, *Molten Barrage* |
| `05` | **Seraphina, The Six-Winged Penance** | Bell Tower Summit | Flying | `840` | `130` | Feather Fan, Spear Rain, Swoop Dive, *Eclipse Judgment* |
| `06` | **Incarnate Miracle, The Golden Heart** | The High Altar of Custodia | Flying | `980` | `155` | Celestial Cleave, Blink Thrust, Sanctum Pillars, Radiant Nova, *Ascended Fracture* |

---

## 🎮 Controls

| Input | Action |
| :--- | :--- |
| `A` / `D` or `←` / `→` | Move |
| `W` / `Space` | Jump, Double Jump, Wall-Cling & Wall-Jump (`S + Space` drops through iron platforms) |
| `J` / `Z` / `Left-Click` | Attack (`S + Attack` mid-air with **Ruego Al Alba** = Dive Slam) |
| `F` / `K` / `Right-Click` | **Perfect Parry & Riposte** (72 DMG counter) |
| `Shift` / `L` | **Shadow Air-Dash** (15f i-frames + cancels attack recovery) |
| `1` / `2` / `3` or `Q` | Switch Sacred Weapon |
| `C` | Weapon Special (*Ignite Censer* / *Blood Pact* / *Lightning Surge*) |
| `R` / `V` | Cast / Cycle Sacred Prayer |
| `H` | Drink Bile Flask (`+48 HP`) |
| `E` | **Penance Execution** (`125 DMG` when boss is staggered) |
| `G` | Toggle RL Hitbox & Legal Action Mask Overlay |
| `T` | Toggle Live Scripted AI Teacher Demo |
| `M` / `F11` / `Esc` | Mute Audio / Toggle Fullscreen / Sanctum Menu |

---

## 🧠 Deterministic Engine & Benchmarks

The entire gameplay core (`src/sim/` and its C++20 mirror in `native/sim.h`) is decoupled from rendering and runs at a fixed **60Hz** with seeded PRNG (`src/sim/rng.js`).

Run the full verification suite anytime:

```bash
npm test          # Full verification: determinism, mechanics, 12k fuzz, 6-boss teacher, SPS bench
npm run replays   # Record fresh deterministic .custodiareplay files for all 6 bosses
npm run bench     # Pure headless simulation throughput benchmark only
```

### Verified Gate Results

| Verification Gate | Result | Notes |
| :--- | :---: | :--- |
| **Bit-Exact Determinism** | `PASS` | Identical state hash (`0821952d`) across replay & live rollouts |
| **Combat Mechanics Parity** | `PASS` | All 3 weapons, Parry/Riposte, Dive Slam, Prayers, Flask, Wall-Jump, Execution |
| **12,000-Tick Chaos Fuzz** | `PASS` | `0` NaN, `0` OOB, `0` crashes across all 6 bosses |
| **Scripted Teacher Bot** | **`6 / 6` Victories** | Beats every boss through Phase 2 (`0%` truncation, `6.8s–19.7s` per boss) |
| **Headless Throughput** | **`1,084,125 SPS`** | `100,000` ticks in `0.092s` on single-threaded Node.js |

<details>
<summary><strong>🤖 18-Action Discrete RL Interface (click to expand)</strong></summary>

```text
0: NOOP          6: DASH_LEFT      12: PARRY
1: LEFT          7: DASH_RIGHT     13: HEAL
2: RIGHT         8: ATTACK         14: PRAYER
3: JUMP          9: ATTACK_LEFT    15: WEAPON_SPECIAL
4: LEFT_JUMP    10: ATTACK_RIGHT   16: SWITCH_WEAPON_NEXT
5: RIGHT_JUMP   11: DIVE_SLAM      17: EXECUTE
```

Seed partitions are kept strictly disjoint (`Train 1000..1999` / `Val 2000..2099` / `Locked Test 3000..3099`), with cloud GPU benchmark scaffolding ready in `modal_bench.py`.

</details>

---

## 🛠️ Build from Source

To compile the standalone Windows executable (`CustodiaPenitence.exe`) yourself using **MinGW-W64 `g++` (C++20)** and **Python 3 + Pillow**:

```powershell
# 1. Regenerate all 32 pixel-art PNG sprite sheets (optional if unchanged)
python scripts/generate_sprites.py

# 2. Bake sprites into native/sprites_embedded.h (already included in repo)
python scripts/bake_cpp_sprites.py

# 3. Compile 100% static single-file Win32 executable
g++ -O3 -std=c++20 -static -mwindows native/main.cpp -lgdi32 -luser32 -lwinmm -o CustodiaPenitence.exe
```

---

## 📁 Project Structure

```text
custodia-penitence-of-ash/
├── native/                 # Standalone C++20 Win32 native edition
│   ├── main.cpp            # Win32 window loop, input, HUD & menu
│   ├── sim.h               # 60Hz deterministic simulation (C++20 port)
│   ├── renderer.h          # Software/GDI dark-baroque pixel renderer
│   ├── audio.h             # Procedural WinMM gothic sound synthesizer
│   └── sprites_embedded.h  # All 32 PNG sprites embedded as C++ arrays
├── src/
│   ├── sim/                # Pure ES-module 60Hz deterministic engine (constants, engine, bosses, replay, rng)
│   └── ai/teacher.js       # Deterministic 6-boss scripted teacher bot
├── web/                    # HTML5 Canvas playable build + Visual Replay Verifier (viewer.html)
├── server/index.mjs        # Lightweight local HTTP server for web & replay viewer
├── assets/                 # 32 pixel-art PNG sprite sheets + manifest.json
├── replays/                # Verified teacher victory .custodiareplay files for all 6 bosses
├── scripts/                # Sprite generator, C++ baker, and replay auditor
├── tests/                  # Determinism, fuzz, boss-rush, and SPS benchmark suite
├── docs/                   # README showcase banners & visual assets
└── training/ & configs/    # RL / autoresearch experiment configs & Modal scaffolding
```

---

## 📜 License

Released under the [MIT License](LICENSE). Built as an original clean-room tribute inspired by the gothic combat aesthetics of *Blasphemous 2* — all code, pixel-art sprites, audio synthesis, and boss designs are 100% original.
