// Emberfall Vale: every tuning number for the survival game, in one place.
// Nothing here draws or moves anything; the other modules read these values.

export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1600;
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

export const DAY_LENGTH_SECONDS = 100;
export const STEP_SECONDS = 1 / 60;
export const NIGHT_START = 0.52;
export const NIGHT_END = 0.96;
export const START_DAY_FRACTION = 0.3;

export const PLAYER_START_X = 1200;
export const PLAYER_START_Y = 800;
export const PLAYER_RADIUS = 17;
export const PLAYER_SPEED = 178;
export const PLAYER_MAX_HEALTH = 100;
export const PLAYER_MAX_HUNGER = 100;
export const HUNGER_DRAIN_PER_SECOND = 0.55;
export const STARVING_DAMAGE_PER_SECOND = 3;
export const CAMPFIRE_HEAL_PER_SECOND = 2.2;
export const SHELTER_HEAL_PER_SECOND = 3.4;

export const GATHER_RANGE = 62;
export const GATHER_HITS_TREE = 3;
export const GATHER_HITS_STONE = 3;
export const GATHER_HITS_BUSH = 2;
export const ATTACK_RANGE = 74;
export const ATTACK_ARC = 1.9;
export const ATTACK_COOLDOWN = 0.45;
export const ATTACK_DAMAGE = 1;

export const WISP_HEALTH = 3;
export const WISP_SPEED = 92;
export const WISP_TOUCH_DAMAGE = 8;
export const WISP_TOUCH_COOLDOWN = 1.1;
export const WISP_SPAWN_NIGHT_COUNT = 7;
export const LIGHT_REPEL_RADIUS = 210;

export const ITEM_KINDS = ['wood', 'stone', 'berry', 'fiber', 'ember'];
export const ITEM_LABELS = {
  wood: 'Emberwood',
  stone: 'Stone',
  berry: 'Glowberry',
  fiber: 'Moss Fiber',
  ember: 'Ember Shard',
};
export const ITEM_COLORS = {
  wood: '#b0703a',
  stone: '#9aa3ad',
  berry: '#ff5d8f',
  fiber: '#8fce6a',
  ember: '#ffb03a',
};

export const RECIPES = [
  {
    id: 'campfire',
    name: 'Campfire',
    key: '1',
    cost: { wood: 4, stone: 3 },
    light: 205,
    blurb: 'Warm light. Wisps keep away.',
  },
  {
    id: 'torch',
    name: 'Lantern Post',
    key: '2',
    cost: { wood: 2, fiber: 3 },
    light: 140,
    blurb: 'A small light for dark paths.',
  },
  {
    id: 'shelter',
    name: 'Moss Shelter',
    key: '3',
    cost: { wood: 6, stone: 2, fiber: 4 },
    light: 100,
    blurb: 'Rest here to mend health.',
  },
];

export const SCORE_PER_WISP = 25;
export const SCORE_PER_BUILD = 40;
export const SCORE_PER_DAY = 100;
export const WIN_DAY = 4;
