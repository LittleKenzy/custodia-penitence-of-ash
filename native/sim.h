#pragma once
/**
 * CUSTODIA: PENITENCE OF ASH — Pure Deterministic C++20 60Hz Simulation Core + 6 Multi-Phase Bosses + Teacher AI.
 * Zero OS/Window dependencies so it runs identically in live Win32 gameplay and --headless-test / RL benchmarks.
 */

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

namespace custodia {

static constexpr int ARENA_W = 1280;
static constexpr int ARENA_H = 720;
static constexpr float LEFT_WALL = 64.0f;
static constexpr float RIGHT_WALL = 1216.0f;
static constexpr float FLOOR_Y = 604.0f;
static constexpr float CEILING_Y = 72.0f;
static constexpr float DT = 1.0f / 60.0f;
static constexpr int NUM_RL_ACTIONS = 18;

struct Platform {
    float x, y, w, h;
};

static constexpr Platform PLATFORMS[3] = {
    {184.0f, 458.0f, 192.0f, 16.0f},
    {528.0f, 372.0f, 224.0f, 16.0f},
    {904.0f, 458.0f, 192.0f, 16.0f},
};

struct SeededRng {
    uint32_t state = 0x9E3779B9u;
    explicit SeededRng(uint32_t seed = 1337u) : state(seed ? seed : 0x9E3779B9u) {}
    uint32_t nextU32() {
        uint32_t t = (state += 0x6D2B79F5u);
        t = (t ^ (t >> 15)) * (t | 1u);
        t ^= t + (t ^ (t >> 7)) * (t | 61u);
        return t ^ (t >> 14);
    }
    float nextF() { return float(nextU32()) / 4294967296.0f; }
    float range(float lo, float hi) { return lo + (hi - lo) * nextF(); }
    int rangeInt(int lo, int hi) { return lo + int(nextF() * float(hi - lo + 1)); }
};

struct WeaponDef {
    const char* id;
    const char* name;
    const char* subtitle;
    uint32_t color;
    uint32_t accent;
    int startup, active, recovery;
    float damage, poiseDamage, fervourGain;
    float reachX, reachY;
    int hitstop, parryWindow;
};

static constexpr WeaponDef WEAPONS[3] = {
    {"veredicto", "VEREDICTO", "War Censer of Ash", 0xFFF08A24u, 0xFFFFE06Eu, 11, 8, 16, 34.0f, 26.0f, 9.0f, 112.0f, 76.0f, 6, 11},
    {"ruego", "RUEGO AL ALBA", "Crimson Greatblade", 0xFFD6303Au, 0xFFFFB29Au, 6, 7, 11, 24.0f, 16.0f, 10.0f, 90.0f, 64.0f, 4, 15},
    {"sarmiento", "SARMIENTO", "Twin Lightning Rapiers", 0xFF5CC2FFu, 0xFFDAF8FFu, 3, 5, 7, 14.0f, 9.0f, 7.0f, 96.0f, 46.0f, 2, 12},
};

struct PrayerDef {
    const char* id;
    const char* name;
    float cost;
    int duration;
    uint32_t color;
};

static constexpr PrayerDef PRAYERS[3] = {
    {"debla", "Debla of the Lights", 35.0f, 42, 0xFFFFE88Au},
    {"taranto", "Taranto to My Sister", 30.0f, 36, 0xFF6CD2FFu},
    {"tiento", "Tiento Thorned Hairs", 40.0f, 210, 0xFFF2C14Eu},
};

struct BeadDef {
    const char* name;
    const char* desc;
};

static constexpr BeadDef BEADS[4] = {
    {"BEAD OF CRIMSON WAX", "+25 Max HP & +1 Bile Flask"},
    {"BEAD OF GILDED INCENSE", "+30% Fervour Gain & +15% Prayer Power"},
    {"BEAD OF TEMPERED THORNS", "+18% Weapon & Riposte Damage"},
    {"BEAD OF SHATTERED BELL", "+30% Boss Stagger / Poise Damage"},
};

struct BossTheme {
    uint32_t bgTop, bgBottom, accent, rayRgb;
};

struct BossDef {
    const char* id;
    const char* name;
    const char* epithet;
    const char* arenaName;
    const char* spriteKey;
    float maxHp, maxPoise, w, h, speed;
    bool flying;
    float hoverY;
    BossTheme theme;
    int moveCount;
    int moves[5]; // indices into MoveId enum
};

enum MoveId {
    MV_NONE = 0,
    MV_BELL_SLAM, MV_CHAIN_SWEEP, MV_EMBER_RAIN, MV_FURNACE_LEAP,
    MV_TRIPLE_DASH, MV_BLOOD_WHEEL, MV_CEILING_PLUNGE, MV_MIRAGE_FLURRY,
    MV_JUDGEMENT_PILLARS, MV_SKULL_BARRAGE, MV_THORN_ERUPTION, MV_CROSS_NOVA,
    MV_IRON_CHARGE, MV_SPIKE_QUAKE, MV_GAUNTLET_CRUSH, MV_MOLTEN_BARRAGE,
    MV_FEATHER_FAN, MV_SPEAR_RAIN, MV_SWOOP_DIVE, MV_ECLIPSE_JUDGMENT,
    MV_CELESTIAL_CLEAVE, MV_BLINK_THRUST, MV_SANCTUM_PILLARS, MV_RADIANT_NOVA, MV_ASCENDED_FRACTURE
};

static constexpr BossDef BOSS_ROSTER[6] = {
    {"facilis", "FACILIS, THE IRON CENSER-BEARER", "Warden of the Cathedral Bell", "Cathedral of the Tolling Bell",
     "boss_facilis", 560, 120, 92, 118, 195, false, FLOOR_Y, {0xFF160D14u, 0xFF2D151Bu, 0xFFF08A24u, 0x22F09434u},
     4, {MV_BELL_SLAM, MV_CHAIN_SWEEP, MV_EMBER_RAIN, MV_FURNACE_LEAP, MV_NONE}},
    {"carmina", "SOROR CARMINA, THE WEEPING BLADE", "First Matriarch of the Blood Choir", "Choir of Endless Thorns",
     "boss_carmina", 640, 110, 72, 112, 320, false, FLOOR_Y, {0xFF1C070Du, 0xFF3C0B17u, 0xFFE03448u, 0x26DA263Eu},
     4, {MV_TRIPLE_DASH, MV_BLOOD_WHEEL, MV_CEILING_PLUNGE, MV_MIRAGE_FLURRY, MV_NONE}},
    {"malacor", "ARZOBISPO MALACOR, VOICE OF ASH", "Speaker of the Ossuary Litany", "The Sunken Nave",
     "boss_malacor", 700, 115, 84, 114, 240, true, 505.0f, {0xFF120A1Cu, 0xFF281538u, 0xFFB672E8u, 0x24B672E8u},
     4, {MV_JUDGEMENT_PILLARS, MV_SKULL_BARRAGE, MV_THORN_ERUPTION, MV_CROSS_NOVA, MV_NONE}},
    {"custodio", "EL CUSTODIO DE HIERRO", "The Living Iron Maiden", "Ossuary Vault of Penance",
     "boss_custodio", 780, 150, 104, 124, 215, false, FLOOR_Y, {0xFF111015u, 0xFF2B1E1Cu, 0xFFD87038u, 0x22E87034u},
     4, {MV_IRON_CHARGE, MV_SPIKE_QUAKE, MV_GAUNTLET_CRUSH, MV_MOLTEN_BARRAGE, MV_NONE}},
    {"seraphina", "SERAPHINA, THE SIX-WINGED PENANCE", "Blind Herald of the Crimson Eclipse", "Bell Tower Summit",
     "boss_seraphina", 840, 130, 94, 116, 295, true, 485.0f, {0xFF190B12u, 0xFF3C1B1Du, 0xFFF5C258u, 0x28FFD070u},
     4, {MV_FEATHER_FAN, MV_SPEAR_RAIN, MV_SWOOP_DIVE, MV_ECLIPSE_JUDGMENT, MV_NONE}},
    {"miracle", "INCARNATE MIRACLE, THE GOLDEN HEART", "The Second Psalm Made Flesh", "The High Altar of Custodia",
     "boss_miracle", 980, 155, 96, 124, 310, true, 510.0f, {0xFF171009u, 0xFF3A240Eu, 0xFFFFD86Bu, 0x2CFFE082u},
     5, {MV_CELESTIAL_CLEAVE, MV_BLINK_THRUST, MV_SANCTUM_PILLARS, MV_RADIANT_NOVA, MV_ASCENDED_FRACTURE}},
};

#ifdef PS_DASH
#undef PS_DASH
#endif
#ifdef BS_SOLID
#undef BS_SOLID
#endif
enum PlayerState { PS_IDLE, PS_RUN, PS_JUMP, PS_FALL, PS_WALL, PS_DASH, PS_ATTACK, PS_DIVE, PS_PARRY, PS_HEAL, PS_HURT, PS_DEAD };
enum BossState { BS_INTRO, BS_IDLE, BS_TELEGRAPH, BS_ACTIVE, BS_RECOVER, BS_STAGGERED, BS_PHASE_SHIFT, BS_DEAD };
enum Outcome { OUT_ONGOING, OUT_VICTORY, OUT_DEFEAT, OUT_TIMEOUT };

enum SimEventType {
    EV_SWING, EV_BOSS_HIT, EV_PARRY, EV_EXECUTION, EV_STAGGER, EV_PHASE2,
    EV_PLAYER_HIT, EV_HEAL, EV_PRAYER, EV_DASH, EV_LIGHTNING, EV_FIRE_BURST,
    EV_DIVE_SLAM, EV_SHOCKWAVE, EV_TELEPORT, EV_TELEGRAPH, EV_BLOOD_PACT,
    EV_IGNITE, EV_VICTORY, EV_DEFEAT, EV_WALL_CRASH
};

struct SimEvent {
    int tick = 0;
    SimEventType type = EV_SWING;
    float x = 0, y = 0;
    int value = 0;
    int facing = 1;
    int weaponIdx = 1;
    bool flag = false;
    uint32_t color = 0xFFFFFFFFu;
};

struct InputState {
    bool left = false, right = false, up = false, down = false;
    bool jumpPressed = false, jumpHeld = false;
    bool dashPressed = false, attackPressed = false, parryPressed = false;
    bool healPressed = false, prayerPressed = false, specialPressed = false, executePressed = false;
    int weaponSelect = -1;
    int weaponCycle = 0;
    int prayerCycle = 0;
};

struct Afterimage {
    float x, y;
    int facing;
    float alpha;
};

struct Projectile {
    const char* spriteKey;
    float x, y, vx, vy, damage, radius;
    bool gravity, homing;
    int life;
};

struct Shockwave {
    float x, y, dir, speed, damage, w, h;
    uint32_t color;
    int life;
};

struct Hazard {
    bool isBeam; // true=beam, false=spike
    float x, y, w, h, damage;
    int warnTicks, maxWarnTicks, activeTicks;
    uint32_t color;
    bool hitDone;
};

struct ActivePrayer {
    int prayerIdx;
    float x, y;
    float lastBoltX;
    int timer, maxTimer;
    uint32_t color;
};

struct ActiveHitbox {
    bool valid = false;
    float x = 0, y = 0, w = 0, h = 0, damage = 0, knockback = 0;
    bool parryable = false;
};

struct Player {
    float x = ARENA_W * 0.22f, y = FLOOR_Y, vx = 0, vy = 0;
    float w = 36.0f, h = 60.0f;
    int facing = 1;
    bool onGround = true;
    int onWall = 0;
    int coyoteTimer = 7, jumpBuffer = 0, jumpsLeft = 2;
    bool airDashReady = true;
    int dropThroughTimer = 0;

    float hp = 120, maxHp = 120, fervour = 35, maxFervour = 100;
    int flasks = 4, maxFlasks = 4;
    int weaponIdx = 1, prayerIdx = 0;

    bool veredictoIgnited = false;
    float ruegoBloodGauge = 0;
    int ruegoBloodPactTimer = 0;
    int sarmientoHits = 0;

    PlayerState state = PS_IDLE;
    int attackTimer = 0, attackDuration = 0, attackCombo = 0;
    bool attackHitDone = false;
    float diveStartY = 0;
    int dashTimer = 0, dashCooldown = 0;
    int parryTimer = 0, parryCooldown = 0;
    int healTimer = 0, invulnTimer = 0, tientoTimer = 0, hurtTimer = 0, flashTimer = 0;
    std::vector<Afterimage> afterimages;

    int damageDealt = 0, damageTaken = 0, parriesLanded = 0, executionsLanded = 0, hitsTaken = 0;
    int comboCount = 0, maxCombo = 0, comboDecay = 0, animTick = 0;
};

struct Boss {
    int defIndex = 0;
    float x = ARENA_W * 0.76f, y = FLOOR_Y, vx = 0, vy = 0;
    float w = 92, h = 118;
    int facing = -1;
    float hp = 560, maxHp = 560, poise = 0, maxPoise = 120;
    int phase = 1;
    bool flying = false;
    float hoverY = FLOOR_Y;
    BossState state = BS_INTRO;
    int stateTimer = 48;
    MoveId moveId = MV_NONE, lastMoveId = MV_NONE;
    int moveStep = 0;
    int activeSpec = 20, recoverSpec = 24;
    bool parryable = false, parriedThisMove = false, hitPlayerThisSwing = false, landed = false;
    int flashTimer = 0, animTick = 0;
    ActiveHitbox hitbox;
};

inline bool aabbOverlap(float ax, float ay, float aw, float ah, float bx, float by, float bw, float bh) {
    return (ax - aw * 0.5f < bx + bw * 0.5f) && (ax + aw * 0.5f > bx - bw * 0.5f) && (ay - ah < by) && (ay > by - bh);
}

inline bool rectCenterOverlap(float ax, float ay, float aw, float ah, float bx, float by, float bw, float bh) {
    return (std::fabs(ax - bx) < (aw + bw) * 0.5f) && (std::fabs(ay - by) < (ah + bh) * 0.5f);
}

struct GameSim {
    int bossIndex = 0;
    uint32_t seed = 1337;
    uint32_t beadMask = 0; // bit 0..3 for BEADS[0..3]
    int maxTicks = 60 * 180;
    SeededRng rng;

    int tick = 0, hitstop = 0;
    float cameraShake = 0;
    Outcome outcome = OUT_ONGOING;
    int lastActionId = 0;

    Player player;
    Boss boss;
    std::vector<Projectile> projectiles;
    std::vector<Shockwave> shockwaves;
    std::vector<Hazard> hazards;
    std::vector<ActivePrayer> prayersActive;
    std::vector<SimEvent> events;
    std::vector<SimEvent> timelineEvents;

    GameSim(int bIdx = 0, uint32_t s = 1337, uint32_t beads = 0, int maxT = 60 * 180) {
        reset(bIdx, s, beads, maxT);
    }

    void reset(int bIdx, uint32_t s, uint32_t beads = 0, int maxT = 60 * 180) {
        bossIndex = ((bIdx % 6) + 6) % 6;
        seed = s;
        beadMask = beads;
        maxTicks = maxT;
        rng = SeededRng(seed);

        tick = 0; hitstop = 0; cameraShake = 0; outcome = OUT_ONGOING; lastActionId = 0;
        projectiles.clear(); shockwaves.clear(); hazards.clear(); prayersActive.clear();
        events.clear(); timelineEvents.clear();

        player = Player{};
        if (beadMask & 1u) { player.maxHp = 145.0f; player.hp = 145.0f; player.maxFlasks = 5; player.flasks = 5; }

        const auto& d = BOSS_ROSTER[bossIndex];
        boss = Boss{};
        boss.defIndex = bossIndex;
        boss.x = ARENA_W * 0.76f;
        boss.y = d.flying ? d.hoverY : FLOOR_Y;
        boss.w = d.w; boss.h = d.h;
        boss.hp = boss.maxHp = d.maxHp;
        boss.maxPoise = d.maxPoise;
        boss.flying = d.flying;
        boss.hoverY = d.hoverY;
        boss.state = BS_INTRO;
        boss.stateTimer = 48;
    }

    float dmgMult() const { return (beadMask & 4u) ? 1.18f : 1.0f; }
    float fervourMult() const { return (beadMask & 2u) ? 1.30f : 1.0f; }
    float prayerMult() const { return (beadMask & 2u) ? 1.15f : 1.0f; }
    float poiseMult() const { return (beadMask & 8u) ? 1.30f : 1.0f; }

    void pushEvent(SimEventType t, float x, float y, int val = 0, int facing = 1, int wIdx = 1, bool flag = false, uint32_t col = 0xFFFFFFFFu) {
        SimEvent ev{tick, t, x, y, val, facing, wIdx, flag, col};
        events.push_back(ev);
        if (t == EV_PARRY || t == EV_PHASE2 || t == EV_STAGGER || t == EV_EXECUTION || t == EV_HEAL || t == EV_PRAYER || t == EV_VICTORY || t == EV_DEFEAT) {
            timelineEvents.push_back(ev);
        }
    }

    void spawnProjectile(const char* key, float x, float y, float vx, float vy, float dmg, float rad, bool grav = false, bool homing = false) {
        if (projectiles.size() >= 48) return;
        projectiles.push_back(Projectile{key, x, y, vx, vy, dmg, rad, grav, homing, 240});
    }

    void spawnShockwave(float x, float y, float dir, float spd, float dmg, uint32_t col) {
        if (shockwaves.size() >= 16) return;
        shockwaves.push_back(Shockwave{x, y, dir, spd, dmg, 38.0f, 46.0f, col, 75});
    }

    void spawnHazard(bool isBeam, float x, float y, float w, float h, int warn, int active, float dmg, uint32_t col) {
        if (hazards.size() >= 20) return;
        hazards.push_back(Hazard{isBeam, x, y, w, h, dmg, warn, warn, active, col, false});
    }

    InputState actionToInput(int actionId) const {
        InputState inp;
        int bossDir = boss.x >= player.x ? 1 : -1;
        switch (actionId) {
            case 1: inp.left = true; break;
            case 2: inp.right = true; break;
            case 3: inp.jumpPressed = inp.jumpHeld = true; break;
            case 4: inp.left = inp.jumpPressed = inp.jumpHeld = true; break;
            case 5: inp.right = inp.jumpPressed = inp.jumpHeld = true; break;
            case 6: inp.left = inp.dashPressed = true; break;
            case 7: inp.right = inp.dashPressed = true; break;
            case 8: inp.attackPressed = true; break;
            case 9: inp.left = inp.attackPressed = true; break;
            case 10: inp.right = inp.attackPressed = true; break;
            case 11: inp.down = inp.attackPressed = true; break;
            case 12: inp.parryPressed = true; break;
            case 13: inp.healPressed = true; break;
            case 14: inp.prayerPressed = true; break;
            case 15: inp.specialPressed = true; break;
            case 16: inp.weaponCycle = 1; break;
            case 17: if (bossDir < 0) inp.left = true; else inp.right = true; inp.executePressed = true; break;
            default: break;
        }
        return inp;
    }

    std::array<uint8_t, NUM_RL_ACTIONS> getLegalActionMask() const {
        std::array<uint8_t, NUM_RL_ACTIONS> m;
        m.fill(1);
        if (player.state == PS_DEAD || outcome != OUT_ONGOING) { m.fill(0); return m; }
        if (player.coyoteTimer <= 0 && player.jumpsLeft <= 0 && player.onWall == 0) { m[3] = m[4] = m[5] = 0; }
        if (player.dashCooldown > 0 || (!player.onGround && !player.airDashReady)) { m[6] = m[7] = 0; }
        if (player.onGround || player.weaponIdx != 1) m[11] = 0;
        if (player.parryCooldown > 0) m[12] = 0;
        if (!player.onGround || player.flasks <= 0 || player.hp >= player.maxHp) m[13] = 0;
        if (player.fervour < PRAYERS[player.prayerIdx].cost) m[14] = 0;
        if (player.weaponIdx == 0 && !player.veredictoIgnited && player.fervour < 10.0f) m[15] = 0;
        if (player.weaponIdx == 1 && (player.ruegoBloodGauge < 60.0f || player.ruegoBloodPactTimer > 0)) m[15] = 0;
        if (player.weaponIdx == 2 && player.fervour < 15.0f) m[15] = 0;
        if (boss.state != BS_STAGGERED || std::hypot(boss.x - player.x, (boss.y - 50.0f) - (player.y - 30.0f)) >= 165.0f) m[17] = 0;
        return m;
    }

    void stepAction(int actionId) {
        lastActionId = actionId;
        step(actionToInput(actionId));
    }

    void step(const InputState& inp) {
        events.clear();
        if (outcome != OUT_ONGOING) return;
        tick++;
        if (cameraShake > 0.0f) cameraShake = std::max(0.0f, cameraShake * 0.84f - 0.15f);
        if (hitstop > 0) { hitstop--; return; }

        stepPlayer(inp);
        stepBoss();
        stepPrayers();
        stepProjectiles();
        stepShockwaves();
        stepHazards();
        resolveCombat();

        if (boss.hp <= 0.0f && boss.state != BS_DEAD) {
            boss.hp = 0; boss.state = BS_DEAD; outcome = OUT_VICTORY; hitstop = 14; cameraShake = 18;
            pushEvent(EV_VICTORY, boss.x, boss.y - 60, tick);
        } else if (player.hp <= 0.0f && player.state != PS_DEAD) {
            player.hp = 0; player.state = PS_DEAD; outcome = OUT_DEFEAT; hitstop = 10; cameraShake = 14;
            pushEvent(EV_DEFEAT, player.x, player.y - 30, tick);
        } else if (tick >= maxTicks) {
            outcome = OUT_TIMEOUT;
        }
    }

    uint32_t computeStateHash() const {
        float vals[] = {
            float(tick), player.x, player.y, player.vx, player.vy, player.hp, player.fervour, float(player.flasks),
            float(player.weaponIdx), float(player.sarmientoHits), boss.x, boss.y, boss.vx, boss.vy, boss.hp,
            boss.poise, float(boss.phase), float(boss.stateTimer), float(projectiles.size()), float(shockwaves.size()), float(hazards.size())
        };
        uint32_t h = 0x811C9DC5u;
        for (float f : vals) {
            int32_t v = int32_t(std::lround(f * 100.0f));
            for (int b = 0; b < 4; b++) {
                h ^= uint8_t((uint32_t(v) >> (b * 8)) & 0xFFu);
                h *= 0x01000193u;
            }
        }
        return h;
    }

private:
    void integratePlayerPhysics(const InputState& inp) {
        auto& p = player;
        float prevY = p.y;
        if (p.state != PS_DASH) {
            p.vy += 1680.0f * DT;
            float maxF = (p.onWall != 0 && p.vy > 0.0f) ? 170.0f : 820.0f;
            if (p.vy > maxF) p.vy = maxF;
        }
        p.x += p.vx * DT;
        p.y += p.vy * DT;

        p.onWall = 0;
        float halfW = p.w * 0.5f;
        if (p.x <= LEFT_WALL + halfW) {
            p.x = LEFT_WALL + halfW;
            if (!p.onGround && inp.left) p.onWall = -1;
            if (p.vx < 0.0f) p.vx = 0.0f;
        } else if (p.x >= RIGHT_WALL - halfW) {
            p.x = RIGHT_WALL - halfW;
            if (!p.onGround && inp.right) p.onWall = 1;
            if (p.vx > 0.0f) p.vx = 0.0f;
        }
        if (p.y - p.h < CEILING_Y) { p.y = CEILING_Y + p.h; if (p.vy < 0) p.vy = 0; }

        p.onGround = false;
        if (p.vy >= 0.0f && p.dropThroughTimer <= 0) {
            for (const auto& pl : PLATFORMS) {
                if (p.x + halfW * 0.7f > pl.x && p.x - halfW * 0.7f < pl.x + pl.w && prevY <= pl.y + 4.0f && p.y >= pl.y) {
                    p.y = pl.y; p.vy = 0.0f; p.onGround = true; break;
                }
            }
        }
        if (p.y >= FLOOR_Y) { p.y = FLOOR_Y; p.vy = 0.0f; p.onGround = true; }
        if (p.onGround) { p.coyoteTimer = 7; p.jumpsLeft = 2; p.airDashReady = true; }
        else if (p.coyoteTimer > 0) p.coyoteTimer--;
    }

    void damageBoss(float rawDmg, float poiseDmg, bool isExecution) {
        if (boss.state == BS_DEAD) return;
        int dmg = std::max(1, int(std::lround(rawDmg * (boss.state == BS_STAGGERED && !isExecution ? 1.55f : 1.0f))));
        boss.hp = std::max(0.0f, boss.hp - float(dmg));
        boss.flashTimer = 6;
        player.damageDealt += dmg;
        pushEvent(EV_BOSS_HIT, boss.x, boss.y - boss.h * 0.55f, dmg, 1, player.weaponIdx);

        if (poiseDmg > 0.0f && boss.state != BS_STAGGERED && boss.state != BS_PHASE_SHIFT && boss.hp > 0.0f) {
            boss.poise = std::min(boss.maxPoise, boss.poise + poiseDmg);
            if (boss.poise >= boss.maxPoise) {
                boss.state = BS_STAGGERED; boss.stateTimer = 170; boss.parryable = false; boss.vx = 0;
                hitstop = std::max(hitstop, 8); cameraShake = std::max(cameraShake, 12.0f);
                pushEvent(EV_STAGGER, boss.x, boss.y - boss.h * 0.6f);
            }
        }
    }

    void damagePlayer(float dmg, float kbX, bool parryable) {
        auto& p = player;
        if (p.state == PS_DEAD) return;
        if (p.state == PS_PARRY && parryable) {
            p.parriesLanded++;
            p.invulnTimer = std::max(p.invulnTimer, 22);
            p.parryTimer = 0; p.parryCooldown = 8;
            p.state = p.onGround ? PS_IDLE : PS_FALL;
            p.fervour = std::min(p.maxFervour, p.fervour + 32.0f * fervourMult());
            p.ruegoBloodGauge = std::min(100.0f, p.ruegoBloodGauge + 26.0f);
            int rDmg = int(std::lround(72.0f * dmgMult()));
            damageBoss(float(rDmg), 42.0f * poiseMult(), false);
            if (boss.state != BS_STAGGERED && boss.state != BS_DEAD && boss.state != BS_PHASE_SHIFT) {
                boss.state = BS_RECOVER; boss.stateTimer = 46; boss.vx = -boss.facing * 180.0f; boss.parriedThisMove = true;
            }
            hitstop = 11; cameraShake = 14.0f;
            pushEvent(EV_PARRY, p.x + p.facing * 26.0f, p.y - 38.0f, rDmg);
            return;
        }
        if (p.invulnTimer > 0 || p.tientoTimer > 0) return;

        p.hp = std::max(0.0f, p.hp - dmg);
        p.damageTaken += int(dmg);
        p.hitsTaken++;
        p.sarmientoHits = 0;
        p.comboCount = 0;
        p.invulnTimer = 48; p.hurtTimer = 14; p.flashTimer = 12;
        p.state = PS_HURT; p.attackTimer = 0; p.healTimer = 0;
        p.vx = std::clamp(kbX != 0.0f ? kbX : -p.facing * 260.0f, -380.0f, 380.0f);
        p.vy = -240.0f;
        hitstop = 6; cameraShake = std::max(cameraShake, 10.0f);
        pushEvent(EV_PLAYER_HIT, p.x, p.y - 34.0f, int(dmg));
    }

    void checkPlayerMeleeHit(const WeaponDef& w) {
        if (boss.state == BS_DEAD) return;
        float hx = player.x + player.facing * (w.reachX * 0.54f);
        float hy = player.y - player.h * 0.52f;
        float ry = w.reachY * (player.onGround ? 1.0f : 1.28f);
        float bCy = boss.y - boss.h * 0.5f;
        if (!rectCenterOverlap(hx, hy, w.reachX, ry, boss.x, bCy, boss.w, boss.h)) return;

        player.attackHitDone = true;
        float dmg = w.damage * dmgMult();
        float poise = w.poiseDamage * poiseMult();

        if (player.weaponIdx == 0 && player.veredictoIgnited) {
            if (player.fervour >= 4.0f) {
                player.fervour -= 4.0f;
                dmg += 18.0f * dmgMult();
                poise += 10.0f;
                pushEvent(EV_FIRE_BURST, boss.x, bCy);
            } else {
                player.veredictoIgnited = false;
            }
        } else if (player.weaponIdx == 1) {
            player.ruegoBloodGauge = std::min(100.0f, player.ruegoBloodGauge + 12.0f);
            if (player.ruegoBloodPactTimer > 0) {
                dmg *= 1.38f;
                player.hp = std::min(player.maxHp, player.hp + 3.0f);
            }
        } else if (player.weaponIdx == 2) {
            player.sarmientoHits = std::min(9, player.sarmientoHits + 1);
            int tier = player.sarmientoHits / 3;
            static constexpr float mults[4] = {1.0f, 1.30f, 1.65f, 2.05f};
            dmg *= mults[tier];
            if (tier > 0) pushEvent(EV_LIGHTNING, boss.x, bCy, tier);
        }

        damageBoss(dmg, poise, false);
        player.fervour = std::min(player.maxFervour, player.fervour + w.fervourGain * fervourMult());
        player.comboCount++;
        player.maxCombo = std::max(player.maxCombo, player.comboCount);
        player.comboDecay = 150;
        hitstop = std::max(hitstop, w.hitstop);
        cameraShake = std::max(cameraShake, player.weaponIdx == 0 ? 8.0f : 4.0f);
    }

    void stepPlayer(const InputState& inp) {
        auto& p = player;
        p.animTick++;
        if (p.invulnTimer > 0) p.invulnTimer--;
        if (p.tientoTimer > 0) p.tientoTimer--;
        if (p.flashTimer > 0) p.flashTimer--;
        if (p.dashCooldown > 0) p.dashCooldown--;
        if (p.parryCooldown > 0) p.parryCooldown--;
        if (p.dropThroughTimer > 0) p.dropThroughTimer--;
        if (p.hurtTimer > 0) p.hurtTimer--;
        if (p.comboDecay > 0 && --p.comboDecay == 0) p.comboCount = 0;
        if (p.ruegoBloodPactTimer > 0) {
            p.ruegoBloodPactTimer--;
            p.ruegoBloodGauge = std::max(0.0f, (float(p.ruegoBloodPactTimer) / 420.0f) * 100.0f);
        }
        for (int i = int(p.afterimages.size()) - 1; i >= 0; i--) {
            p.afterimages[i].alpha -= 0.12f;
            if (p.afterimages[i].alpha <= 0.0f) p.afterimages.erase(p.afterimages.begin() + i);
        }

        if (p.state != PS_DEAD && p.state != PS_HEAL) {
            if (inp.weaponSelect >= 0 && inp.weaponSelect < 3) p.weaponIdx = inp.weaponSelect;
            else if (inp.weaponCycle != 0) p.weaponIdx = (p.weaponIdx + inp.weaponCycle + 3) % 3;
            if (inp.prayerCycle) p.prayerIdx = (p.prayerIdx + 1) % 3;
        }
        const auto& weap = WEAPONS[p.weaponIdx];

        if (inp.jumpPressed) p.jumpBuffer = 8;
        else if (p.jumpBuffer > 0) p.jumpBuffer--;

        // Weapon Special [C]
        if (inp.specialPressed && p.state != PS_DEAD && p.state != PS_HEAL) {
            if (p.weaponIdx == 0) {
                if (!p.veredictoIgnited && p.fervour >= 10.0f) { p.veredictoIgnited = true; pushEvent(EV_IGNITE, p.x, p.y - 34); }
                else p.veredictoIgnited = false;
            } else if (p.weaponIdx == 1 && p.ruegoBloodGauge >= 60.0f && p.ruegoBloodPactTimer <= 0) {
                p.ruegoBloodPactTimer = 420; cameraShake = std::max(cameraShake, 6.0f);
                pushEvent(EV_BLOOD_PACT, p.x, p.y - 34);
            } else if (p.weaponIdx == 2 && p.fervour >= 15.0f) {
                p.fervour -= 15.0f; p.sarmientoHits = std::min(9, p.sarmientoHits + 3);
                pushEvent(EV_LIGHTNING, p.x, p.y - 34, p.sarmientoHits / 3);
            }
        }

        // Execution on Staggered Boss
        if ((inp.executePressed || (inp.attackPressed && boss.state == BS_STAGGERED)) &&
            boss.state == BS_STAGGERED && std::hypot(boss.x - p.x, (boss.y - 50.0f) - (p.y - 30.0f)) < 165.0f &&
            p.state != PS_DEAD && p.state != PS_HEAL) {
            int dmg = int(std::lround(125.0f * dmgMult()));
            damageBoss(float(dmg), 0.0f, true);
            p.fervour = std::min(p.maxFervour, p.fervour + 28.0f * fervourMult());
            p.executionsLanded++;
            p.invulnTimer = std::max(p.invulnTimer, 24);
            boss.state = BS_RECOVER; boss.stateTimer = 26; boss.poise = 0;
            hitstop = 12; cameraShake = 16.0f;
            pushEvent(EV_EXECUTION, boss.x, boss.y - 60.0f, dmg);
            return;
        }

        // Prayer [R]
        const auto& pr = PRAYERS[p.prayerIdx];
        if (inp.prayerPressed && p.fervour >= pr.cost && p.state != PS_DEAD && p.state != PS_HEAL && p.state != PS_HURT) {
            p.fervour -= pr.cost;
            if (p.prayerIdx == 2) p.tientoTimer = pr.duration;
            else prayersActive.push_back(ActivePrayer{p.prayerIdx, boss.x, FLOOR_Y, boss.x, pr.duration, pr.duration, pr.color});
            cameraShake = std::max(cameraShake, 7.0f);
            pushEvent(EV_PRAYER, p.x, p.y - 40.0f, p.prayerIdx);
        }

        // Heal [H]
        if (inp.healPressed && p.flasks > 0 && p.hp < p.maxHp && p.onGround &&
            p.state != PS_HEAL && p.state != PS_DASH && p.state != PS_HURT && p.state != PS_DEAD) {
            p.state = PS_HEAL; p.healTimer = 20; p.vx *= 0.25f; return;
        }
        if (p.state == PS_HEAL) {
            p.vx *= 0.8f; p.healTimer--;
            if (p.healTimer == 4) {
                p.flasks--;
                float amt = std::min(p.maxHp - p.hp, 48.0f);
                p.hp += amt;
                pushEvent(EV_HEAL, p.x, p.y - 36.0f, int(amt));
            }
            if (p.healTimer <= 0) p.state = PS_IDLE;
            integratePlayerPhysics(inp);
            return;
        }

        // Parry [F]
        bool inRec = (p.state == PS_ATTACK && p.attackTimer <= weap.recovery);
        if (inp.parryPressed && p.parryCooldown <= 0 &&
            (p.state == PS_IDLE || p.state == PS_RUN || p.state == PS_JUMP || p.state == PS_FALL || inRec)) {
            p.state = PS_PARRY; p.parryTimer = weap.parryWindow; p.parryCooldown = 30; p.vx *= 0.3f;
        }
        if (p.state == PS_PARRY) {
            p.vx *= 0.85f; p.parryTimer--;
            if (p.parryTimer <= 0) p.state = p.onGround ? PS_IDLE : PS_FALL;
            integratePlayerPhysics(inp);
            return;
        }

        // Shadow Dash [Shift]
        if (inp.dashPressed && p.dashCooldown <= 0 && (p.onGround || p.airDashReady) && p.state != PS_DASH && p.state != PS_HURT) {
            if (inp.left) p.facing = -1; else if (inp.right) p.facing = 1;
            p.state = PS_DASH; p.dashTimer = 12; p.dashCooldown = 24;
            p.invulnTimer = std::max(p.invulnTimer, 15);
            if (!p.onGround) p.airDashReady = false;
            p.vx = p.facing * 760.0f; p.vy = 0; p.attackTimer = 0;
            pushEvent(EV_DASH, p.x, p.y - 30.0f, 0, p.facing);
        }
        if (p.state == PS_DASH) {
            if (p.dashTimer % 3 == 0) p.afterimages.push_back(Afterimage{p.x, p.y, p.facing, 0.72f});
            p.vx = p.facing * 760.0f; p.vy = 0; p.dashTimer--;
            if (p.dashTimer <= 0) { p.vx = p.facing * 224.0f; p.state = p.onGround ? PS_IDLE : PS_FALL; }
            integratePlayerPhysics(inp);
            return;
        }

        // Ruego Dive Slam [Down + Attack in air]
        if (inp.attackPressed && inp.down && !p.onGround && p.weaponIdx == 1 && p.state != PS_DIVE && p.state != PS_HURT) {
            p.state = PS_DIVE; p.diveStartY = p.y; p.vx *= 0.2f; p.vy = 780.0f; p.attackHitDone = false;
        }
        if (p.state == PS_DIVE) {
            p.vy = 840.0f; p.dropThroughTimer = std::max(p.dropThroughTimer, 4); p.invulnTimer = std::max(p.invulnTimer, 4);
            p.afterimages.push_back(Afterimage{p.x, p.y, p.facing, 0.65f});
            integratePlayerPhysics(inp);
            if (p.onGround) {
                float dropH = std::max(0.0f, p.y - p.diveStartY);
                int slamDmg = int(std::lround((42.0f + dropH * 0.14f) * dmgMult()));
                cameraShake = std::max(cameraShake, 12.0f);
                pushEvent(EV_DIVE_SLAM, p.x, p.y, slamDmg);
                if (std::fabs(boss.x - p.x) < 175.0f && std::fabs(boss.y - p.y) < 150.0f) {
                    damageBoss(float(slamDmg), 28.0f * poiseMult(), false);
                    p.fervour = std::min(p.maxFervour, p.fervour + 14.0f * fervourMult());
                    p.ruegoBloodGauge = std::min(100.0f, p.ruegoBloodGauge + 18.0f);
                    hitstop = 7;
                }
                p.state = PS_IDLE;
            }
            return;
        }

        // Melee Attack Start
        if (inp.attackPressed && p.state != PS_ATTACK && p.state != PS_HURT && p.state != PS_DEAD) {
            if (inp.left) p.facing = -1; else if (inp.right) p.facing = 1;
            p.state = PS_ATTACK;
            p.attackDuration = weap.startup + weap.active + weap.recovery;
            p.attackTimer = p.attackDuration;
            p.attackCombo = (p.attackCombo + 1) % 3;
            p.attackHitDone = false;
            if (p.weaponIdx == 2) p.vx = p.facing * 260.0f;
            else if (p.onGround) p.vx = p.facing * 95.0f;
            pushEvent(EV_SWING, p.x + p.facing * 42.0f, p.y - 34.0f, p.sarmientoHits / 3, p.facing, p.weaponIdx, p.veredictoIgnited || p.ruegoBloodPactTimer > 0);
        }

        int moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        if (p.state != PS_HURT) {
            if (p.state != PS_ATTACK) {
                if (moveDir != 0) p.facing = moveDir;
                float acc = p.onGround ? 3400.0f : 2200.0f;
                if (moveDir != 0) p.vx = std::clamp(p.vx + moveDir * acc * DT, -345.0f, 345.0f);
                else if (p.onGround) {
                    float fr = 2900.0f * DT;
                    if (std::fabs(p.vx) <= fr) p.vx = 0; else p.vx -= (p.vx > 0 ? fr : -fr);
                } else p.vx *= 0.94f;
            } else {
                if (!p.onGround && moveDir != 0) p.vx = std::clamp(p.vx + moveDir * 990.0f * DT, -293.0f, 293.0f);
                else p.vx *= 0.84f;
            }
        }

        if (inp.down && inp.jumpPressed && p.onGround && p.y < FLOOR_Y - 4.0f) {
            p.dropThroughTimer = 14; p.onGround = false; p.y += 4.0f; p.jumpBuffer = 0;
        }
        if (p.jumpBuffer > 0 && p.state != PS_HURT) {
            if (p.onGround || (p.coyoteTimer > 0 && p.onWall == 0)) {
                p.vy = -640.0f; p.onGround = false; p.coyoteTimer = 0; p.jumpBuffer = 0; p.jumpsLeft = 1;
            } else if (p.onWall != 0) {
                p.vx = -p.onWall * 430.0f; p.vy = -610.0f; p.facing = -p.onWall;
                p.onWall = 0; p.coyoteTimer = 0; p.jumpBuffer = 0; p.jumpsLeft = 1; p.airDashReady = true;
            } else if (p.jumpsLeft > 0) {
                p.vy = -575.0f; p.jumpsLeft--; p.jumpBuffer = 0;
            }
        }
        if (!inp.jumpHeld && p.vy < -220.0f) p.vy *= 0.68f;

        if (p.state == PS_ATTACK) {
            p.attackTimer--;
            int el = p.attackDuration - p.attackTimer;
            if (el >= weap.startup && el < weap.startup + weap.active && !p.attackHitDone) checkPlayerMeleeHit(weap);
            if (p.attackTimer <= 0) p.state = p.onGround ? PS_IDLE : PS_FALL;
        }
        integratePlayerPhysics(inp);

        if (p.state != PS_ATTACK && p.state != PS_HURT && p.state != PS_DEAD) {
            if (p.onWall != 0 && !p.onGround && p.vy > 0.0f) p.state = PS_WALL;
            else if (!p.onGround) p.state = p.vy < 0.0f ? PS_JUMP : PS_FALL;
            else if (std::fabs(p.vx) > 25.0f) p.state = PS_RUN;
            else p.state = PS_IDLE;
        } else if (p.state == PS_HURT && p.hurtTimer <= 0) {
            p.state = p.onGround ? PS_IDLE : PS_FALL;
        }
    }

    void integrateBossPos() {
        boss.x += boss.vx * DT;
        boss.y += boss.vy * DT;
        float hw = boss.w * 0.5f;
        boss.x = std::clamp(boss.x, LEFT_WALL + hw, RIGHT_WALL - hw);
        if (boss.y > FLOOR_Y) { boss.y = FLOOR_Y; boss.vy = 0; }
        if (boss.y < CEILING_Y + boss.h) { boss.y = CEILING_Y + boss.h; if (boss.vy < 0) boss.vy = 0; }
    }

    void setupMoveSpec(MoveId m, int& tel, int& act, int& rec, bool& par) {
        float f = boss.phase == 2 ? 0.84f : 1.0f;
        auto sc = [&](int base) { return std::max(18, int(std::lround(base * f))); };
        par = false; tel = sc(30); act = 24; rec = sc(24);
        switch (m) {
            case MV_BELL_SLAM: tel = sc(34); act = 14; rec = sc(28); par = true; break;
            case MV_CHAIN_SWEEP: tel = sc(28); act = 18; rec = sc(24); par = true; break;
            case MV_EMBER_RAIN: tel = sc(30); act = 36; rec = sc(24); break;
            case MV_FURNACE_LEAP: tel = sc(26); act = 40; rec = sc(30); break;
            case MV_TRIPLE_DASH: tel = sc(24); act = 56; rec = sc(28); par = true; break;
            case MV_BLOOD_WHEEL: tel = sc(26); act = 20; rec = sc(22); break;
            case MV_CEILING_PLUNGE: tel = sc(28); act = 36; rec = sc(26); break;
            case MV_MIRAGE_FLURRY: tel = sc(24); act = 46; rec = sc(28); par = true; break;
            case MV_JUDGEMENT_PILLARS: tel = sc(34); act = 26; rec = sc(24); break;
            case MV_SKULL_BARRAGE: tel = sc(26); act = 32; rec = sc(22); break;
            case MV_THORN_ERUPTION: tel = sc(32); act = 26; rec = sc(24); break;
            case MV_CROSS_NOVA: tel = sc(28); act = 28; rec = sc(26); break;
            case MV_IRON_CHARGE: tel = sc(32); act = 44; rec = sc(32); par = true; break;
            case MV_SPIKE_QUAKE: tel = sc(32); act = 22; rec = sc(28); break;
            case MV_GAUNTLET_CRUSH: tel = sc(28); act = 14; rec = sc(26); par = true; break;
            case MV_MOLTEN_BARRAGE: tel = sc(26); act = 54; rec = sc(30); break;
            case MV_FEATHER_FAN: tel = sc(26); act = 24; rec = sc(20); break;
            case MV_SPEAR_RAIN: tel = sc(30); act = 34; rec = sc(24); break;
            case MV_SWOOP_DIVE: tel = sc(28); act = 34; rec = sc(24); par = true; break;
            case MV_ECLIPSE_JUDGMENT: tel = sc(32); act = 44; rec = sc(28); break;
            case MV_CELESTIAL_CLEAVE: tel = sc(26); act = 34; rec = sc(24); par = true; break;
            case MV_BLINK_THRUST: tel = sc(24); act = 22; rec = sc(22); par = true; break;
            case MV_SANCTUM_PILLARS: tel = sc(30); act = 30; rec = sc(22); break;
            case MV_RADIANT_NOVA: tel = sc(28); act = 26; rec = sc(24); break;
            case MV_ASCENDED_FRACTURE: tel = sc(26); act = 52; rec = sc(28); par = true; break;
            default: break;
        }
    }

    MoveId chooseBossMove(const BossDef& def) {
        std::vector<MoveId> pool;
        for (int i = 0; i < def.moveCount; i++) {
            MoveId m = MoveId(def.moves[i]);
            if (boss.phase == 1 && (m == MV_FURNACE_LEAP || m == MV_MIRAGE_FLURRY || m == MV_CROSS_NOVA || m == MV_MOLTEN_BARRAGE || m == MV_ECLIPSE_JUDGMENT || m == MV_ASCENDED_FRACTURE)) continue;
            if (m != boss.lastMoveId) pool.push_back(m);
        }
        if (pool.empty()) pool.push_back(MoveId(def.moves[0]));
        return pool[rng.rangeInt(0, int(pool.size()) - 1)];
    }

    void stepBoss() {
        auto& b = boss;
        const auto& def = BOSS_ROSTER[b.defIndex];
        b.animTick++;
        if (b.flashTimer > 0) b.flashTimer--;
        b.hitbox.valid = false;

        if (b.state == BS_DEAD) {
            b.vx *= 0.85f;
            if (!b.flying) { b.vy = std::min(b.vy + 1400.0f * DT, 700.0f); b.y = std::min(FLOOR_Y, b.y + b.vy * DT); }
            return;
        }
        if (b.phase == 1 && b.hp <= b.maxHp * 0.5f && b.state != BS_PHASE_SHIFT) {
            b.phase = 2; b.state = BS_PHASE_SHIFT; b.stateTimer = 54; b.vx = b.vy = 0; b.parryable = false;
            cameraShake = std::max(cameraShake, 16.0f);
            pushEvent(EV_PHASE2, b.x, b.y - b.h * 0.5f, b.defIndex);
            return;
        }
        if (b.state == BS_PHASE_SHIFT) {
            b.stateTimer--;
            if (b.stateTimer == 24) {
                spawnShockwave(b.x, FLOOR_Y, -1, 380, 14, def.theme.accent);
                spawnShockwave(b.x, FLOOR_Y, 1, 380, 14, def.theme.accent);
            }
            if (b.stateTimer <= 0) { b.state = BS_IDLE; b.stateTimer = 18; }
            return;
        }
        if (b.state == BS_INTRO) {
            b.facing = player.x < b.x ? -1 : 1;
            if (--b.stateTimer <= 0) { b.state = BS_IDLE; b.stateTimer = 22; }
            return;
        }
        if (b.state == BS_STAGGERED) {
            b.vx *= 0.82f; b.parryable = false;
            if (!b.flying) { b.vy = std::min(b.vy + 1500.0f * DT, 720.0f); b.y = std::min(FLOOR_Y, b.y + b.vy * DT); }
            else b.y += (FLOOR_Y - 40.0f - b.y) * 0.12f;
            if (--b.stateTimer <= 0) { b.poise = 0; b.state = BS_IDLE; b.stateTimer = 18; }
            return;
        }
        if (b.state == BS_IDLE) {
            b.facing = player.x < b.x ? -1 : 1;
            float dx = player.x - b.x;
            float desired = b.flying ? 175.0f : 145.0f;
            if (std::fabs(dx) > desired) b.vx = (dx > 0 ? 1.0f : -1.0f) * def.speed * (b.phase == 2 ? 1.18f : 1.0f);
            else if (b.flying && std::fabs(dx) < 68.0f) b.vx = (dx >= 0 ? -1.0f : 1.0f) * def.speed * 0.55f;
            else b.vx *= 0.8f;

            if (b.flying) b.vy = (b.hoverY + std::sin(b.animTick * 0.08f) * 22.0f - b.y) * 4.0f;
            else b.vy = std::min(b.vy + 1600.0f * DT, 760.0f);
            integrateBossPos();

            if (--b.stateTimer <= 0) {
                b.moveId = chooseBossMove(def);
                b.lastMoveId = b.moveId;
                int tel = 30;
                setupMoveSpec(b.moveId, tel, b.activeSpec, b.recoverSpec, b.parryable);
                b.state = BS_TELEGRAPH; b.stateTimer = tel; b.moveStep = 0;
                b.parriedThisMove = false; b.hitPlayerThisSwing = false; b.landed = false;

                if (b.moveId == MV_JUDGEMENT_PILLARS || b.moveId == MV_SANCTUM_PILLARS || b.moveId == MV_ECLIPSE_JUDGMENT) {
                    int cnt = b.phase == 2 ? 4 : 3;
                    spawnHazard(true, std::clamp(player.x, 140.0f, float(ARENA_W - 140)), FLOOR_Y, 54, FLOOR_Y - CEILING_Y, tel, 22, 24, def.theme.accent);
                    for (int i = 1; i < cnt; i++) {
                        float px = 150.0f + float((ARENA_W - 300) * i) / float(cnt) + rng.range(-50, 50);
                        spawnHazard(true, px, FLOOR_Y, 54, FLOOR_Y - CEILING_Y, tel, 22, 24, def.theme.accent);
                    }
                } else if (b.moveId == MV_THORN_ERUPTION || b.moveId == MV_SPIKE_QUAKE) {
                    int cnt = b.phase == 2 ? 5 : 4;
                    for (int i = 0; i < cnt; i++) {
                        float sx = 170.0f + float(i) * (float(ARENA_W - 340) / float(std::max(1, cnt - 1))) + rng.range(-30, 30);
                        spawnHazard(false, sx, FLOOR_Y, 46, 108, tel, 24, 22, 0xFFE03448u);
                    }
                } else if (b.moveId == MV_BLINK_THRUST) {
                    int side = player.x > ARENA_W * 0.5f ? -1 : 1;
                    b.x = std::clamp(player.x + side * 195.0f, LEFT_WALL + b.w * 0.5f, RIGHT_WALL - b.w * 0.5f);
                    b.y = FLOOR_Y - 8.0f; b.facing = player.x < b.x ? -1 : 1;
                    pushEvent(EV_TELEPORT, b.x, b.y - 50.0f, 0, 1, 1, false, def.theme.accent);
                }
                pushEvent(EV_TELEGRAPH, b.x, b.y - b.h * 0.7f, int(b.moveId), b.facing, 1, b.parryable);
            }
            return;
        }
        if (b.state == BS_TELEGRAPH) {
            b.vx *= 0.8f;
            if (!b.flying) b.vy = std::min(b.vy + 1600.0f * DT, 760.0f); else b.vy *= 0.85f;
            if (b.moveId != MV_IRON_CHARGE) b.facing = player.x < b.x ? -1 : 1;
            if (b.moveId == MV_CEILING_PLUNGE) {
                b.y += (160.0f - b.y) * 0.14f;
                b.x += (std::clamp(player.x, 140.0f, float(ARENA_W - 140)) - b.x) * 0.1f;
            }
            integrateBossPos();
            if (--b.stateTimer <= 0) {
                b.state = BS_ACTIVE; b.stateTimer = b.activeSpec; b.moveStep = 0; b.hitPlayerThisSwing = false;
                onBossMoveStart(def);
            }
            return;
        }
        if (b.state == BS_ACTIVE) {
            b.moveStep++;
            stepBossActive(def);
            integrateBossPos();
            if (--b.stateTimer <= 0 && b.state == BS_ACTIVE) {
                b.state = BS_RECOVER; b.stateTimer = b.recoverSpec; b.parryable = false; b.vx *= 0.4f;
            }
            return;
        }
        if (b.state == BS_RECOVER) {
            b.vx *= 0.82f;
            if (b.flying) b.vy = (b.hoverY - b.y) * 3.5f; else b.vy = std::min(b.vy + 1600.0f * DT, 760.0f);
            integrateBossPos();
            if (--b.stateTimer <= 0) { b.state = BS_IDLE; b.stateTimer = b.phase == 2 ? 16 : 26; }
        }
    }

    void onBossMoveStart(const BossDef& def) {
        auto& b = boss;
        switch (b.moveId) {
            case MV_BELL_SLAM: b.vx = b.facing * 220.0f; break;
            case MV_FURNACE_LEAP: b.vy = -680.0f; b.vx = std::clamp((player.x - b.x) * 1.9f, -460.0f, 460.0f); break;
            case MV_CEILING_PLUNGE: b.vx = 0; b.vy = 940.0f; break;
            case MV_IRON_CHARGE: b.vx = b.facing * (b.phase == 2 ? 690.0f : 580.0f); break;
            case MV_SWOOP_DIVE: b.facing = player.x < b.x ? -1 : 1; b.vx = b.facing * 560.0f; b.vy = 220.0f; break;
            case MV_BLINK_THRUST: b.vx = b.facing * 680.0f; break;
            case MV_CROSS_NOVA: {
                b.x = std::clamp(ARENA_W * 0.5f + rng.range(-180, 180), 220.0f, float(ARENA_W - 220));
                b.y = 320.0f;
                int n = b.phase == 2 ? 10 : 8;
                for (int i = 0; i < n; i++) {
                    float a = 6.2831853f * float(i) / float(n);
                    spawnProjectile("proj_holy_orb", b.x, b.y - 45, std::cos(a) * 310, std::sin(a) * 310, 18, 12);
                }
                pushEvent(EV_TELEPORT, b.x, b.y - 45, 0, 1, 1, false, def.theme.accent);
                break;
            }
            case MV_RADIANT_NOVA: {
                int n = b.phase == 2 ? 12 : 8;
                for (int i = 0; i < n; i++) {
                    float a = 6.2831853f * float(i) / float(n);
                    spawnProjectile("proj_holy_orb", b.x, b.y - 52, std::cos(a) * 330, std::sin(a) * 330, 18, 12);
                }
                spawnShockwave(b.x, FLOOR_Y, -1, 410, 18, def.theme.accent);
                spawnShockwave(b.x, FLOOR_Y, 1, 410, 18, def.theme.accent);
                break;
            }
            default: break;
        }
    }

    void stepBossActive(const BossDef& def) {
        auto& b = boss;
        int s = b.moveStep;
        switch (b.moveId) {
            case MV_BELL_SLAM:
                b.vx *= 0.86f;
                b.hitbox = {true, b.x + b.facing * 72, b.y - 54, 118, 96, 24, b.facing * 320.0f, true};
                if (s == 4) {
                    cameraShake = std::max(cameraShake, 10.0f);
                    spawnShockwave(b.x + b.facing * 60, FLOOR_Y, float(b.facing), 390, 16, 0xFFF08A24u);
                    if (b.phase == 2) spawnShockwave(b.x + b.facing * 60, FLOOR_Y, float(-b.facing), 340, 16, 0xFFF08A24u);
                    pushEvent(EV_SHOCKWAVE, b.x + b.facing * 60, FLOOR_Y);
                }
                break;
            case MV_CHAIN_SWEEP:
                b.vx = b.facing * 170.0f;
                b.hitbox = {true, b.x + b.facing * 84, b.y - 58, 146, 72, 22, b.facing * 360.0f, true};
                break;
            case MV_EMBER_RAIN:
                b.vx *= 0.85f;
                if (s % (b.phase == 2 ? 7 : 10) == 1) {
                    float rx = std::clamp(player.x + rng.range(-240, 240), 110.0f, float(ARENA_W - 110));
                    spawnProjectile("proj_fire_orb", rx, CEILING_Y + 12, rng.range(-40, 40), 310, 16, 13);
                }
                break;
            case MV_FURNACE_LEAP:
                b.vy = std::min(b.vy + 1680.0f * DT, 860.0f);
                if (b.y >= FLOOR_Y - 2.0f && s > 8 && !b.landed) {
                    b.landed = true; b.vx = 0; cameraShake = std::max(cameraShake, 14.0f);
                    spawnShockwave(b.x, FLOOR_Y, -1, 440, 20, 0xFFFF8E2Bu);
                    spawnShockwave(b.x, FLOOR_Y, 1, 440, 20, 0xFFFF8E2Bu);
                    for (int i = -2; i <= 2; i++) spawnProjectile("proj_fire_orb", b.x, FLOOR_Y - 30, i * 130.0f, -340, 15, 11, true);
                }
                b.hitbox = {true, b.x, b.y - 52, 112, 98, 26, b.facing * 350.0f, false};
                break;
            case MV_TRIPLE_DASH:
                if (s == 1 || s == 19 || s == 37) {
                    b.facing = player.x < b.x ? -1 : 1; b.vx = b.facing * (b.phase == 2 ? 640.0f : 540.0f); b.hitPlayerThisSwing = false;
                } else b.vx *= 0.9f;
                b.hitbox = {true, b.x + b.facing * 56, b.y - 54, 116, 78, 19, b.facing * 260.0f, true};
                break;
            case MV_BLOOD_WHEEL:
                b.vx *= 0.85f;
                if (s == 4 || (b.phase == 2 && s == 13)) {
                    float d = player.x < b.x ? -1.0f : 1.0f; b.facing = int(d);
                    spawnProjectile("proj_blood_crescent", b.x + d * 40, b.y - 56, d * 430, 0, 18, 15);
                    spawnProjectile("proj_blood_crescent", b.x + d * 40, b.y - 56, d * 370, -140, 16, 13);
                }
                break;
            case MV_CEILING_PLUNGE:
                if (b.y >= FLOOR_Y - 2.0f && !b.landed) {
                    b.landed = true; b.vy = 0; cameraShake = std::max(cameraShake, 12.0f);
                    spawnShockwave(b.x, FLOOR_Y, -1, 450, 18, 0xFFE03448u);
                    spawnShockwave(b.x, FLOOR_Y, 1, 450, 18, 0xFFE03448u);
                }
                b.hitbox = {true, b.x, b.y - 54, 94, 100, 24, b.facing * 300.0f, false};
                break;
            case MV_MIRAGE_FLURRY:
                if (s == 1 || s == 22) {
                    b.facing = player.x < b.x ? -1 : 1; b.vx = b.facing * 620.0f; b.hitPlayerThisSwing = false;
                    spawnProjectile("proj_blood_crescent", b.x, b.y - 54, -b.facing * 390.0f, 0, 16, 13);
                } else b.vx *= 0.91f;
                b.hitbox = {true, b.x + b.facing * 60, b.y - 52, 122, 80, 21, b.facing * 290.0f, true};
                break;
            case MV_SKULL_BARRAGE:
                b.vx *= 0.85f;
                if (s % (b.phase == 2 ? 7 : 10) == 1) {
                    float dx = player.x - b.x, dy = (player.y - 30) - (b.y - 56);
                    float len = std::max(1.0f, std::hypot(dx, dy));
                    float spd = b.phase == 2 ? 360.0f : 300.0f;
                    spawnProjectile("proj_skull", b.x, b.y - 56, (dx / len) * spd, (dy / len) * spd, 17, 13, false, true);
                }
                break;
            case MV_IRON_CHARGE:
                b.hitbox = {true, b.x + b.facing * 24, b.y - 60, 118, 112, 28, b.facing * 420.0f, true};
                if ((b.facing < 0 && b.x <= LEFT_WALL + b.w * 0.52f) || (b.facing > 0 && b.x >= RIGHT_WALL - b.w * 0.52f)) {
                    b.vx = -b.facing * 120.0f; b.state = BS_RECOVER; b.stateTimer = 58;
                    b.poise = std::min(b.maxPoise, b.poise + 22.0f); cameraShake = std::max(cameraShake, 15.0f);
                    pushEvent(EV_WALL_CRASH, b.x, b.y - 60);
                }
                break;
            case MV_GAUNTLET_CRUSH:
                b.vx = b.facing * 180.0f;
                b.hitbox = {true, b.x + b.facing * 72, b.y - 54, 126, 98, 26, b.facing * 380.0f, true};
                if (s == 4) { cameraShake = std::max(cameraShake, 11.0f); spawnShockwave(b.x + b.facing * 64, FLOOR_Y, float(b.facing), 380, 17, 0xFFD87038u); }
                break;
            case MV_MOLTEN_BARRAGE:
                if (s == 1 || s == 22) { b.vy = -590.0f; b.vx = std::clamp((player.x - b.x) * 2.1f, -440.0f, 440.0f); }
                b.vy = std::min(b.vy + 1680.0f * DT, 840.0f);
                if (b.y >= FLOOR_Y - 2.0f && (s == 18 || s == 42)) {
                    cameraShake = std::max(cameraShake, 12.0f);
                    for (int i = -2; i <= 2; i++) spawnProjectile("proj_fire_orb", b.x, FLOOR_Y - 28, i * 145.0f, -360, 16, 11, true);
                }
                b.hitbox = {true, b.x, b.y - 58, 108, 108, 24, b.facing * 320.0f, false};
                break;
            case MV_FEATHER_FAN:
                b.vx *= 0.86f;
                if (s == 3 || (b.phase == 2 && s == 15)) {
                    float baseA = std::atan2((player.y - 30) - (b.y - 56), player.x - b.x);
                    for (int i = -2; i <= 2; i++) {
                        float a = baseA + i * (b.phase == 2 ? 0.23f : 0.18f);
                        spawnProjectile("proj_feather", b.x, b.y - 56, std::cos(a) * 390, std::sin(a) * 390, 15, 11);
                    }
                }
                break;
            case MV_SPEAR_RAIN:
                b.vx *= 0.85f;
                if (s % (b.phase == 2 ? 6 : 8) == 1) {
                    float sx = std::clamp(player.x + rng.range(-220, 220), 110.0f, float(ARENA_W - 110));
                    spawnProjectile("proj_spear", sx, CEILING_Y + 14, 0, 480, 18, 12);
                }
                break;
            case MV_SWOOP_DIVE:
                if (s > 16) b.vy = -220.0f;
                b.hitbox = {true, b.x + b.facing * 34, b.y - 50, 118, 88, 22, b.facing * 320.0f, true};
                break;
            case MV_ECLIPSE_JUDGMENT:
                b.vx *= 0.88f;
                if (s == 10 || s == 28) {
                    for (int i = 0; i < 6; i++) {
                        float a = s * 0.2f + 6.2831853f * float(i) / 6.0f;
                        spawnProjectile("proj_feather", b.x, b.y - 56, std::cos(a) * 340, std::sin(a) * 340, 16, 11);
                    }
                }
                break;
            case MV_CELESTIAL_CLEAVE:
                if (s == 1 || s == 18) { b.facing = player.x < b.x ? -1 : 1; b.vx = b.facing * 390.0f; b.hitPlayerThisSwing = false; }
                else b.vx *= 0.88f;
                b.hitbox = {true, b.x + b.facing * 76, b.y - 58, 148, 102, 25, b.facing * 340.0f, true};
                break;
            case MV_BLINK_THRUST:
                b.vx *= 0.92f;
                b.hitbox = {true, b.x + b.facing * 68, b.y - 52, 142, 64, 24, b.facing * 350.0f, true};
                break;
            case MV_ASCENDED_FRACTURE:
                if (s == 1) {
                    int side = player.x > ARENA_W * 0.5f ? -1 : 1;
                    b.x = std::clamp(player.x + side * 175.0f, LEFT_WALL + 64.0f, RIGHT_WALL - 64.0f);
                    b.y = FLOOR_Y - 6.0f; b.facing = player.x < b.x ? -1 : 1; b.vx = b.facing * 520.0f;
                    pushEvent(EV_TELEPORT, b.x, b.y - 56, 0, 1, 1, false, def.theme.accent);
                } else if (s == 26) {
                    b.vx = 0;
                    for (int i = 0; i < 10; i++) {
                        float a = 6.2831853f * float(i) / 10.0f;
                        spawnProjectile("proj_holy_orb", b.x, b.y - 58, std::cos(a) * 340, std::sin(a) * 340, 18, 12);
                    }
                    spawnShockwave(b.x, FLOOR_Y, -1, 440, 18, 0xFFFFD86Bu);
                    spawnShockwave(b.x, FLOOR_Y, 1, 440, 18, 0xFFFFD86Bu);
                } else b.vx *= 0.9f;
                if (s <= 20) b.hitbox = {true, b.x + b.facing * 72, b.y - 54, 144, 92, 26, b.facing * 360.0f, true};
                break;
            default:
                b.vx *= 0.85f;
                if (s == 3) cameraShake = std::max(cameraShake, 9.0f);
                break;
        }
    }

    void stepPrayers() {
        for (int i = int(prayersActive.size()) - 1; i >= 0; i--) {
            auto& pr = prayersActive[i];
            pr.timer--;
            if (pr.prayerIdx == 0 && pr.timer % 6 == 0 && boss.state != BS_DEAD) {
                if (std::fabs(boss.x - pr.x) < 110.0f) damageBoss(14.0f * prayerMult(), 6.0f, false);
            } else if (pr.prayerIdx == 1 && pr.timer % 7 == 0 && boss.state != BS_DEAD) {
                float sx = std::clamp(boss.x + rng.range(-55, 55), 100.0f, float(ARENA_W - 100));
                pr.lastBoltX = sx;
                if (std::fabs(boss.x - sx) < 95.0f) damageBoss(26.0f * prayerMult(), 8.0f, false);
                pushEvent(EV_LIGHTNING, sx, boss.y - 50, 3);
            }
            if (pr.timer <= 0) prayersActive.erase(prayersActive.begin() + i);
        }
    }

    void stepProjectiles() {
        for (int i = int(projectiles.size()) - 1; i >= 0; i--) {
            auto& pr = projectiles[i];
            pr.life--;
            if (pr.gravity) pr.vy += 900.0f * DT;
            if (pr.homing && pr.life > 160) {
                float dx = player.x - pr.x, dy = (player.y - 32.0f) - pr.y;
                float len = std::max(1.0f, std::hypot(dx, dy));
                pr.vx += (dx / len) * 280.0f * DT;
                pr.vy += (dy / len) * 280.0f * DT;
                float spd = std::hypot(pr.vx, pr.vy);
                if (spd > 340.0f) { pr.vx = pr.vx / spd * 340.0f; pr.vy = pr.vy / spd * 340.0f; }
            }
            pr.x += pr.vx * DT; pr.y += pr.vy * DT;
            if (rectCenterOverlap(pr.x, pr.y, pr.radius * 1.8f, pr.radius * 1.8f, player.x, player.y - player.h * 0.5f, player.w, player.h)) {
                damagePlayer(pr.damage, (pr.vx >= 0 ? 1.0f : -1.0f) * 220.0f, false);
                projectiles.erase(projectiles.begin() + i);
                continue;
            }
            if (pr.life <= 0 || pr.x < LEFT_WALL - 40 || pr.x > RIGHT_WALL + 40 || pr.y > FLOOR_Y + 20 || pr.y < 0) {
                projectiles.erase(projectiles.begin() + i);
            }
        }
    }

    void stepShockwaves() {
        for (int i = int(shockwaves.size()) - 1; i >= 0; i--) {
            auto& sw = shockwaves[i];
            sw.life--;
            sw.x += sw.dir * sw.speed * DT;
            if (aabbOverlap(sw.x, sw.y, sw.w, sw.h, player.x, player.y, player.w, player.h)) {
                damagePlayer(sw.damage, sw.dir * 260.0f, false);
            }
            if (sw.life <= 0 || sw.x < LEFT_WALL || sw.x > RIGHT_WALL) shockwaves.erase(shockwaves.begin() + i);
        }
    }

    void stepHazards() {
        for (int i = int(hazards.size()) - 1; i >= 0; i--) {
            auto& hz = hazards[i];
            if (hz.warnTicks > 0) hz.warnTicks--;
            else {
                hz.activeTicks--;
                if (!hz.hitDone && aabbOverlap(hz.x, hz.y, hz.w, hz.h, player.x, player.y, player.w, player.h)) {
                    damagePlayer(hz.damage, (player.x < hz.x ? -1.0f : 1.0f) * 240.0f, false);
                    hz.hitDone = true;
                }
                if (hz.activeTicks <= 0) hazards.erase(hazards.begin() + i);
            }
        }
    }

    void resolveCombat() {
        if (boss.state == BS_DEAD || player.state == PS_DEAD) return;
        if (boss.hitbox.valid && !boss.hitPlayerThisSwing && !boss.parriedThisMove) {
            const auto& hb = boss.hitbox;
            if (rectCenterOverlap(hb.x, hb.y, hb.w, hb.h, player.x, player.y - player.h * 0.5f, player.w, player.h)) {
                boss.hitPlayerThisSwing = true;
                damagePlayer(hb.damage, hb.knockback, hb.parryable);
            }
        }
        if (boss.state != BS_STAGGERED && boss.state != BS_PHASE_SHIFT && boss.state != BS_INTRO && player.state != PS_DASH) {
            if (aabbOverlap(boss.x, boss.y, boss.w * 0.65f, boss.h * 0.78f, player.x, player.y, player.w * 0.75f, player.h * 0.85f)) {
                damagePlayer(12.0f, (player.x < boss.x ? -1.0f : 1.0f) * 280.0f, false);
            }
        }
    }
};

/** Deterministic Scripted Teacher Policy (zero hidden RNG, mirrors JS teacher 1:1). */
inline int selectTeacherAction(const GameSim& sim) {
    const auto& p = sim.player;
    const auto& b = sim.boss;
    auto mask = sim.getLegalActionMask();
    float dx = b.x - p.x;
    float absDx = std::fabs(dx);
    int dir = dx >= 0.0f ? 1 : -1;
    int away = -dir;

    if (mask[17]) return 17;
    if (b.state == BS_STAGGERED) return absDx > 110.0f ? (dir > 0 ? 2 : 1) : (dir > 0 ? 10 : 9);

    for (const auto& hz : sim.hazards) {
        if (std::fabs(hz.x - p.x) < hz.w * 0.72f && hz.warnTicks <= 16) {
            bool escR = (p.x < ARENA_W * 0.5f) ? (hz.x <= p.x) : (hz.x < p.x);
            if (escR && mask[7]) return 7;
            if (!escR && mask[6]) return 6;
            return escR ? 2 : 1;
        }
    }
    for (const auto& sw : sim.shockwaves) {
        float dist = (p.x - sw.x) * sw.dir;
        if (dist > -20.0f && dist < 135.0f && p.onGround && mask[3]) {
            return sw.dir > 0 ? (mask[4] ? 4 : 3) : (mask[5] ? 5 : 3);
        }
    }
    for (const auto& pr : sim.projectiles) {
        float dist = std::hypot(pr.x - p.x, pr.y - (p.y - 32.0f));
        if (dist < 108.0f && ((p.x - pr.x) * pr.vx + (p.y - 32.0f - pr.y) * pr.vy > 0.0f)) {
            if (mask[6] && p.x > LEFT_WALL + 140.0f) return 6;
            if (mask[7] && p.x < RIGHT_WALL - 140.0f) return 7;
            if (mask[3]) return 3;
        }
    }
    if (b.parryable && (b.state == BS_TELEGRAPH || b.state == BS_ACTIVE) && absDx < 205.0f) {
        if ((b.state == BS_TELEGRAPH && b.stateTimer <= 8) || b.state == BS_ACTIVE) {
            if (mask[12]) return 12;
            if (away < 0 && mask[6]) return 6;
            if (away > 0 && mask[7]) return 7;
        }
    }
    if (!b.parryable && b.state == BS_ACTIVE && absDx < 150.0f) {
        if (away < 0 && mask[6]) return 6;
        if (away > 0 && mask[7]) return 7;
        return away < 0 ? 1 : 2;
    }
    if (mask[13] && p.hp < p.maxHp * 0.58f && (b.state == BS_RECOVER || absDx > 260.0f)) return 13;
    if (mask[15] && p.weaponIdx == 1 && p.ruegoBloodGauge >= 80.0f) return 15;
    if (mask[14] && p.fervour >= PRAYERS[p.prayerIdx].cost + 10.0f && (b.state == BS_RECOVER || b.state == BS_IDLE) && absDx < 360.0f) return 14;
    if (p.weaponIdx != 1 && b.parryable && mask[16]) return 16;

    const auto& w = WEAPONS[p.weaponIdx];
    float bossAbove = p.y - b.y;
    if (bossAbove > 55.0f && absDx < 165.0f) {
        if (p.onGround && mask[3]) return dir > 0 ? 5 : 4;
        if (!p.onGround) {
            if (std::fabs(p.y - b.y) < 125.0f && absDx < w.reachX * 1.15f) return dir > 0 ? 10 : 9;
            if (mask[3] && p.vy > 0.0f) return dir > 0 ? 5 : 4;
            return dir > 0 ? 2 : 1;
        }
    }
    if (absDx > w.reachX * 0.85f) {
        if (absDx > 300.0f && b.state == BS_RECOVER) {
            if (dir > 0 && mask[7]) return 7;
            if (dir < 0 && mask[6]) return 6;
        }
        return dir > 0 ? 2 : 1;
    }
    if (absDx < 52.0f) {
        if (away < 0 && mask[6]) return 6;
        if (away > 0 && mask[7]) return 7;
        return away < 0 ? 1 : 2;
    }
    return dir > 0 ? 10 : 9;
}

} // namespace custodia
