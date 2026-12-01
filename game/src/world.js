// Emberfall Vale: the world itself — terrain decor, resource nodes, the
// day-night clock, weather, particles and floating messages. This module
// owns the shape of the vale; player and wisp behaviour live elsewhere.

import {
  WORLD_WIDTH, WORLD_HEIGHT, DAY_LENGTH_SECONDS, NIGHT_START, NIGHT_END,
  START_DAY_FRACTION, PLAYER_START_X, PLAYER_START_Y,
  PLAYER_MAX_HEALTH, PLAYER_MAX_HUNGER, WISP_SPAWN_NIGHT_COUNT,
} from './config.js';
import { mulberry32, randomInRange } from './random.js';

export function createWorld(seed) {
  const random = mulberry32(seed);
  const decor = [];
  for (let index = 0; index < 340; index += 1) {
    decor.push({
      x: random() * WORLD_WIDTH,
      y: random() * WORLD_HEIGHT,
      kind: index % 5 === 0 ? 'flower' : index % 3 === 0 ? 'pebble' : 'tuft',
      size: randomInRange(random, 3, 7),
      sway: random() * Math.PI * 2,
    });
  }
  const resources = [];
  function scatter(kind, count, minGap) {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < 900) {
      tries += 1;
      const x = 120 + random() * (WORLD_WIDTH - 240);
      const y = 120 + random() * (WORLD_HEIGHT - 240);
      const nearStart = Math.hypot(x - PLAYER_START_X, y - PLAYER_START_Y) < 190;
      const crowded = resources.some((other) => Math.hypot(other.x - x, other.y - y) < minGap);
      if (nearStart || crowded) continue;
      resources.push(makeResource(kind, x, y, random));
      placed += 1;
    }
  }
  scatter('tree', 34, 130);
  scatter('stone', 22, 120);
  scatter('bush', 20, 130);
  scatter('grass', 26, 110);
  scatter('crystal', 8, 220);
  // A friendly clearing around the start: wood, stone and berries in reach.
  resources.push(makeResource('tree', PLAYER_START_X - 130, PLAYER_START_Y - 90, random));
  resources.push(makeResource('tree', PLAYER_START_X + 150, PLAYER_START_Y - 60, random));
  resources.push(makeResource('stone', PLAYER_START_X + 110, PLAYER_START_Y + 120, random));
  resources.push(makeResource('bush', PLAYER_START_X - 110, PLAYER_START_Y + 110, random));
  resources.push(makeResource('grass', PLAYER_START_X + 60, PLAYER_START_Y - 160, random));
  resources.push(makeResource('crystal', PLAYER_START_X + 230, PLAYER_START_Y + 40, random));
  return {
    seed,
    day: 1,
    dayFraction: START_DAY_FRACTION,
    weather: 'clear',
    weatherTimer: 26,
    rainDrops: [],
    motes: [],
    resources,
    decor,
    structures: [],
    wisps: [],
    particles: [],
    messages: [],
    camera: { x: PLAYER_START_X, y: PLAYER_START_Y },
    shake: 0,
    nightSpawned: false,
    wispsBanished: 0,
    builtCount: 0,
    gatheredCount: 0,
    player: {
      x: PLAYER_START_X,
      y: PLAYER_START_Y,
      facing: 0,
      health: PLAYER_MAX_HEALTH,
      hunger: PLAYER_MAX_HUNGER,
      inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, ember: 0 },
      attackTimer: 0,
      attackCooldown: 0,
      hurtTimer: 0,
      gatherTimer: 0,
      walkPhase: 0,
      moving: false,
      buildChoice: null,
    },
    over: false,
    won: false,
    started: false,
    paused: false,
    elapsed: 0,
    score: 0,
    gatherTarget: null,
  };
}

export function makeResource(kind, x, y, random) {
  const sizes = { tree: 3, stone: 3, bush: 2, grass: 3, crystal: 1 };
  const yields = { tree: 'wood', stone: 'stone', bush: 'berry', grass: 'fiber', crystal: 'ember' };
  return {
    kind,
    x,
    y,
    hitsLeft: sizes[kind],
    maxHits: sizes[kind],
    yieldKind: yields[kind],
    regrow: 0,
    wobble: 0,
    glow: random ? random() * Math.PI * 2 : 0,
  };
}

export function isNight(world) {
  return world.dayFraction >= NIGHT_START && world.dayFraction < NIGHT_END;
}

export function daylightFactor(world) {
  if (!isNight(world)) return 1;
  const intoNight = (world.dayFraction - NIGHT_START) / (NIGHT_END - NIGHT_START);
  return intoNight < 0.15 ? 0.45 : 0.12;
}

export function darknessAlpha(world) {
  if (!isNight(world)) return 0;
  const intoNight = (world.dayFraction - NIGHT_START) / (NIGHT_END - NIGHT_START);
  if (intoNight < 0.12) return 0.28 + (intoNight / 0.12) * 0.22;
  return 0.5;
}

export function addParticle(world, x, y, color, count, speed) {
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 18,
      life: 0.45 + Math.random() * 0.4,
      age: 0,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

export function addMessage(world, x, y, text, color) {
  world.messages.push({ x, y, text, color: color || '#fff7dd', age: 0, life: 1.25 });
}

export function updateClockAndWeather(world, dt) {
  world.elapsed += dt;
  const before = world.dayFraction;
  world.dayFraction += dt / DAY_LENGTH_SECONDS;
  if (world.dayFraction >= 1) {
    world.dayFraction -= 1;
    world.day += 1;
    world.nightSpawned = false;
    addMessage(world, world.player.x, world.player.y - 46, 'Dawn of day ' + world.day, '#ffd98a');
  }
  if (isNight(world) && !world.nightSpawned) {
    world.nightSpawned = true;
    spawnNightWisps(world);
    addMessage(world, world.player.x, world.player.y - 46, 'Night falls — wisps stir!', '#c9a6ff');
  }
  if (before < NIGHT_END && world.dayFraction >= NIGHT_END && world.dayFraction < 1) {
    addMessage(world, world.player.x, world.player.y - 46, 'Dawn breaks. You survived the night.', '#ffd98a');
  }
  world.weatherTimer -= dt;
  if (world.weatherTimer <= 0) {
    world.weather = world.weather === 'clear' ? 'rain' : 'clear';
    world.weatherTimer = 18 + Math.random() * 22;
    if (world.weather === 'rain') {
      world.rainDrops = [];
      for (let index = 0; index < 90; index += 1) {
        world.rainDrops.push({ x: Math.random() * WORLD_WIDTH, y: Math.random() * WORLD_HEIGHT, speed: 420 + Math.random() * 160 });
      }
    }
  }
  if (world.weather === 'rain') {
    for (const drop of world.rainDrops) {
      drop.y += drop.speed * dt;
      if (drop.y > WORLD_HEIGHT) drop.y = 0;
    }
  }
  if (world.motes.length < 46) {
    world.motes.push({
      x: Math.random() * WORLD_WIDTH,
      y: Math.random() * WORLD_HEIGHT,
      drift: 8 + Math.random() * 16,
      phase: Math.random() * Math.PI * 2,
    });
  }
  for (const mote of world.motes) {
    mote.y -= mote.drift * dt;
    mote.phase += dt;
    if (mote.y < 0) mote.y = WORLD_HEIGHT;
  }
  for (const particle of world.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
  }
  world.particles = world.particles.filter((particle) => particle.age < particle.life);
  for (const message of world.messages) message.age += dt;
  world.messages = world.messages.filter((message) => message.age < message.life);
  for (const resource of world.resources) {
    if (resource.wobble > 0) resource.wobble -= dt * 6;
    if (resource.hitsLeft <= 0) {
      resource.regrow -= dt;
      if (resource.regrow <= 0) {
        resource.hitsLeft = resource.maxHits;
        resource.regrow = 0;
      }
    }
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);
}

export function spawnNightWisps(world) {
  const player = world.player;
  for (let index = 0; index < WISP_SPAWN_NIGHT_COUNT; index += 1) {
    const angle = (index / WISP_SPAWN_NIGHT_COUNT) * Math.PI * 2 + Math.random() * 0.5;
    const distance = 520 + Math.random() * 260;
    const x = Math.max(40, Math.min(WORLD_WIDTH - 40, player.x + Math.cos(angle) * distance));
    const y = Math.max(40, Math.min(WORLD_HEIGHT - 40, player.y + Math.sin(angle) * distance));
    world.wisps.push({
      x, y,
      health: 3,
      phase: Math.random() * Math.PI * 2,
      touchTimer: 0,
      flash: 0,
      kind: index % 3 === 0 ? 'howler' : 'wisp',
    });
  }
}

export function nearestResource(world, x, y, range) {
  let best = null;
  let bestDistance = range;
  for (const resource of world.resources) {
    if (resource.hitsLeft <= 0) continue;
    const distance = Math.hypot(resource.x - x, resource.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = resource;
    }
  }
  return best;
}

export function updateCamera(world, viewWidth, viewHeight) {
  const targetX = world.player.x;
  const targetY = world.player.y;
  world.camera.x += (targetX - world.camera.x) * 0.12;
  world.camera.y += (targetY - world.camera.y) * 0.12;
  world.camera.x = Math.max(viewWidth / 2 - 160, Math.min(WORLD_WIDTH - viewWidth / 2 + 160, world.camera.x));
  world.camera.y = Math.max(viewHeight / 2 - 120, Math.min(WORLD_HEIGHT - viewHeight / 2 + 120, world.camera.y));
  if (world.shake > 0) {
    world.camera.x += (Math.random() - 0.5) * world.shake;
    world.camera.y += (Math.random() - 0.5) * world.shake;
  }
}
