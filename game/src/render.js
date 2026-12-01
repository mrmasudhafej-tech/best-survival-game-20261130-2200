// Emberfall Vale: everything the eye sees — the vale, the keeper, the
// wisps, the night lighting, and the HUD drawn in the same wood-and-
// parchment art as the world. The HUD is canvas-drawn so it is part of
// every screenshot, exactly as the player sees it.

import {
  WORLD_WIDTH, WORLD_HEIGHT, PLAYER_RADIUS, ITEM_KINDS, ITEM_LABELS,
  ITEM_COLORS, RECIPES, PLAYER_MAX_HEALTH, PLAYER_MAX_HUNGER,
} from './config.js';
import { isNight, daylightFactor, darknessAlpha } from './world.js';
import { canAffordRecipe, nearestLight } from './crafting.js';
import { wispDangerLevel } from './enemies.js';

const lightCanvas = document.createElement('canvas');

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawPanel(ctx, x, y, width, height) {
  ctx.fillStyle = 'rgba(32, 22, 14, 0.78)';
  roundRect(ctx, x, y, width, height, 10);
  ctx.fill();
  ctx.strokeStyle = '#d9a75c';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function bar(ctx, x, y, width, height, fraction, fill, label, valueText) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, x, y, width, height, 6);
  ctx.fill();
  const inner = Math.max(0, Math.min(1, fraction)) * (width - 6);
  ctx.fillStyle = fill;
  if (inner > 0) {
    roundRect(ctx, x + 3, y + 3, inner, height - 6, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#fff7dd';
  ctx.font = 'bold 14px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + height / 2 + 1);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + width - 8, y + height / 2 + 1);
  ctx.textAlign = 'left';
}

export function drawWorld(ctx, world, viewWidth, viewHeight) {
  const camera = world.camera;
  const offsetX = camera.x - viewWidth / 2;
  const offsetY = camera.y - viewHeight / 2;
  const daylight = daylightFactor(world);
  const skyTop = isNight(world) ? '#1b2340' : '#7ec8e3';
  const skyBottom = isNight(world) ? '#2c3554' : '#bfe8c9';
  const gradient = ctx.createLinearGradient(0, 0, 0, viewHeight);
  gradient.addColorStop(0, skyTop);
  gradient.addColorStop(1, skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  ctx.save();
  ctx.translate(-offsetX, -offsetY);
  drawGround(ctx, world, offsetX, offsetY, viewWidth, viewHeight, daylight);
  drawPond(ctx, world, daylight);
  for (const resource of world.resources) drawResource(ctx, world, resource);
  for (const structure of world.structures) drawStructure(ctx, world, structure);
  for (const wisp of world.wisps) drawWisp(ctx, world, wisp);
  drawPlayer(ctx, world);
  drawParticles(ctx, world);
  drawRain(ctx, world, offsetX, offsetY, viewWidth, viewHeight);
  ctx.restore();
  drawLighting(ctx, world, viewWidth, viewHeight, offsetX, offsetY);
  drawMessages(ctx, world, viewWidth, viewHeight, offsetX, offsetY);
  return { x: offsetX, y: offsetY };
}

function drawGround(ctx, world, offsetX, offsetY, viewWidth, viewHeight, daylight) {
  ctx.fillStyle = isNight(world) ? '#3d5231' : '#5d8a46';
  ctx.fillRect(offsetX - 20, offsetY - 20, viewWidth + 40, viewHeight + 40);
  ctx.fillStyle = isNight(world) ? '#4a6138' : '#6b9a52';
  for (let gx = 0; gx < 8; gx += 1) {
    for (let gy = 0; gy < 6; gy += 1) {
      if ((gx * 7 + gy * 3) % 3 === 0) {
        ctx.beginPath();
        ctx.ellipse(gx * 320 + 90, gy * 300 + 70, 150, 95, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.fillStyle = isNight(world) ? '#6b5636' : '#a8895a';
  ctx.beginPath();
  ctx.ellipse(1200, 800, 620, 300, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isNight(world) ? '#7d6240' : '#b89668';
  ctx.beginPath();
  ctx.ellipse(1200, 800, 430, 200, 0.15, 0, Math.PI * 2);
  ctx.fill();
  for (const item of world.decor) {
    if (item.x < offsetX - 30 || item.x > offsetX + viewWidth + 30) continue;
    if (item.y < offsetY - 30 || item.y > offsetY + viewHeight + 30) continue;
    drawDecor(ctx, item, world.elapsed);
  }
  ctx.fillStyle = '#2e4430';
  for (let index = 0; index < 26; index += 1) {
    const angle = (index / 26) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(60 + Math.cos(angle) * 0, 0, 0, 0, 0);
    ctx.fill();
  }
  drawPineBorder(ctx, world, offsetX, offsetY, viewWidth, viewHeight, daylight);
  void daylight;
}

function drawPineBorder(ctx, world, offsetX, offsetY, viewWidth, viewHeight) {
  ctx.fillStyle = '#24402a';
  for (let x = 0; x <= WORLD_WIDTH; x += 90) {
    drawPine(ctx, x, 28, 46);
    drawPine(ctx, x + 45, WORLD_HEIGHT - 28, 46);
  }
  for (let y = 90; y < WORLD_HEIGHT; y += 90) {
    drawPine(ctx, 28, y, 46);
    drawPine(ctx, WORLD_WIDTH - 28, y + 45, 46);
  }
  void world; void offsetX; void offsetY; void viewWidth; void viewHeight;
}

function drawPine(ctx, x, y, height) {
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(x - 4, y + height * 0.4, 8, height * 0.6);
  ctx.fillStyle = '#2c5233';
  for (let tier = 0; tier < 3; tier += 1) {
    const width = 34 - tier * 8;
    const top = y - height * 0.5 + tier * height * 0.3;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x - width / 2, top + height * 0.45);
    ctx.lineTo(x + width / 2, top + height * 0.45);
    ctx.closePath();
    ctx.fill();
  }
}

function drawDecor(ctx, item, elapsed) {
  const sway = Math.sin(elapsed * 1.4 + item.sway) * 2;
  if (item.kind === 'tuft') {
    ctx.strokeStyle = '#4c7a3a';
    ctx.lineWidth = 2;
    for (let blade = -1; blade <= 1; blade += 1) {
      ctx.beginPath();
      ctx.moveTo(item.x + blade * 4, item.y);
      ctx.quadraticCurveTo(item.x + blade * 4 + sway, item.y - 8, item.x + blade * 6 + sway, item.y - 13);
      ctx.stroke();
    }
  } else if (item.kind === 'flower') {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(item.x, item.y - 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath();
    ctx.arc(item.x - 4, item.y - 7, 2.5, 0, Math.PI * 2);
    ctx.arc(item.x + 4, item.y - 7, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#8a8f94';
    ctx.beginPath();
    ctx.ellipse(item.x, item.y, item.size, item.size * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPond(ctx, world, daylight) {
  void world; void daylight;
  ctx.fillStyle = '#3f7fa8';
  ctx.beginPath();
  ctx.ellipse(430, 330, 150, 88, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.ellipse(400, 310, 62, 26, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9a75c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(430, 330, 150, 88, -0.3, 0, Math.PI * 2);
  ctx.stroke();
}

function drawResource(ctx, world, resource) {
  if (resource.hitsLeft <= 0) {
    ctx.fillStyle = 'rgba(60, 50, 36, 0.7)';
    ctx.beginPath();
    ctx.ellipse(resource.x, resource.y, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const wobble = resource.wobble > 0 ? Math.sin(resource.wobble * 18) * 3 * resource.wobble : 0;
  ctx.save();
  ctx.translate(resource.x + wobble, resource.y);
  if (resource.kind === 'tree') {
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(-7, -6, 14, 34);
    ctx.fillStyle = '#2e6b34';
    ctx.beginPath();
    ctx.arc(0, -34, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f8a44';
    ctx.beginPath();
    ctx.arc(-10, -44, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9d3a';
    for (let ember = 0; ember < 4; ember += 1) {
      const angle = ember * 1.7 + resource.glow;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * 22, -34 + Math.sin(angle) * 18, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    drawHitsBar(ctx, resource, -24, -82);
  } else if (resource.kind === 'stone') {
    ctx.fillStyle = '#7e8891';
    ctx.beginPath();
    ctx.moveTo(-24, 14);
    ctx.lineTo(-16, -22);
    ctx.lineTo(6, -30);
    ctx.lineTo(26, -8);
    ctx.lineTo(20, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aab3ba';
    ctx.beginPath();
    ctx.moveTo(-16, -22);
    ctx.lineTo(6, -30);
    ctx.lineTo(14, -12);
    ctx.lineTo(-6, -10);
    ctx.closePath();
    ctx.fill();
    drawHitsBar(ctx, resource, -24, -44);
  } else if (resource.kind === 'bush') {
    ctx.fillStyle = '#3f7a3d';
    ctx.beginPath();
    ctx.arc(-12, -8, 17, 0, Math.PI * 2);
    ctx.arc(12, -10, 18, 0, Math.PI * 2);
    ctx.arc(0, -20, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5d8f';
    for (let berry = 0; berry < 6; berry += 1) {
      const angle = berry * 1.1 + 0.4;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * 15, -12 + Math.sin(angle) * 9, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    drawHitsBar(ctx, resource, -24, -48);
  } else if (resource.kind === 'grass') {
    ctx.strokeStyle = '#79b657';
    ctx.lineWidth = 3;
    for (let blade = -3; blade <= 3; blade += 1) {
      ctx.beginPath();
      ctx.moveTo(blade * 6, 8);
      ctx.quadraticCurveTo(blade * 7, -14, blade * 9, -26 - Math.abs(blade) * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8f5c8';
    ctx.beginPath();
    ctx.arc(0, -28, 4, 0, Math.PI * 2);
    ctx.fill();
    drawHitsBar(ctx, resource, -24, -44);
  } else {
    const pulse = 0.6 + 0.4 * Math.sin(world.elapsed * 3 + resource.glow);
    ctx.fillStyle = 'rgba(255, 176, 58, ' + (0.25 * pulse) + ')';
    ctx.beginPath();
    ctx.arc(0, -14, 30 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb03a';
    ctx.beginPath();
    ctx.moveTo(0, -38);
    ctx.lineTo(13, -12);
    ctx.lineTo(6, 8);
    ctx.lineTo(-6, 8);
    ctx.lineTo(-13, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3c8';
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(6, -12);
    ctx.lineTo(0, 2);
    ctx.lineTo(-6, -12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 247, 221, 0.9)';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  const names = { tree: 'Emberwood', stone: 'Stone', bush: 'Glowberry Bush', grass: 'Moss Grass', crystal: 'Ember Crystal' };
  ctx.fillText(names[resource.kind], resource.x, resource.y + 34);
  ctx.textAlign = 'left';
}

function drawHitsBar(ctx, resource, x, y) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(x, y, 48, 6);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(x + 1, y + 1, 46 * (resource.hitsLeft / resource.maxHits), 4);
}

function drawStructure(ctx, world, structure) {
  const flicker = Math.sin(world.elapsed * 7 + structure.flame) * 3;
  if (structure.id === 'campfire') {
    ctx.fillStyle = 'rgba(255, 176, 58, 0.16)';
    ctx.beginPath();
    ctx.arc(structure.x, structure.y, structure.light * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath();
    ctx.arc(structure.x, structure.y + 6, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4a28';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(structure.x - 18, structure.y + 14);
    ctx.lineTo(structure.x + 18, structure.y - 10);
    ctx.moveTo(structure.x + 18, structure.y + 14);
    ctx.lineTo(structure.x - 18, structure.y - 10);
    ctx.stroke();
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath();
    ctx.moveTo(structure.x, structure.y - 34 - flicker);
    ctx.quadraticCurveTo(structure.x + 14, structure.y - 8, structure.x, structure.y + 4);
    ctx.quadraticCurveTo(structure.x - 14, structure.y - 8, structure.x, structure.y - 34 - flicker);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.moveTo(structure.x, structure.y - 22 - flicker);
    ctx.quadraticCurveTo(structure.x + 7, structure.y - 6, structure.x, structure.y + 2);
    ctx.quadraticCurveTo(structure.x - 7, structure.y - 6, structure.x, structure.y - 22 - flicker);
    ctx.fill();
  } else if (structure.id === 'torch') {
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(structure.x - 4, structure.y - 34, 8, 42);
    ctx.fillStyle = '#ffb03a';
    ctx.beginPath();
    ctx.arc(structure.x, structure.y - 40, 10 + flicker * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c8';
    ctx.beginPath();
    ctx.arc(structure.x, structure.y - 40, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#7a9a52';
    ctx.beginPath();
    ctx.moveTo(structure.x - 34, structure.y + 14);
    ctx.quadraticCurveTo(structure.x, structure.y - 44, structure.x + 34, structure.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(structure.x - 12, structure.y - 4, 24, 18);
    ctx.fillStyle = '#ffb03a';
    ctx.beginPath();
    ctx.arc(structure.x, structure.y - 46, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff7dd';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(structure.name, structure.x, structure.y + 34);
  ctx.textAlign = 'left';
}

function drawWisp(ctx, world, wisp) {
  const bob = Math.sin(wisp.phase) * 4;
  const size = wisp.kind === 'howler' ? 26 : 19;
  ctx.save();
  ctx.translate(wisp.x, wisp.y + bob);
  ctx.fillStyle = wisp.flash > 0 ? 'rgba(255, 240, 255, 0.9)' : 'rgba(168, 120, 230, 0.45)';
  ctx.beginPath();
  ctx.arc(0, 0, size + 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = wisp.kind === 'howler' ? '#7a3fd4' : '#9a6ae0';
  ctx.beginPath();
  ctx.arc(0, -4, size, Math.PI, 0);
  ctx.lineTo(size, size * 0.7);
  ctx.lineTo(size * 0.5, size * 0.3);
  ctx.lineTo(0, size * 0.8);
  ctx.lineTo(-size * 0.5, size * 0.3);
  ctx.lineTo(-size, size * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9ff';
  const eyeY = -8;
  ctx.beginPath();
  ctx.arc(-7, eyeY, 4, 0, Math.PI * 2);
  ctx.arc(7, eyeY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a0a4a';
  ctx.beginPath();
  ctx.arc(-7, eyeY, 2, 0, Math.PI * 2);
  ctx.arc(7, eyeY, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e8c8ff';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(wisp.kind === 'howler' ? 'HOWLER' : 'WISP', wisp.x, wisp.y - size - 14);
  ctx.textAlign = 'left';
  void world;
}

function drawPlayer(ctx, world) {
  const player = world.player;
  const bob = player.moving ? Math.sin(player.walkPhase) * 2 : Math.sin(world.elapsed * 2) * 1;
  ctx.save();
  ctx.translate(player.x, player.y + bob);
  if (player.hurtTimer > 0) {
    ctx.fillStyle = 'rgba(255, 80, 80, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER_RADIUS + 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e0772a';
  ctx.beginPath();
  ctx.arc(0, 0, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5c98a';
  ctx.beginPath();
  ctx.arc(0, -4, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a4a28';
  ctx.beginPath();
  ctx.arc(0, -8, 11, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#2a1a10';
  ctx.beginPath();
  ctx.arc(-4, -4, 1.8, 0, Math.PI * 2);
  ctx.arc(4, -4, 1.8, 0, Math.PI * 2);
  ctx.fill();
  const lanternAngle = player.facing;
  const lanternX = Math.cos(lanternAngle) * 26;
  const lanternY = Math.sin(lanternAngle) * 26 - 6;
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(6, 2);
  ctx.lineTo(lanternX, lanternY);
  ctx.stroke();
  ctx.fillStyle = '#ffb03a';
  ctx.beginPath();
  ctx.arc(lanternX, lanternY, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c8';
  ctx.beginPath();
  ctx.arc(lanternX, lanternY, 3.5, 0, Math.PI * 2);
  ctx.fill();
  if (player.attackTimer > 0) {
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 44, player.facing - 0.9, player.facing + 0.9);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#fff7dd';
  ctx.font = 'bold 14px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Wren the Lantern-Keeper', player.x, player.y - 34);
  ctx.textAlign = 'left';
}

function drawParticles(ctx, world) {
  for (const particle of world.particles) {
    const alpha = 1 - particle.age / particle.life;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, world, offsetX, offsetY, viewWidth, viewHeight) {
  if (world.weather !== 'rain') return;
  ctx.strokeStyle = 'rgba(190, 215, 240, 0.55)';
  ctx.lineWidth = 1.5;
  for (const drop of world.rainDrops) {
    if (drop.x < offsetX || drop.x > offsetX + viewWidth) continue;
    if (drop.y < offsetY || drop.y > offsetY + viewHeight) continue;
    ctx.beginPath();
    ctx.moveTo(drop.x, drop.y);
    ctx.lineTo(drop.x - 3, drop.y + 16);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(220, 235, 250, 0.10)';
  ctx.fillRect(offsetX, offsetY, viewWidth, viewHeight);
  for (const mote of world.motes) {
    if (mote.x < offsetX || mote.x > offsetX + viewWidth) continue;
    if (mote.y < offsetY || mote.y > offsetY + viewHeight) continue;
    ctx.fillStyle = 'rgba(255, 190, 90, 0.5)';
    ctx.beginPath();
    ctx.arc(mote.x, mote.y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLighting(ctx, world, viewWidth, viewHeight, offsetX, offsetY) {
  const alpha = darknessAlpha(world);
  if (alpha <= 0) return;
  lightCanvas.width = viewWidth;
  lightCanvas.height = viewHeight;
  const light = lightCanvas.getContext('2d');
  light.clearRect(0, 0, viewWidth, viewHeight);
  light.fillStyle = 'rgba(12, 12, 42, ' + alpha + ')';
  light.fillRect(0, 0, viewWidth, viewHeight);
  light.globalCompositeOperation = 'destination-out';
  const holes = [{ x: world.player.x - offsetX, y: world.player.y - offsetY, radius: 150 }];
  for (const structure of world.structures) {
    holes.push({ x: structure.x - offsetX, y: structure.y - offsetY, radius: structure.light });
  }
  for (const hole of holes) {
    const glow = light.createRadialGradient(hole.x, hole.y, 10, hole.x, hole.y, hole.radius);
    glow.addColorStop(0, 'rgba(0, 0, 0, 1)');
    glow.addColorStop(0.6, 'rgba(0, 0, 0, 0.75)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    light.fillStyle = glow;
    light.beginPath();
    light.arc(hole.x, hole.y, hole.radius, 0, Math.PI * 2);
    light.fill();
  }
  light.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);
  ctx.fillStyle = 'rgba(255, 176, 58, 0.07)';
  for (const hole of holes) {
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, hole.radius * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMessages(ctx, world, viewWidth, viewHeight, offsetX, offsetY) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px Verdana, sans-serif';
  for (const message of world.messages) {
    const alpha = 1 - message.age / message.life;
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = message.color;
    ctx.fillText(message.text, message.x - offsetX, message.y - offsetY - message.age * 18);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  void viewWidth; void viewHeight;
}

export function drawHud(ctx, world, viewWidth, viewHeight, input) {
  const player = world.player;
  drawPanel(ctx, 14, 12, 320, 108);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 17px Verdana, sans-serif';
  ctx.fillText('EMBERFALL VALE', 28, 36);
  bar(ctx, 28, 46, 292, 22, player.health / PLAYER_MAX_HEALTH, player.health < 30 ? '#e8452c' : '#5cb85c', 'HEALTH', Math.ceil(player.health) + '');
  bar(ctx, 28, 74, 292, 22, player.hunger / PLAYER_MAX_HUNGER, player.hunger < 30 ? '#e08a2c' : '#e8b23a', 'HUNGER', Math.ceil(player.hunger) + '');
  const timeIcon = isNight(world) ? 'NIGHT' : 'DAYTIME';
  const dayText = 'DAY ' + world.day + ' - ' + timeIcon;
  drawPanel(ctx, viewWidth - 268, 12, 254, 56);
  ctx.fillStyle = '#fff7dd';
  ctx.font = 'bold 16px Verdana, sans-serif';
  ctx.fillText(dayText, viewWidth - 252, 34);
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillStyle = world.weather === 'rain' ? '#a8c8e8' : '#ffd98a';
  ctx.fillText(world.weather === 'rain' ? 'Rain — the vale is wet' : 'Clear skies over the vale', viewWidth - 252, 56);
  const danger = wispDangerLevel(world);
  if (danger > 0) {
    const pulse = 0.6 + 0.4 * Math.sin(world.elapsed * 6);
    ctx.fillStyle = 'rgba(120, 30, 90, ' + (0.75 * pulse + 0.2) + ')';
    roundRect(ctx, viewWidth / 2 - 170, 12, 340, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9ff';
    ctx.font = 'bold 16px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(danger === 2 ? '⚠ WISPS ON YOU — FIGHT OR REACH LIGHT!' : '⚠ WISPS APPROACHING', viewWidth / 2, 34);
    ctx.textAlign = 'left';
  }
  drawInventory(ctx, world, viewWidth, viewHeight);
  drawBuildBar(ctx, world, viewWidth, viewHeight);
  drawPrompt(ctx, world, viewWidth, viewHeight);
  drawScore(ctx, world, viewWidth, viewHeight);
  void input;
}

function drawInventory(ctx, world, viewWidth, viewHeight) {
  const player = world.player;
  const slotSize = 58;
  const totalWidth = ITEM_KINDS.length * (slotSize + 8) + 16;
  const startX = 14;
  const startY = viewHeight - slotSize - 54;
  drawPanel(ctx, startX, startY, totalWidth, slotSize + 46);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.fillText('INVENTORY  (F: eat a Glowberry)', startX + 12, startY + 15);
  ITEM_KINDS.forEach((kind, index) => {
    const x = startX + 8 + index * (slotSize + 8);
    const y = startY + 22;
    ctx.fillStyle = 'rgba(255, 247, 221, 0.14)';
    roundRect(ctx, x, y, slotSize, slotSize, 8);
    ctx.fill();
    ctx.strokeStyle = '#d9a75c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = ITEM_COLORS[kind];
    ctx.beginPath();
    ctx.arc(x + slotSize / 2, y + 20, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7dd';
    ctx.font = 'bold 16px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(player.inventory[kind] || 0), x + slotSize / 2, y + 48);
    ctx.font = '10px Verdana, sans-serif';
    ctx.fillText(ITEM_LABELS[kind], x + slotSize / 2, y + slotSize + 13);
    ctx.textAlign = 'left';
  });
  void viewWidth;
}

function drawBuildBar(ctx, world, viewWidth, viewHeight) {
  const panelWidth = 400;
  const x = viewWidth - panelWidth - 14;
  const y = viewHeight - 118;
  drawPanel(ctx, x, y, panelWidth, 104);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText('BUILD  (press 1 / 2 / 3 — placed facing your mouse)', x + 12, y + 19);
  RECIPES.forEach((recipe, index) => {
    const affordable = canAffordRecipe(world.player, recipe);
    const rowY = y + 30 + index * 24;
    ctx.fillStyle = affordable ? '#fff7dd' : '#b09a7a';
    ctx.font = 'bold 14px Verdana, sans-serif';
    ctx.fillText('[' + recipe.key + '] ' + recipe.name, x + 12, rowY + 4);
    const costText = Object.entries(recipe.cost).map(([kind, amount]) => amount + ' ' + kind).join(' + ');
    ctx.font = '13px Verdana, sans-serif';
    ctx.fillStyle = affordable ? '#cfe8a8' : '#d98a6a';
    ctx.fillText(costText, x + 168, rowY + 4);
  });
  ctx.fillStyle = '#fff7dd';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText('Built: ' + world.builtCount + '   Gathered: ' + world.gatheredCount + '   Wisps banished: ' + world.wispsBanished, x + 12, y + 96);
  void viewHeight;
}

function drawPrompt(ctx, world, viewWidth, viewHeight) {
  const target = world.gatherTarget;
  let text = null;
  if (target) {
    const names = { tree: 'chop Emberwood', stone: 'mine Stone', bush: 'pick Glowberries', grass: 'gather Moss Fiber', crystal: 'take an Ember Shard' };
    text = 'E — ' + names[target.kind] + '  •  Click — swing lantern staff';
  } else {
    text = 'WASD / arrows — walk  •  Mouse — aim  •  Click — swing staff  •  F — eat berry';
  }
  ctx.font = 'bold 15px Verdana, sans-serif';
  const width = ctx.measureText(text).width + 28;
  drawPanel(ctx, viewWidth / 2 - width / 2, viewHeight - 46, width, 32);
  ctx.fillStyle = '#fff7dd';
  ctx.textAlign = 'center';
  ctx.fillText(text, viewWidth / 2, viewHeight - 25);
  ctx.textAlign = 'left';
}

function drawScore(ctx, world, viewWidth, viewHeight) {
  const score = (world.score || 0) + (world.day - 1) * 100 + world.builtCount * 40;
  ctx.fillStyle = '#fff7dd';
  ctx.font = 'bold 14px Verdana, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('SCORE ' + score, viewWidth - 20, 92);
  ctx.textAlign = 'left';
  void viewHeight;
}

export function drawTitleScreen(ctx, world, viewWidth, viewHeight) {
  ctx.fillStyle = 'rgba(20, 14, 30, 0.62)';
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  drawPanel(ctx, viewWidth / 2 - 330, 130, 660, 430);
  ctx.fillStyle = '#ffb03a';
  ctx.font = 'bold 46px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERFALL VALE', viewWidth / 2, 200);
  ctx.fillStyle = '#fff7dd';
  ctx.font = 'bold 19px Verdana, sans-serif';
  ctx.fillText('A lantern-keeper survival game', viewWidth / 2, 236);
  ctx.font = '16px Verdana, sans-serif';
  const lines = [
    'The ember storm scattered the vale. By day, gather wood, stone,',
    'berries and moss fiber. Build campfires and lantern posts before',
    'dark — at night the wisps come, and only warm light turns them back.',
    '',
    'WASD / arrows — walk      Mouse — aim      Click — swing staff',
    'E — gather      F — eat a Glowberry      1 / 2 / 3 — build',
    'Survive 3 nights to keep the vale safe. Hunger never stops falling.',
  ];
  lines.forEach((line, index) => {
    ctx.fillText(line, viewWidth / 2, 282 + index * 27);
  });
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 21px Verdana, sans-serif';
  ctx.fillText('Click or press Enter to begin', viewWidth / 2, 512);
  ctx.textAlign = 'left';
  void world;
}

export function drawEndScreen(ctx, world, viewWidth, viewHeight) {
  ctx.fillStyle = world.won ? 'rgba(24, 40, 20, 0.66)' : 'rgba(30, 12, 34, 0.7)';
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  drawPanel(ctx, viewWidth / 2 - 300, 220, 600, 240);
  ctx.textAlign = 'center';
  ctx.fillStyle = world.won ? '#ffd98a' : '#e8c8ff';
  ctx.font = 'bold 38px Verdana, sans-serif';
  ctx.fillText(world.won ? 'THE VALE IS SAFE' : 'THE VALE GOES DARK', viewWidth / 2, 290);
  ctx.fillStyle = '#fff7dd';
  ctx.font = '17px Verdana, sans-serif';
  const score = (world.score || 0) + (world.day - 1) * 100 + world.builtCount * 40;
  ctx.fillText('Days survived: ' + world.day + '   •   Built: ' + world.builtCount + '   •   Wisps banished: ' + world.wispsBanished, viewWidth / 2, 332);
  ctx.fillText('Score: ' + score, viewWidth / 2, 362);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 19px Verdana, sans-serif';
  ctx.fillText('Press R to play again', viewWidth / 2, 416);
  ctx.textAlign = 'left';
}

export function drawPausedScreen(ctx, viewWidth, viewHeight) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  ctx.fillStyle = '#fff7dd';
  ctx.font = 'bold 34px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED — press P to carry on', viewWidth / 2, viewHeight / 2);
  ctx.textAlign = 'left';
}
