// Emberfall Vale: the wisps — the night threat. A wisp drifts toward the
// keeper, wobbles like smoke, and turns away from warm light. A howler is
// bigger, faster and tougher to look at. Touching the keeper costs health.

import { WISP_SPEED, WISP_TOUCH_DAMAGE, WISP_TOUCH_COOLDOWN, LIGHT_REPEL_RADIUS } from './config.js';
import { addParticle, addMessage, isNight } from './world.js';
import { nearestLight } from './crafting.js';

export function updateWisps(world, dt) {
  const player = world.player;
  if (world.over) return;
  const night = isNight(world);
  for (const wisp of world.wisps) {
    wisp.phase += dt * 3;
    wisp.flash = Math.max(0, wisp.flash - dt);
    wisp.touchTimer = Math.max(0, wisp.touchTimer - dt);
    const dx = player.x - wisp.x;
    const dy = player.y - wisp.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const speed = (wisp.kind === 'howler' ? WISP_SPEED * 1.35 : WISP_SPEED) * (night ? 1 : 0.45);
    let moveX = (dx / distance) * speed;
    let moveY = (dy / distance) * speed;
    moveX += Math.cos(wisp.phase * 1.7) * 26;
    moveY += Math.sin(wisp.phase * 1.3) * 26;
    const light = nearestLight(world, wisp.x, wisp.y);
    if (light.structure && light.distance < LIGHT_REPEL_RADIUS) {
      const away = Math.max(1, light.distance);
      const fleeStrength = (1 - light.distance / LIGHT_REPEL_RADIUS) * 190;
      moveX += ((wisp.x - light.structure.x) / away) * fleeStrength;
      moveY += ((wisp.y - light.structure.y) / away) * fleeStrength;
    }
    wisp.x += moveX * dt;
    wisp.y += moveY * dt;
    wisp.x = Math.max(20, Math.min(2380, wisp.x));
    wisp.y = Math.max(20, Math.min(1580, wisp.y));
    if (distance < 34 && wisp.touchTimer <= 0) {
      wisp.touchTimer = WISP_TOUCH_COOLDOWN;
      player.health = Math.max(0, player.health - WISP_TOUCH_DAMAGE);
      player.hurtTimer = 0.5;
      world.shake = 9;
      addParticle(world, player.x, player.y, '#c9a6ff', 10, 70);
      addMessage(world, player.x, player.y - 46, '-' + WISP_TOUCH_DAMAGE + ' health — wisp touch!', '#c9a6ff');
      if (player.health <= 0) {
        world.over = true;
      }
    }
  }
  if (!night) {
    world.wisps = world.wisps.filter((wisp) => {
      if (Math.random() < dt * 0.25) {
        addParticle(world, wisp.x, wisp.y, '#e8c8ff', 6, 40);
        return false;
      }
      return true;
    });
  }
}

export function wispDangerLevel(world) {
  if (world.wisps.length === 0) return 0;
  const nearest = Math.min(...world.wisps.map((wisp) => Math.hypot(wisp.x - world.player.x, wisp.y - world.player.y)));
  if (nearest < 180) return 2;
  if (nearest < 420) return 1;
  return 0;
}
