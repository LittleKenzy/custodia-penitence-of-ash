/**
 * Shared simulation constants, weapon frame data, prayers, 6-boss roster, and RL action table.
 * Pure ES module — zero DOM dependencies.
 */

export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;

export const ARENA = {
  width: 1280,
  height: 720,
  leftWall: 64,
  rightWall: 1216,
  floorY: 604,
  ceilingY: 72,
  platforms: [
    { id: 'plat_left', x: 184, y: 458, w: 192, h: 16 },
    { id: 'plat_center', x: 528, y: 372, w: 224, h: 16 },
    { id: 'plat_right', x: 904, y: 458, w: 192, h: 16 },
  ],
};

export const PLAYER_CFG = {
  w: 36,
  h: 60,
  maxHp: 120,
  maxFervour: 100,
  maxFlasks: 4,
  flaskHeal: 48,
  flaskDuration: 20,
  moveSpeed: 345,
  accel: 3400,
  airAccel: 2200,
  friction: 2900,
  gravity: 1680,
  maxFall: 820,
  wallSlideMaxFall: 170,
  jumpVel: -640,
  doubleJumpVel: -575,
  wallJumpVx: 430,
  wallJumpVy: -610,
  coyoteTicks: 7,
  jumpBufferTicks: 8,
  dashSpeed: 760,
  dashTicks: 12,
  dashIframes: 15,
  dashCooldown: 24,
  hurtIframes: 48,
  parryCooldown: 30,
  riposteDamage: 72,
  executionDamage: 125,
};

/**
 * Three switchable Blasphemous-2-inspired sacred weapons.
 * All frame timings in 60Hz ticks.
 */
export const WEAPONS = [
  {
    id: 'veredicto',
    index: 0,
    name: 'Veredicto',
    subtitle: 'War Censer of Ash',
    color: '#f08a24',
    accent: '#ffe06e',
    startup: 11,
    active: 8,
    recovery: 16,
    damage: 34,
    poiseDamage: 26,
    fervourGain: 9,
    reachX: 112,
    reachY: 76,
    hitstop: 6,
    parryWindow: 11,
    igniteBonusDmg: 18,
    igniteFervourCost: 4,
    description: 'Heavy sweeping censer. Hold/Special [C] ignites sacred flames for massive AoE & poise break.',
  },
  {
    id: 'ruego',
    index: 1,
    name: 'Ruego Al Alba',
    subtitle: 'Crimson Blade of Penance',
    color: '#d6303a',
    accent: '#ffb29a',
    startup: 6,
    active: 7,
    recovery: 11,
    damage: 24,
    poiseDamage: 16,
    fervourGain: 10,
    reachX: 90,
    reachY: 64,
    hitstop: 4,
    parryWindow: 15,
    bloodPactBonus: 1.38,
    bloodPactHeal: 3,
    diveSlamBaseDmg: 42,
    description: 'Balanced greatblade. Widest Parry window, Air Dive Slam [Down+Atk], and Blood Pact life-steal [C].',
  },
  {
    id: 'sarmiento',
    index: 2,
    name: 'Sarmiento & Centella',
    subtitle: 'Twin Lightning Rapiers',
    color: '#5cc2ff',
    accent: '#daf8ff',
    startup: 3,
    active: 5,
    recovery: 7,
    damage: 14,
    poiseDamage: 9,
    fervourGain: 7,
    reachX: 96,
    reachY: 46,
    hitstop: 2,
    parryWindow: 12,
    lungeVx: 260,
    lightningMultipliers: [1.0, 1.3, 1.65, 2.05],
    description: 'Blistering twin rapiers. Unbroken hits charge 3 Lightning Tiers (Verdadera Destreza); lost on hit.',
  },
];

export const PRAYERS = [
  {
    id: 'debla',
    index: 0,
    name: 'Debla of the Lights',
    cost: 35,
    duration: 42,
    damagePerTick: 14,
    color: '#ffe88a',
    description: 'Summons a colossal vertical pillar of celestial light.',
  },
  {
    id: 'taranto',
    index: 1,
    name: 'Taranto to My Sister',
    cost: 30,
    duration: 36,
    damagePerBolt: 26,
    color: '#6cd2ff',
    description: 'Calls down 5 rapid sacred lightning bolts across the arena.',
  },
  {
    id: 'tiento',
    index: 2,
    name: 'Tiento to Your Thorned Hairs',
    cost: 40,
    duration: 210,
    color: '#f2c14e',
    description: 'Cloaks the Penitent in 3.5s of golden invulnerability.',
  },
];

export const ROSARY_BEADS = [
  { id: 'bead_vitality', name: 'Bead of Crimson Wax', desc: '+25 Max HP & +1 Bile Flask' },
  { id: 'bead_fervour', name: 'Bead of Gilded Incense', desc: '+30% Fervour Gain & +15% Prayer Power' },
  { id: 'bead_steel', name: 'Bead of Tempered Thorns', desc: '+18% Weapon & Riposte Damage' },
  { id: 'bead_poise', name: 'Bead of the Shattered Bell', desc: '+30% Boss Stagger / Poise Damage' },
];

/**
 * 6 Distinct Multi-Phase Bosses inspired by Blasphemous 2.
 */
export const BOSS_ROSTER = [
  {
    id: 'facilis',
    index: 0,
    name: 'FACILIS, THE IRON CENSER-BEARER',
    epithet: 'Warden of the Cathedral Bell',
    arenaName: 'Cathedral of the Tolling Bell',
    spriteKey: 'boss_facilis',
    maxHp: 560,
    maxPoise: 120,
    w: 92,
    h: 118,
    speed: 195,
    flying: false,
    theme: {
      bgTop: '#160d14',
      bgBottom: '#2d151b',
      rayColor: 'rgba(240, 148, 52, 0.14)',
      accent: '#f08a24',
      fogColor: 'rgba(210, 92, 30, 0.12)',
    },
    moves: ['bell_slam', 'chain_sweep', 'ember_rain', 'furnace_leap'],
  },
  {
    id: 'carmina',
    index: 1,
    name: 'SOROR CARMINA, THE WEEPING BLADE',
    epithet: 'First Matriarch of the Blood Choir',
    arenaName: 'Choir of Endless Thorns',
    spriteKey: 'boss_carmina',
    maxHp: 640,
    maxPoise: 110,
    w: 72,
    h: 112,
    speed: 320,
    flying: false,
    theme: {
      bgTop: '#1c070d',
      bgBottom: '#3c0b17',
      rayColor: 'rgba(218, 38, 62, 0.16)',
      accent: '#e03448',
      fogColor: 'rgba(180, 20, 42, 0.15)',
    },
    moves: ['triple_dash_slash', 'blood_wheel', 'ceiling_plunge', 'mirage_flurry'],
  },
  {
    id: 'malacor',
    index: 2,
    name: 'ARZOBISPO MALACOR, VOICE OF ASH',
    epithet: 'Speaker of the Ossuary Litany',
    arenaName: 'The Sunken Nave',
    spriteKey: 'boss_malacor',
    maxHp: 700,
    maxPoise: 115,
    w: 84,
    h: 114,
    speed: 240,
    flying: true,
    hoverY: 505,
    theme: {
      bgTop: '#120a1c',
      bgBottom: '#281538',
      rayColor: 'rgba(182, 114, 232, 0.15)',
      accent: '#b672e8',
      fogColor: 'rgba(124, 58, 170, 0.14)',
    },
    moves: ['judgement_pillars', 'skull_barrage', 'thorn_eruption', 'cross_nova'],
  },
  {
    id: 'custodio',
    index: 3,
    name: 'EL CUSTODIO DE HIERRO',
    epithet: 'The Living Iron Maiden',
    arenaName: 'Ossuary Vault of Penance',
    spriteKey: 'boss_custodio',
    maxHp: 780,
    maxPoise: 150,
    w: 104,
    h: 124,
    speed: 215,
    flying: false,
    theme: {
      bgTop: '#111015',
      bgBottom: '#2b1e1c',
      rayColor: 'rgba(232, 112, 52, 0.14)',
      accent: '#d87038',
      fogColor: 'rgba(145, 76, 46, 0.16)',
    },
    moves: ['iron_charge', 'spike_quake', 'gauntlet_crush', 'molten_barrage'],
  },
  {
    id: 'seraphina',
    index: 4,
    name: 'SERAPHINA, THE SIX-WINGED PENANCE',
    epithet: 'Blind Herald of the Crimson Eclipse',
    arenaName: 'Bell Tower Summit',
    spriteKey: 'boss_seraphina',
    maxHp: 840,
    maxPoise: 130,
    w: 94,
    h: 116,
    speed: 295,
    flying: true,
    hoverY: 485,
    theme: {
      bgTop: '#190b12',
      bgBottom: '#3c1b1d',
      rayColor: 'rgba(255, 208, 112, 0.18)',
      accent: '#f5c258',
      fogColor: 'rgba(220, 74, 62, 0.15)',
    },
    moves: ['feather_fan', 'spear_rain', 'swoop_dive', 'eclipse_judgment'],
  },
  {
    id: 'miracle',
    index: 5,
    name: 'INCARNATE MIRACLE, THE GOLDEN HEART',
    epithet: 'The Second Psalm Made Flesh',
    arenaName: 'The High Altar of Custodia',
    spriteKey: 'boss_miracle',
    maxHp: 980,
    maxPoise: 155,
    w: 96,
    h: 124,
    speed: 310,
    flying: true,
    hoverY: 510,
    theme: {
      bgTop: '#171009',
      bgBottom: '#3a240e',
      rayColor: 'rgba(255, 224, 130, 0.22)',
      accent: '#ffd86b',
      fogColor: 'rgba(240, 174, 64, 0.16)',
    },
    moves: ['celestial_cleave', 'blink_thrust', 'sanctum_pillars', 'radiant_nova', 'ascended_fracture'],
  },
];

/**
 * Discrete RL Action Space (18 actions) for game-autoresearch & scripted teacher parity.
 */
export const RL_ACTIONS = [
  'NOOP',               // 0
  'LEFT',               // 1
  'RIGHT',              // 2
  'JUMP',               // 3
  'LEFT_JUMP',          // 4
  'RIGHT_JUMP',         // 5
  'DASH_LEFT',          // 6
  'DASH_RIGHT',         // 7
  'ATTACK',             // 8
  'ATTACK_LEFT',        // 9
  'ATTACK_RIGHT',       // 10
  'DIVE_SLAM',          // 11
  'PARRY',              // 12
  'HEAL',               // 13
  'PRAYER',             // 14
  'WEAPON_SPECIAL',     // 15
  'SWITCH_WEAPON_NEXT', // 16
  'EXECUTE',            // 17
];
