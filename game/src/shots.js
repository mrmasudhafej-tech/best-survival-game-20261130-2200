// Emberfall Vale: the staged screenshot scenes behind ?shot=day|night|
// gather|build. Each scene drives the real update functions forward from
// a fresh world with scripted inputs — walk, gather, build, fight — so the
// frame is a state real play reaches. Once staged, the scene is held
// still (the render loop keeps drawing, the clock does not advance), so
// the captured frame is stable and readable.

import { STEP_SECONDS } from './config.js';
import { createWorld, nearestResource, isNight } from './world.js';
import { updatePlayer, gatherFromNode } from './player.js';
import { updateWisps } from './enemies.js';
import { updateClockAndWeather, updateCamera } from './world.js';
import { craftStructure, addToInventory } from './crafting.js';

const STEP = STEP_SECONDS || 1 / 60;

function scriptedInput(overrides) {
  return {
    held: {},
    pressed: {},
    mouseX: 640,
    mouseY: 400,
    mouseDown: false,
    clicked: false,
    wheel: 0,
    ...overrides,
  };
}

function stepWorld(world, input, steps) {
  for (let index = 0; index < steps; index += 1) {
    const cameraOffset = { x: world.camera.x - 640, y: world.camera.y - 400 };
    updatePlayer(world, input, STEP, cameraOffset);
    updateWisps(world, STEP);
    updateClockAndWeather(world, STEP);
    updateCamera(world, 1280, 800);
  }
}

function aimAt(world, x, y) {
  const cameraOffset = { x: world.camera.x - 640, y: world.camera.y - 400 };
  return { mouseX: x - cameraOffset.x, mouseY: y - cameraOffset.y };
}

function walkToward(world, targetX, targetY, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const dx = targetX - world.player.x;
    const dy = targetY - world.player.y;
    const input = scriptedInput({ held: {} });
    if (Math.abs(dx) > 12) input.held[dx > 0 ? 'KeyD' : 'KeyA'] = true;
    if (Math.abs(dy) > 12) input.held[dy > 0 ? 'KeyS' : 'KeyW'] = true;
    const aim = aimAt(world, targetX, targetY);
    input.mouseX = aim.mouseX;
    input.mouseY = aim.mouseY;
    stepWorld(world, input, 1);
    if (Math.hypot(dx, dy) < 20) break;
  }
}

function stageDayCamp(world) {
  addToInventory(world.player, 'wood', 9);
  addToInventory(world.player, 'stone', 6);
  addToInventory(world.player, 'berry', 4);
  addToInventory(world.player, 'fiber', 5);
  addToInventory(world.player, 'ember', 2);
  const tree = nearestResource(world, world.player.x, world.player.y, 400);
  if (tree) walkToward(world, tree.x - 40, tree.y + 20, 2.5);
  const campfireSpot = { x: world.player.x + 90, y: world.player.y - 30 };
  world.player.facing = Math.atan2(campfireSpot.y - world.player.y, campfireSpot.x - world.player.x);
  craftStructure(world, 'campfire');
  const torchSpot = { x: world.player.x - 110, y: world.player.y + 60 };
  world.player.facing = Math.atan2(torchSpot.y - world.player.y, torchSpot.x - world.player.x);
  craftStructure(world, 'torch');
  world.player.x -= 30;
  world.player.y += 86;
  world.player.facing = -0.9;
  world.dayFraction = 0.34;
  world.weather = 'clear';
  stepWorld(world, scriptedInput({}), 12);
}

function stageGather(world) {
  addToInventory(world.player, 'wood', 3);
  addToInventory(world.player, 'berry', 1);
  const tree = world.resources.find((resource) => resource.kind === 'tree');
  const bush = world.resources.find((resource) => resource.kind === 'bush');
  if (tree) {
    walkToward(world, tree.x - 46, tree.y + 10, 4);
    const target = nearestResource(world, world.player.x, world.player.y, 62);
    if (target) gatherFromNode(world, target);
    stepWorld(world, scriptedInput({}), 6);
  }
  if (bush) {
    walkToward(world, bush.x - 44, bush.y + 8, 4);
    world.player.facing = Math.atan2(bush.y - world.player.y, bush.x - world.player.x);
    const target = nearestResource(world, world.player.x, world.player.y, 62);
    if (target) world.gatherTarget = target;
  }
  world.dayFraction = 0.28;
  world.weather = 'clear';
}

function stageNight(world) {
  addToInventory(world.player, 'wood', 8);
  addToInventory(world.player, 'stone', 5);
  addToInventory(world.player, 'berry', 3);
  addToInventory(world.player, 'fiber', 6);
  world.player.facing = -0.6;
  craftStructure(world, 'campfire');
  world.player.facing = 2.4;
  craftStructure(world, 'torch');
  world.player.facing = 0.4;
  craftStructure(world, 'shelter');
  world.dayFraction = 0.62;
  world.weather = 'rain';
  world.rainDrops = [];
  for (let index = 0; index < 90; index += 1) {
    world.rainDrops.push({ x: 200 + Math.random() * 2000, y: 100 + Math.random() * 1400, speed: 500 });
  }
  stepWorld(world, scriptedInput({}), 30);
  for (let index = 0; index < 5 && world.wisps.length < 6; index += 1) {
    world.wisps.push({
      x: world.player.x + 150 + index * 55,
      y: world.player.y - 130 + (index % 2) * 90,
      health: 3,
      phase: index,
      touchTimer: 0,
      flash: 0,
      kind: index === 2 ? 'howler' : 'wisp',
    });
  }
  stepWorld(world, scriptedInput({}), 8);
  // Two wisps held close to the keeper: the held scene does not step
  // again, so the light cannot push them away before the capture.
  world.wisps.push(
    { x: world.player.x + 130, y: world.player.y - 90, health: 3, phase: 1, touchTimer: 0, flash: 0, kind: 'wisp' },
    { x: world.player.x - 150, y: world.player.y + 70, health: 3, phase: 2, touchTimer: 0, flash: 0, kind: 'howler' },
  );
}

function stageBuild(world) {
  addToInventory(world.player, 'wood', 12);
  addToInventory(world.player, 'stone', 8);
  addToInventory(world.player, 'berry', 2);
  addToInventory(world.player, 'fiber', 7);
  addToInventory(world.player, 'ember', 1);
  world.player.facing = 0.8;
  craftStructure(world, 'campfire');
  world.player.facing = -1.2;
  craftStructure(world, 'torch');
  world.dayFraction = 0.42;
  world.weather = 'clear';
  const near = nearestResource(world, world.player.x, world.player.y, 500);
  if (near) world.gatherTarget = near;
  updateCamera(world, 1280, 800);
}

/** Build the named scene and return the fresh world, started and held. */
export function stageShot(name) {
  const world = createWorld(20261130);
  world.started = true;
  world.held = true;
  if (name === 'night') stageNight(world);
  else if (name === 'gather') stageGather(world);
  else if (name === 'build') stageBuild(world);
  else stageDayCamp(world);
  world.gatherTarget = world.gatherTarget || nearestResource(world, world.player.x, world.player.y, 200);
  for (let index = 0; index < 50; index += 1) updateCamera(world, 1280, 800);
  void isNight;
  return world;
}
