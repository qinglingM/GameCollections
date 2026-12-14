'use strict';

const SnowGlobe = (() => {
  const LIMIT = 30, PHOTO_LIMIT = 5, PARTICLES = 520;
  const RADIUS = 2.23, CENTER = 1.22, FLOOR = 1.85;
  const TAU = 2 * Math.PI;
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  const finite = (value, fallback) => Number.isFinite(value) ? value : fallback;

  function create(saved, assets) {
    const scene = { ground: 0, effect: 0, pieces: [], next: 1 };
    if (!saved || !Array.isArray(saved.pieces)) {
      add(scene, assets.cat, {x: .04, z: .45}, assets);
      turn(scene.pieces[0], .22);
      return scene;
    }
    scene.ground = clamp(Math.trunc(finite(saved.ground, 0)), 0, 3);
    scene.effect = clamp(Math.trunc(finite(saved.effect, 0)), 0, 4);
    const seen = new Set();
    for (const record of saved.pieces.slice(0, LIMIT)) {
      const asset = record && assets[record.kind];
      if (!asset?.size || !Number.isSafeInteger(record.id) || record.id < 1 || record.id >= Number.MAX_SAFE_INTEGER || seen.has(record.id)) continue;
      const piece = {
        id: record.id, kind: asset.id, x: finite(record.x, 0), z: finite(record.z, 0),
        scale: clamp(finite(record.scale, 1), .4, 2.5), yaw: finite(record.yaw, 0) % TAU,
        lift: asset.flying ? Math.max(0, finite(record.lift, asset.lift)) : 0, support: record.support
      };
      constrain(piece, asset);
      scene.pieces.push(piece);
      seen.add(piece.id);
      scene.next = Math.max(scene.next, piece.id + 1);
    }
    const byId = new Map(scene.pieces.map(piece => [piece.id, piece]));
    for (const piece of scene.pieces) {
      let next = byId.get(piece.support);
      const path = new Set([piece.id]);
      while (next && !path.has(next.id)) {
        path.add(next.id);
        next = byId.get(next.support);
      }
      if (next || !byId.has(piece.support)) piece.support = null;
    }
    return scene;
  }

  function serialize(scene, assets) {
    const pieces = scene.pieces.filter(p => !assets[p.kind]?.temporary);
    const ids = new Set(pieces.map(piece => piece.id));
    return { ground: scene.ground, effect: scene.effect, pieces: pieces.map(piece => ({
      ...piece, support: ids.has(piece.support) ? piece.support : null
    })) };
  }

  function heightLimit(piece, asset) {
    const reach = Math.hypot(piece.x, piece.z) + asset.size[0] * piece.scale * .48;
    return Math.max(0, CENTER + Math.sqrt(Math.max(0, (RADIUS - .045) ** 2 - reach ** 2)) - asset.size[1] * piece.scale);
  }

  function constrain(piece, asset) {
    const half = asset.size[0] * piece.scale * .46;
    const top = asset.size[1] * piece.scale;
    const ceilingRadius = Math.sqrt(Math.max(.05, (RADIUS - .05) ** 2 - Math.max(0, top - CENTER) ** 2));
    const max = Math.max(0, Math.min(FLOOR, ceilingRadius) - half);
    const distance = Math.hypot(piece.x, piece.z);
    if (distance > max) {
      piece.x *= max / distance;
      piece.z *= max / distance;
    }
    piece.lift = asset.flying ? clamp(piece.lift, 0, heightLimit(piece, asset)) : 0;
  }

  function automatic(scene, asset, assets, random = Math.random) {
    for (let attempt = 0; attempt < 28; attempt++) {
      const angle = random() * TAU, radius = Math.sqrt(random()) * 1.48;
      const x = radius * Math.cos(angle), z = radius * Math.sin(angle);
      if (scene.pieces.every(p => Math.hypot(p.x - x, p.z - z) > .12 + (assets[p.kind].size[0] * p.scale + asset.size[0]) * .48)) return {x, z};
    }
    const angle = random() * TAU, radius = Math.sqrt(random()) * 1.54;
    return {x: radius * Math.cos(angle), z: radius * Math.sin(angle)};
  }

  function add(scene, asset, placement, assets, random = Math.random) {
    if (scene.pieces.length >= LIMIT || !asset?.size) return null;
    const {x, z, lift = asset.lift ?? 0, support = null} = placement || automatic(scene, asset, assets, random);
    const piece = {id: scene.next++, kind: asset.id, x, z, scale: 1, yaw: 0, lift, support: null};
    constrain(piece, asset);
    scene.pieces.push(piece);
    attach(scene, piece, support, assets);
    return piece;
  }

  function height(scene, piece, assets) {
    let base = 0, current = piece;
    for (let depth = 0; depth < LIMIT; depth++) {
      const parent = scene.pieces.find(p => p.id === current.support);
      if (!parent) return base + current.lift;
      base += assets[parent.kind].size[1] * parent.scale * assets[parent.kind].top;
      current = parent;
    }
    return base;
  }

  function canStack(scene, piece, target, assets) {
    if (!target || target.id === piece.id) return false;
    let parent = target;
    while (parent) {
      if (parent.id === piece.id) return false;
      parent = scene.pieces.find(p => p.id === parent.support);
    }
    const y = height(scene, target, assets) + assets[target.kind].size[1] * target.scale * assets[target.kind].top;
    return y <= heightLimit(piece, assets[piece.kind]) + .015;
  }

  function attach(scene, piece, support, assets) {
    const target = scene.pieces.find(p => p.id === support);
    piece.support = canStack(scene, piece, target, assets) ? support : null;
  }

  function releaseDependents(scene, id, assets) {
    for (const child of scene.pieces.filter(p => p.support === id)) {
      child.support = null;
      child.lift = assets[child.kind].lift ?? 0;
      constrain(child, assets[child.kind]);
    }
  }

  function move(scene, piece, placement, assets) {
    releaseDependents(scene, piece.id, assets);
    piece.x = placement.x;
    piece.z = placement.z;
    if (Number.isFinite(placement.lift)) piece.lift = placement.lift;
    constrain(piece, assets[piece.kind]);
    attach(scene, piece, placement.support, assets);
  }

  function resize(scene, piece, scale, assets) {
    const asset = assets[piece.kind], requested = clamp(scale, .4, 2.5);
    const top = height(scene, piece, assets) + asset.size[1] * piece.scale * asset.top;
    const cluster = scene.pieces.filter(p => {
      let parent = scene.pieces.find(q => q.id === p.support);
      while (parent && parent !== piece) parent = scene.pieces.find(q => q.id === parent.support);
      return parent === piece;
    });
    let growth = Infinity;
    for (const child of cluster) {
      const clearance = heightLimit(child, assets[child.kind]) - height(scene, child, assets);
      growth = Math.min(growth, (clearance + top - height(scene, piece, assets)) / (asset.size[1] * asset.top));
    }
    piece.scale = clamp(Math.min(requested, growth), .4, 2.5);
    constrain(piece, asset);
    if (piece.support !== null) attach(scene, piece, piece.support, assets);
  }

  function turn(piece, angle) { piece.yaw = (piece.yaw + angle) % TAU; }

  function raise(scene, piece, lift, assets) {
    if (!assets[piece.kind].flying) return;
    piece.support = null;
    const prior = piece.lift;
    piece.lift = lift;
    constrain(piece, assets[piece.kind]);
    const excessive = scene.pieces.some(child => {
      let parent = scene.pieces.find(p => p.id === child.support);
      while (parent && parent !== piece) parent = scene.pieces.find(p => p.id === parent.support);
      return parent && height(scene, child, assets) > heightLimit(child, assets[child.kind]);
    });
    if (excessive && piece.lift > prior) piece.lift = prior;
  }

  function remove(scene, id, assets) {
    releaseDependents(scene, id, assets);
    scene.pieces = scene.pieces.filter(p => p.id !== id);
  }

  function createWater(random = Math.random) {
    const particles = Array.from({length: PARTICLES}, (_, i) => {
      const angle = random() * TAU, r = Math.sqrt(random()) * FLOOR * .98;
      return {
        x: Math.cos(angle) * r, z: Math.sin(angle) * r,
        y: i % 5 === 0 ? .34 + random() * 1.8 : .026,
        vx: 0, vy: 0, vz: 0, seed: random(), turn: random() * TAU
      };
    });
    return { particles, time: 0, current: [0, 0, 0], energy: 0, spin: 0, gravity: [0, -1, 0], idle: 0 };
  }

  function stir(water, x, y, z, spin = 0) {
    const power = Math.min(1.8, Math.hypot(x, y, z) + Math.abs(spin) * .4);
    water.energy = Math.min(2.3, water.energy + power * .44);
    water.current[0] = clamp(water.current[0] + x, -3.2, 3.2);
    water.current[1] = clamp(water.current[1] + y, -2, 2);
    water.current[2] = clamp(water.current[2] + z, -3.2, 3.2);
    water.spin = clamp(water.spin + spin, -3.6, 3.6);
  }

  const drift = [[.67, .48, 1.1], [.42, .99, 2.3], [1, .36, 4.2], [.53, .63, 1.7], [.75, .81, 2.85]];
  function advanceWater(water, dt, effect) {
    const [fall, sway, turnRate] = drift[effect];
    water.time += dt;
    water.energy *= Math.exp(-dt * 1.65);
    water.spin *= Math.exp(-dt * 1.85);
    water.current = water.current.map(v => v * Math.exp(-dt * 3.6));
    const [gx, gy, gz] = water.gravity, [fx, fy, fz] = water.current;
    const wall = RADIUS - .052, drag = Math.exp(-2.25 * dt);
    const idle = Math.floor(water.time / .8);
    if (idle !== water.idle) {
      water.idle = idle;
      for (let n = 0; n < 4; n++) {
        const p = water.particles[(idle * 17 + n * 121) % PARTICLES];
        p.vy += .34 + n * .11;
      }
    }
    for (const p of water.particles) {
      const phase = p.seed * 53 + water.time * (1.8 + p.seed);
      const wave = Math.sin(phase) * sway;
      const lift = water.energy * (1.15 + Math.sin(phase * .57) * 1.5);
      p.vx = p.vx * drag + (gx * fall + fx * 1.6 - p.z * water.spin + wave * (.12 + water.energy * .38)) * dt;
      p.vy = p.vy * drag + (gy * fall + fy + lift) * dt;
      p.vz = p.vz * drag + (gz * fall + fz * 1.6 + p.x * water.spin + Math.cos(phase) * .2 * sway) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.turn += dt * (turnRate * (.4 + p.seed) + water.spin * .8) * Math.min(1, .04 + p.y * 5 + water.energy);
      if (p.y < .026) {
        p.y = .026;
        p.vy = Math.max(0, -p.vy * .10 - .028);
        p.vx *= 1 - .033 * Math.max(0, -gy);
        p.vz *= 1 - .033 * Math.max(0, -gy);
      }
      const fromCenter = p.y - CENTER;
      const len = Math.hypot(p.x, fromCenter, p.z);
      if (len > wall) {
        const nx = p.x / len, ny = fromCenter / len, nz = p.z / len;
        p.x = nx * wall;
        p.y = Math.max(.026, CENTER + ny * wall);
        p.z = nz * wall;
        const outward = Math.max(0, p.vx * nx + p.vy * ny + p.vz * nz) * 1.34;
        p.vx -= nx * outward;
        p.vy -= ny * outward;
        p.vz -= nz * outward;
      }
    }
  }

  return { LIMIT, PHOTO_LIMIT, PARTICLES, RADIUS, CENTER, FLOOR, TAU, clamp, create, serialize, add, move, remove,
    resize, turn, raise, height, heightLimit, canStack, constrain, createWater, stir, advanceWater };
})();
if (typeof module === 'object') module.exports = SnowGlobe;
