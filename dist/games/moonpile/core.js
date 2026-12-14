'use strict';
// Units are relative to the base stone. Time is measured in active seconds.
(function(scope){
  const styles = 5, visibleLayers = 24, swingRange = 1.85;
  const base = {x:0, y:0, z:0, r:1.62, h:.32};

  function nextStone(state) {
    const r = .82 + .48 * state.random();
    state.next = {
      r, h:r * .345, style:state.stack.length % styles,
      speed:1.45 + 1.3 * state.random(), offset:(state.random() - .5) * 1.2
    };
  }

  function create(random = Math.random) {
    const state = {phase:'swing', stack:[], time:0, fall:0, piece:null, load:0, random};
    nextStone(state);
    return state;
  }

  function top(state) {
    return state.stack.at(-1) || base;
  }

  function moving(state) {
    const support = top(state), axis = state.stack.length % 2;
    const {r, h, style, speed, offset} = state.next;
    const swing = swingRange * Math.sin(state.time * speed + offset);
    return {
      x:support.x + (axis ? 0 : swing), z:support.z + (axis ? swing : 0),
      y:support.y + support.h + h + 1.28, r, h, style
    };
  }

  function surfaceHeight(stone, x, z) {
    const radiusSquared = ((x - stone.x) / stone.r) ** 2 + ((z - stone.z) / (stone.r * .88)) ** 2;
    return stone.y + stone.h * Math.sqrt(Math.max(0, 1 - radiusSquared));
  }

  function supportLoad(stone, x, z) {
    return Math.hypot((x - stone.x) / (stone.r * .78), (z - stone.z) / (stone.r * .70));
  }

  function weakestJoint(state, piece) {
    let mass = 0, momentX = 0, momentZ = 0, weakest;
    // The projection at each contact includes the mass of every stone above it.
    for (let index = state.stack.length; index >= 0; index--) {
      const upper = state.stack[index] || piece, lower = state.stack[index - 1] || base;
      const stoneMass = upper.r ** 2 * upper.h;
      mass += stoneMass;
      momentX += upper.x * stoneMass;
      momentZ += upper.z * stoneMass;
      const centerX = momentX / mass, centerZ = momentZ / mass;
      const edge = Math.min(1, supportLoad(lower, upper.x, upper.z));
      const footprint = 1 - .16 * edge ** 2;
      const load = supportLoad(lower, centerX, centerZ) / footprint;
      if (!weakest || load > weakest.load) {
        weakest = {index, load, lower, centerX, centerZ};
      }
    }
    return weakest;
  }

  function drop(state) {
    if (state.phase !== 'swing') return false;
    const support = top(state), piece = moving(state);
    state.piece = piece;
    state.startY = piece.y;
    state.landing = surfaceHeight(support, piece.x, piece.z) + piece.h * .79;
    state.phase = 'fall';
    state.fall = 0;
    return true;
  }

  function startSlide(state, support) {
    const {x, z} = state.piece;
    const dx = x - support.x, dz = z - support.z, distance = Math.hypot(dx, dz);
    const forwardX = dx / distance, forwardZ = dz / distance;
    const speed = 2.45;
    const rim = support.r / Math.hypot(forwardX, forwardZ / .88);
    state.slide = {x, z, forwardX, forwardZ, speed, rimTime:Math.max(0, (rim - distance) / speed)};
    state.phase = 'slip';
    state.fall = 0;
    return 'slip';
  }

  function startCollapse(state, joint) {
    const {lower, centerX, centerZ, load, index} = joint;
    const dx = centerX - lower.x, dz = centerZ - lower.z, length = Math.hypot(dx, dz);
    const x = lower.x + dx / load, z = lower.z + dz / load;
    state.collapse = {
      first:index, x, y:surfaceHeight(lower, x, z), z,
      forwardX:dx / length, forwardZ:dz / length, progress:0
    };
    state.phase = 'collapse';
    state.fall = 0;
    return 'collapse';
  }

  function settle(state) {
    const piece = state.piece, support = top(state);
    const joint = weakestJoint(state, piece);
    if (supportLoad(support, piece.x, piece.z) > 1 || joint.load > 1 && joint.index === state.stack.length) {
      return startSlide(state, support);
    }
    state.load = joint.load;
    if (joint.load > 1) return startCollapse(state, joint);

    state.stack.push(piece);
    state.piece = null;
    state.fall = state.time = 0;
    state.phase = 'swing';
    nextStone(state);
    return 'land';
  }

  function slide(state) {
    const piece = state.piece, t = state.fall;
    const {x, z, forwardX, forwardZ, speed, rimTime} = state.slide;
    piece.x = x + forwardX * speed * t;
    piece.z = z + forwardZ * speed * t;
    piece.y = surfaceHeight(top(state), piece.x, piece.z) + piece.h * .79 - 9 * Math.max(0, t - rimTime) ** 2;
    piece.tilt = {angle:Math.min(1.25, t * 1.75), forwardX, forwardZ};
  }

  function advance(state, dt) {
    if (state.phase === 'swing') { state.time += dt; return; }
    if (state.phase === 'result') return;
    state.fall += dt;
    if (state.phase === 'fall') {
      state.piece.y = Math.max(state.landing, state.startY - 11 * state.fall ** 2);
      if (state.piece.y === state.landing) return settle(state);
      return;
    }
    if (state.phase === 'slip') {
      slide(state);
      if (state.fall < state.slide.rimTime + .65) return;
      state.piece = null;
    } else {
      state.collapse.progress = Math.min(1, state.fall / 1.18);
      if (state.collapse.progress < 1) return;
    }
    state.phase = 'result';
    return 'lose';
  }

  function pose(state, stone, index) {
    const fall = state.collapse;
    if (!fall || index < fall.first) return stone;
    const {x, y, z, forwardX, forwardZ, progress} = fall;
    const angle = 1.47 * progress * (.26 + .74 * progress);
    const dx = stone.x - x, dy = stone.y - y, dz = stone.z - z;
    const along = dx * forwardX + dz * forwardZ;
    const spread = progress ** 3 * (.3 + (index - fall.first) % 3 * .23);
    const shift = along * (Math.cos(angle) - 1) + dy * Math.sin(angle) + spread;
    const tiltedY = y + dy * Math.cos(angle) - along * Math.sin(angle) - .68 * progress ** 3;
    const roll = angle + spread * .5;
    const lowestCenter = base.y - base.h + Math.hypot(stone.h * Math.cos(roll), stone.r * Math.sin(roll));
    return {
      ...stone, x:stone.x + forwardX * shift, z:stone.z + forwardZ * shift,
      y:Math.max(lowestCenter, tiltedY), tilt:{angle:roll, forwardX, forwardZ}
    };
  }

  function visible(state) {
    const first = Math.max(0, state.stack.length - visibleLayers);
    return state.stack.slice(first).map((stone, i) => pose(state, stone, first + i));
  }

  function active(state) {
    if (state.phase === 'swing') return moving(state);
    if (state.piece) return pose(state, state.piece, state.stack.length);
    return null;
  }

  function view(state) {
    const support = top(state);
    let x = support.x, y = support.y, z = support.z;
    if (state.collapse) {
      const falling = active(state), progress = state.collapse.progress;
      const follow = Math.min(1, .36 + support.y * .14) * progress;
      x += (falling.x - x) * follow;
      y += (falling.y - y) * follow;
      z += (falling.z - z) * follow;
    }
    const lift = Math.max(0, y - 4), track = lift > 0 || state.collapse ? 1 : .48;
    return {x:x * track, y, z:z * track, lift};
  }

  scope.Moonpile = {styles, visibleLayers, base, create, top, visible, active, view, surfaceHeight, moving, drop, advance};
})(typeof module === 'object' && module.exports ? module.exports : window);
