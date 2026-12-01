// Emberfall Vale: what the keeper can afford to build, and placing it.
// Crafting spends one resource to answer a danger: wood and stone become
// light, and light is what keeps the wisps — and the hunger of the dark —
// at bay. Inventory helpers live here so every module counts items the same.

import { RECIPES } from './config.js';
import { addMessage, addParticle } from './world.js';

export function inventoryCount(player, kind) {
  return player.inventory[kind] || 0;
}

export function addToInventory(player, kind, amount) {
  player.inventory[kind] = (player.inventory[kind] || 0) + amount;
}

export function recipeById(id) {
  return RECIPES.find((recipe) => recipe.id === id) || null;
}

export function canAffordRecipe(player, recipe) {
  return Object.entries(recipe.cost).every(([kind, amount]) => inventoryCount(player, kind) >= amount);
}

export function missingForRecipe(player, recipe) {
  return Object.entries(recipe.cost)
    .filter(([kind, amount]) => inventoryCount(player, kind) < amount)
    .map(([kind, amount]) => (amount - inventoryCount(player, kind)) + ' ' + kind);
}

export function craftStructure(world, recipeId) {
  const player = world.player;
  const recipe = recipeById(recipeId);
  if (!recipe || !canAffordRecipe(player, recipe)) return false;
  for (const [kind, amount] of Object.entries(recipe.cost)) {
    player.inventory[kind] -= amount;
  }
  const angle = player.facing;
  const placeX = player.x + Math.cos(angle) * 58;
  const placeY = player.y + Math.sin(angle) * 58;
  const structure = {
    id: recipe.id,
    name: recipe.name,
    x: Math.max(50, Math.min(2350, placeX)),
    y: Math.max(50, Math.min(1550, placeY)),
    light: recipe.light,
    flame: Math.random() * Math.PI * 2,
  };
  world.structures.push(structure);
  world.builtCount += 1;
  addParticle(world, structure.x, structure.y - 10, '#ffb03a', 14, 60);
  addMessage(world, structure.x, structure.y - 44, recipe.name + ' built!', '#ffd98a');
  return true;
}

export function nearestLight(world, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const structure of world.structures) {
    const distance = Math.hypot(structure.x - x, structure.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = structure;
    }
  }
  return { structure: best, distance: bestDistance };
}

export function isInsideLight(world, x, y) {
  const found = nearestLight(world, x, y);
  return found.structure !== null && found.distance < found.structure.light;
}

export function eatBerry(world) {
  const player = world.player;
  if (inventoryCount(player, 'berry') <= 0) return false;
  player.inventory.berry -= 1;
  player.hunger = Math.min(100, player.hunger + 26);
  player.health = Math.min(100, player.health + 6);
  addParticle(world, player.x, player.y - 18, '#ff5d8f', 8, 40);
  addMessage(world, player.x, player.y - 46, '+26 hunger', '#ff9ebb');
  return true;
}
