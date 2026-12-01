// Emberfall Vale: the frame loop and the screens. The loop steps the
// world at a fixed timestep, draws it, and hands edge-triggered input to
// the player. A ?shot=day|night|gather|build address stages a screenshot
// scene through the real update functions and holds it for capture.

import { VIEW_WIDTH, VIEW_HEIGHT, STEP_SECONDS } from './config.js';
import { createWorld, updateClockAndWeather, updateCamera } from './world.js';
import { createInput, endFrameInput, wasPressed } from './input.js';
import { updatePlayer } from './player.js';
import { updateWisps } from './enemies.js';
import { drawWorld, drawHud, drawTitleScreen, drawEndScreen, drawPausedScreen } from './render.js';
import { ensureAudio, playGatherSound, playHitSound, playBuildSound, playHurtSound } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const shotName = new URLSearchParams(window.location.search).get('shot');
let world = shotName ? stageShot(shotName) : createWorld(20261130);
const input = createInput(canvas);

function resizeCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  canvas.style.width = Math.floor(VIEW_WIDTH * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_HEIGHT * scale) + 'px';
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function cameraOffset() {
  return { x: world.camera.x - VIEW_WIDTH / 2, y: world.camera.y - VIEW_HEIGHT / 2 };
}

function stepGame(dt) {
  const healthBefore = world.player.health;
  const builtBefore = world.builtCount;
  const gatheredBefore = world.gatheredCount;
  updatePlayer(world, input, dt, cameraOffset());
  updateWisps(world, dt);
  updateClockAndWeather(world, dt);
  updateCamera(world, VIEW_WIDTH, VIEW_HEIGHT);
  if (world.player.health < healthBefore && world.player.hurtTimer > 0.4) playHurtSound();
  if (world.builtCount > builtBefore) playBuildSound();
  if (world.gatheredCount > gatheredBefore) playGatherSound();
  if (world.player.attackTimer > 0.18 && world.wisps.some((wisp) => wisp.flash > 0.2)) playHitSound();
  statusLine.textContent = 'Day ' + world.day + ', health ' + Math.ceil(world.player.health) + ', hunger ' + Math.ceil(world.player.hunger) + ', ' + world.wisps.length + ' wisps nearby.';
}

let accumulator = 0;
let lastTime = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (input.clicked || wasPressed(input, 'Enter')) ensureAudio();

  if (!world.started) {
    if (input.clicked || wasPressed(input, 'Enter')) {
      world.started = true;
      ensureAudio();
    }
    drawWorld(ctx, world, VIEW_WIDTH, VIEW_HEIGHT);
    drawTitleScreen(ctx, world, VIEW_WIDTH, VIEW_HEIGHT);
    endFrameInput(input);
    return;
  }
  if (world.over) {
    if (wasPressed(input, 'KeyR')) {
      world = createWorld(20261130);
      world.started = true;
    }
    drawWorld(ctx, world, VIEW_WIDTH, VIEW_HEIGHT);
    drawHud(ctx, world, VIEW_WIDTH, VIEW_HEIGHT, input);
    drawEndScreen(ctx, world, VIEW_WIDTH, VIEW_HEIGHT);
    endFrameInput(input);
    return;
  }
  if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape')) {
    world.paused = !world.paused;
  }
  if (world.paused) {
    drawWorld(ctx, world, VIEW_WIDTH, VIEW_HEIGHT);
    drawHud(ctx, world, VIEW_WIDTH, VIEW_HEIGHT, input);
    drawPausedScreen(ctx, VIEW_WIDTH, VIEW_HEIGHT);
    endFrameInput(input);
    return;
  }
  if (world.held) {
    drawWorld(ctx, world, VIEW_WIDTH, VIEW_HEIGHT);
    drawHud(ctx, world, VIEW_WIDTH, VIEW_HEIGHT, input);
    endFrameInput(input);
    return;
  }
  accumulator += elapsed;
  let firstStep = true;
  let stepped = false;
  while (accumulator >= STEP_SECONDS) {
    stepGame(STEP_SECONDS);
    accumulator -= STEP_SECONDS;
    stepped = true;
    // Edge-triggered keys are spent by the first fixed step of the frame:
    // a slow frame that needs two steps must not gather or build twice.
    if (firstStep) {
      input.pressed = {};
      firstStep = false;
    }
  }
  drawWorld(ctx, world, VIEW_WIDTH, VIEW_HEIGHT);
  drawHud(ctx, world, VIEW_WIDTH, VIEW_HEIGHT, input);
  if (world.won && !world.over) {
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 20px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ THE VALE IS SAFE — keep playing as long as you like ★', VIEW_WIDTH / 2, 118);
    ctx.textAlign = 'left';
  }
  // A frame that ran no fixed step spent nothing: keep its input for the
  // next frame instead of dropping a quick keypress between steps.
  if (stepped) endFrameInput(input);
}

requestAnimationFrame(frame);
window.__emberfall = { getWorld: () => world, start: () => { world.started = true; } };
