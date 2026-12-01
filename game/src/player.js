// Emberfall Vale: the keeper — walking, gathering, eating, swinging the
// lantern staff, and choosing what to build. Movement reads the input
// module's direction; gathering and building read the world's nodes.

import {
  WORLD_WIDTH, WORLD_HEIGHT, PLAYER_SPEED, PLAYER_RADIUS,
  GATHER_RANGE, HUNGER_DRAIN_PER_SECOND, STARVING_DAMAGE_PER_SECOND,
  CAMPFIRE_HEAL_PER_SECOND, SHELTER_HEAL_PER_SECOND,
  ATTACK_RANGE, ATTACK_ARC, ATTACK_COOLDOWN, ATTACK_DAMAGE,
  SCORE_PER_WISP, SCORE_PER_DAY, WIN_DAY,
} from './config.js';
import { moveDirection, wasPressed } from './input.js';
import { nearestResource, addParticle, addMessage, isNight } from './world.js';
import { addToInventory, craftStructure, eatBerry, isInsideLight, recipeById } from './crafting.js';

export function updatePlayer(world, input, dt, cameraOffset) {
  const player = world.player;
  if (world.over) return;
  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.attackTimer = Math.max(0, player.attackTimer - dt);
  player.hurtTimer = Math.max(0, player.hurtTimer - dt);
  player.gatherTimer = Math.max(0, player.gatherTimer - dt);

  const aimWorldX = cameraOffset.x + input.mouseX;
  const aimWorldY = cameraOffset.y + input.mouseY;
  player.facing = Math.atan2(aimWorldY - player.y, aimWorldX - player.x);

  const direction = moveDirection(input);
  player.moving = direction.x !== 0 || direction.y !== 0;
  if (player.moving) {
    player.x += direction.x * PLAYER_SPEED * dt;
    player.y += direction.y * PLAYER_SPEED * dt;
    player.walkPhase += dt * 9;
  }
  player.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_WIDTH - PLAYER_RADIUS, player.x));
  player.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_HEIGHT - PLAYER_RADIUS, player.y));

  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN_PER_SECOND * dt * (isNight(world) ? 1.25 : 1));
  if (player.hunger <= 0) {
    player.health -= STARVING_DAMAGE_PER_SECOND * dt;
  }
  const shelterNear = world.structures.some((structure) => structure.id === 'shelter' && Math.hypot(structure.x - player.x, structure.y - player.y) < 150);
  const campfireNear = world.structures.some((structure) => structure.id === 'campfire' && Math.hypot(structure.x - player.x, structure.y - player.y) < 190);
  if (shelterNear && player.hunger > 20) player.health = Math.min(100, player.health + SHELTER_HEAL_PER_SECOND * dt);
  else if (campfireNear && player.hunger > 20) player.health = Math.min(100, player.health + CAMPFIRE_HEAL_PER_SECOND * dt);
  if (player.health <= 0) {
    player.health = 0;
    world.over = true;
    addMessage(world, player.x, player.y - 50, 'The vale goes dark…', '#c9a6ff');
    return;
  }

  if (wasPressed(input, 'KeyF')) eatBerry(world);

  const target = nearestResource(world, player.x, player.y, GATHER_RANGE);
  world.gatherTarget = target;
  if ((wasPressed(input, 'KeyE') || wasPressed(input, 'Space')) && target) {
    gatherFromNode(world, target);
  }

  if ((input.clicked || wasPressed(input, 'KeyJ')) && player.attackCooldown <= 0) {
    swingStaff(world);
  }

  if (wasPressed(input, 'Digit1')) tryBuild(world, 'campfire');
  if (wasPressed(input, 'Digit2')) tryBuild(world, 'torch');
  if (wasPressed(input, 'Digit3')) tryBuild(world, 'shelter');
  if (wasPressed(input, 'KeyB')) {
    player.buildChoice = player.buildChoice === null ? 'campfire' : null;
  }
  if (player.buildChoice && wasPressed(input, 'Enter')) {
    tryBuild(world, player.buildChoice);
  }
  if (world.day >= WIN_DAY && !world.won) {
    world.won = true;
    addMessage(world, player.x, player.y - 50, 'Vale kept safe — 3 nights survived!', '#ffd98a');
  }
  void SCORE_PER_DAY;
}

export function gatherFromNode(world, resource) {
  const player = world.player;
  resource.hitsLeft -= 1;
  resource.wobble = 1;
  player.gatherTimer = 0.22;
  world.gatheredCount += 1;
  addToInventory(player, resource.yieldKind, 1);
  const colors = { wood: '#c98a4b', stone: '#b9c2c9', berry: '#ff5d8f', fiber: '#8fce6a', ember: '#ffb03a' };
  addParticle(world, resource.x, resource.y - 14, colors[resource.yieldKind] || '#ffffff', 7, 55);
  addMessage(world, resource.x, resource.y - 40, '+1 ' + resource.yieldKind, colors[resource.yieldKind] || '#ffffff');
  if (resource.hitsLeft <= 0) {
    resource.regrow = resource.kind === 'bush' ? 22 : 45;
    addMessage(world, resource.x, resource.y - 58, resource.kind === 'bush' ? 'Picked clean — it regrows' : 'Gathered out — it regrows', '#e8ddc0');
  }
}

export function swingStaff(world) {
  const player = world.player;
  player.attackCooldown = ATTACK_COOLDOWN;
  player.attackTimer = 0.22;
  let hitAny = false;
  for (const wisp of world.wisps) {
    const distance = Math.hypot(wisp.x - player.x, wisp.y - player.y);
    if (distance > ATTACK_RANGE + 16) continue;
    let angleTo = Math.atan2(wisp.y - player.y, wisp.x - player.x);
    let diff = angleTo - player.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > ATTACK_ARC) continue;
    wisp.health -= ATTACK_DAMAGE;
    wisp.flash = 0.25;
    const push = 130;
    wisp.x += Math.cos(angleTo) * push * 0.12;
    wisp.y += Math.sin(angleTo) * push * 0.12;
    addParticle(world, wisp.x, wisp.y, '#e8c8ff', 8, 70);
    hitAny = true;
  }
  if (hitAny) world.shake = 7;
  const before = world.wisps.length;
  world.wisps = world.wisps.filter((wisp) => {
    if (wisp.health > 0) return true;
    world.wispsBanished += 1;
    world.score = (world.score || 0) + SCORE_PER_WISP;
    addParticle(world, wisp.x, wisp.y, '#ffb03a', 12, 80);
    addMessage(world, wisp.x, wisp.y - 20, 'Wisp banished! +25', '#ffd98a');
    if (Math.random() < 0.6) addToInventory(player, 'ember', 1);
    return false;
  });
  if (world.wisps.length < before && !hitAny) world.shake = 7;
  void isInsideLight;
}

export function tryBuild(world, recipeId) {
  const recipe = recipeById(recipeId);
  if (!recipe) return;
  const built = craftStructure(world, recipeId);
  if (!built) {
    addMessage(world, world.player.x, world.player.y - 46, 'Need more to build a ' + recipe.name, '#ff9d7a');
  }
}
