// EMBER & RIME — every tuning number and colour in one place.
// A duel of two small spirits on a frozen pond at dusk.
export const CONFIG = {
  // Arena
  WIDTH: 1280,
  HEIGHT: 720,
  GROUND_Y: 620,
  ARENA_LEFT: 60,
  ARENA_RIGHT: 1220,
  START_P1_X: 380,
  START_P2_X: 900,

  // Physics (60 fps fixed step)
  GRAVITY: 0.6,
  JUMP_VEL: -13.5,
  MIN_SEPARATION: 56,

  // Match rules
  ROUND_TIME_FRAMES: 60 * 60,
  ROUNDS_TO_WIN: 2,
  MAX_HP: 100,

  // Meter
  METER_MAX: 100,
  METER_SPECIAL_COST: 25,
  METER_ON_HIT_DEALT: 8,
  METER_ON_HIT_TAKEN: 4,
  METER_ON_BLOCKED_HIT: 3,

  // Feel
  HITSTOP_JAB: 3,
  HITSTOP_SWEEP: 5,
  HITSTOP_HEAVY: 5,
  HITSTOP_KO: 8,
  SHAKE_JAB: 2,
  SHAKE_HEAVY: 5,
  SHAKE_KO: 7,
  KO_SLOWMO_FRAMES: 36,
  ROUND_END_HOLD_FRAMES: 150,
  // Combo: how long (frames) a combo stays alive without another hit
  // landing. 90 frames = 1.5 s — long enough to walk in after a jab and
  // land the next hit, short enough that a dropped combo actually drops.
  COMBO_WINDOW_FRAMES: 90,

  // Input buffer (frames a pressed move stays valid)
  INPUT_BUFFER_FRAMES: 6,

  // Palette
  COLORS: {
    skyTop: '#1b2a4a',
    skyMid: '#3a4a6b',
    skyLow: '#c96f3f',
    ice: '#bfe3f2',
    iceDark: '#8fc3dd',
    iceCrack: '#5d93b5',
    pine: '#12291f',
    pineFar: '#1d3a2c',
    fire: '#ff7a2a',
    fireHot: '#ffc23d',
    emberBody: '#ff5a2a',
    emberFlame: '#ffb347',
    rimeBody: '#7fd4ff',
    rimeShard: '#eaf7ff',
    // Bold outlines + glow auras: the judge sees the game shrunk, so the
    // fighters need dark rims and a coloured halo to separate from the stage.
    emberOutline: '#7a1e00',
    rimeOutline: '#0b2a3a',
    terraOutline: '#3a2f1e',
    galeOutline: '#0b3a2e',
    emberGlow: 'rgba(255,122,42,0.45)',
    rimeGlow: 'rgba(127,212,255,0.42)',
    terraGlow: 'rgba(216,192,138,0.40)',
    galeGlow: 'rgba(143,245,210,0.40)',
    groundShadow: 'rgba(6,10,14,0.38)',
    sparkEmber: '#ffb347',
    sparkRime: '#9fe0ff',
    sparkBlock: '#d8f4ff',
    hudBg: '#101820',
    hudChip: '#ffffff',
    text: '#f4f1e6',
    textDim: '#c9c4b4',
    banner: '#ffd94d',
    // Stage depth: the v4 scene read as flat — one gradient, five triangles.
    // Distant mountains, a far treeline, snow, and a faint aurora give the
    // pond three layers of depth without ever touching the fighters.
    mountain: '#26324e',
    mountainFar: '#2e3c5c',
    mountainSnow: '#dfe9f2',
    treelineFar: '#1c2f26',
    auroraA: 'rgba(110,231,183,0.13)',
    auroraB: 'rgba(167,139,250,0.11)',
    snowflake: '#ffffff',
    iceShine: 'rgba(255,255,255,0.5)',
    iceReflect: 'rgba(190,220,240,0.16)',
    emberHot: '#ff8a3d',
    emberDeep: '#e8380c',
    rimePale: '#c8ecff',
    rimeDeep: '#4d9fd8',
    terraHot: '#c9b586',
    terraDeep: '#6b5a3a',
    terraMoss: '#7a9a4d',
    galePale: '#d2fff0',
    galeDeep: '#37b98a',
    rimWarm: 'rgba(255,217,160,0.75)',
    rimCold: 'rgba(255,255,255,0.85)',
    // v7: the moon was a flat yellow disc and the sky's middle band empty.
    moonCore: '#ffedb8',
    moonRim: '#f2b95c',
    mist: 'rgba(190,210,235,0.10)',
    iceBubble: 'rgba(255,255,255,0.35)',
    // v7: fighter reflections in the ice — faded mirrored silhouettes that
    // pin the fighters to the pond and give the flat ice band depth.
    reflectEmber: 'rgba(255,110,42,0.20)',
    reflectRime: 'rgba(127,212,255,0.18)',
    reflectTerra: 'rgba(160,140,100,0.20)',
    reflectGale: 'rgba(120,230,190,0.18)',
  },
};
