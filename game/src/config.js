// Gobble Getaway — tuning, palette and world constants.
// One job: every number the rest of the game reads, in one place.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = {
  width: 3400,
  height: 1440,
  // Stage boundaries along x: farmyard, barn, kitchen, then the forest gate.
  stages: [
    { name: 'FARMYARD', from: 0, to: 1150 },
    { name: 'BARN', from: 1150, to: 2250 },
    { name: 'KITCHEN', from: 2250, to: 3400 },
  ],
  gate: { x: 3310, y: 720, width: 60, height: 260 },
};

export const TURKEY = {
  radius: 22,
  walkSpeed: 255,
  sprintSpeed: 385,
  staminaMax: 100,
  staminaDrain: 28,
  staminaRegen: 30,
  staminaMinSprint: 12,
  invulnerableSeconds: 1.2,
  knockback: 260,
};

export const FARMER = {
  radius: 26,
  patrolSpeed: 115,
  chaseSpeed: 235,
  cornerSpeed: 250,
  sightRange: 380,
  throwRange: 540,
  throwCooldown: 3.0,
  throwCooldownKitchen: 2.2,
  windupSeconds: 0.45,
  catchRadius: 40,
  searchSeconds: 4.5,
  tauntSeconds: 1.1,
  graceSeconds: 2.5,
};

export const KNIFE = { speed: 460, length: 34, width: 7, lifeSeconds: 2.2 };

export const OVEN = { burstEverySeconds: 4.2, telegraphSeconds: 0.8, flameSeconds: 0.5 };

export const SCORE = { corn: 50, goldenCorn: 150, stageBonus: 500, escapeBase: 1200, escapePerSecond: 10 };

export const LIVES_START = 3;

// Autumn palette — warm browns, barn red, leaf green, cream.
export const PALETTE = {
  grassLight: '#82a75e',
  grassDark: '#6f9450',
  dirt: '#c9a06a',
  dirtDark: '#b28a55',
  fence: '#8a5a33',
  fenceDark: '#6e4525',
  barnRed: '#a63d2f',
  barnDark: '#7e2c21',
  hay: '#e3b93c',
  hayDark: '#c79a26',
  wood: '#9c6b3f',
  woodDark: '#7d5230',
  tileLight: '#f3e6c8',
  tileDark: '#d9b48a',
  counter: '#b96a4a',
  ovenBody: '#4a4a52',
  ovenGlow: '#ff7a1a',
  cream: '#f7ead1',
  ink: '#3a2413',
  leafOrange: '#e07b39',
  leafRed: '#c94f2e',
  leafGold: '#e8b23a',
  turkeyBrown: '#7a4a21',
  turkeyDark: '#5d3717',
  feather: '#8a5a2e',
  farmerShirt: '#c94f2e',
  farmerOveralls: '#3f6fb5',
  farmerSkin: '#e8b98a',
  farmerHat: '#6b4a1f',
  danger: '#d43d2a',
  gold: '#f2c14e',
};
