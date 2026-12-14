'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const globe = require('../dist/games/snow-globe/core.js');

const source = path.resolve(__dirname, '../dist/games/snow-globe/models.js');
const { assets, categories, photo } = vm.runInNewContext(fs.readFileSync(source, 'utf8') + '\nGlobeModels');
const kinds = categories.flat();
assert.equal(new Set(kinds).size, 52);
assert(kinds.every(kind => assets[kind]?.shapes.length > 0));
assert.equal(globe.create(null, assets).pieces[0].kind, 'cat');

const scene = globe.create({ ground: 2, effect: 4, pieces: [] }, assets);
assert.equal(scene.ground, 2);
assert.equal(scene.effect, 4);
assert.equal(scene.pieces.length, 0);
const base = globe.add(scene, assets.gift, { x: 0, z: 0 }, assets);
const top = globe.add(scene, assets.star, { x: 0, z: 0, support: base.id }, assets);
assert.equal(top.support, base.id);
assert.equal(globe.canStack(scene, base, top, assets), false);
const firstHeight = globe.height(scene, top, assets);
globe.resize(scene, base, 1.2, assets);
assert(globe.height(scene, top, assets) > firstHeight);
let restored = globe.create(globe.serialize(scene, assets), assets);
assert.equal(restored.pieces[1].support, base.id);
globe.move(scene, base, { x: 50, z: -50 }, assets);
assert(Math.hypot(base.x, base.z) < globe.FLOOR);
assert.equal(top.support, null);

assets['test-photo'] = photo({ id: 'test-photo', width: 128, height: 256, temporary: true });
const temporary = globe.add(scene, assets['test-photo'], { x: 0, z: 0 }, assets);
assert(temporary);
assert(!globe.serialize(scene, assets).pieces.some(piece => piece.id === temporary.id));
globe.remove(scene, temporary.id, assets);
while (scene.pieces.length < globe.LIMIT) assert(globe.add(scene, assets.star, { x: 0, z: 0 }, assets));
assert.equal(globe.add(scene, assets.star, { x: 0, z: 0 }, assets), null);

for (let effect = 0; effect < 5; effect++) {
  const water = globe.createWater(() => .47);
  assert.equal(water.particles.length, globe.PARTICLES);
  globe.stir(water, 1, .65, -.9, .75);
  const startingEnergy = water.energy;
  for (let frame = 0; frame < 180; frame++) globe.advanceWater(water, 1 / 60, effect);
  assert(water.energy < startingEnergy);
  for (const { x, y, z } of water.particles) {
    assert(y >= .026);
    assert(Math.hypot(x, y - globe.CENTER, z) <= globe.RADIUS + 1e-9);
  }
}

console.log('PASS · Snow Globe assets, saved scenes, stacking, move and scale, photo storage, piece limit and all particle effects');
