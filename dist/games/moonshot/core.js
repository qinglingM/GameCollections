'use strict';

const Moonshot = (() => {
  const stepTime = 1 / 240;
  const unitsPerMetre = 16;
  const ballRadius = 8.5;
  const tee = { x: 0, y: ballRadius, z: 0 };
  const lengths = [36, 39, 45];
  const neutralPivot = { x: -20, y: 128, z: 0 };
  const windupTime = 1.44;
  const strikingTime = .72;
  const maxBearing = 42;
  const bearingSeparation = 12;
  const trailLimit = 48;
  const randomSample = new Uint32Array(1);
  const zones = [
    { x: 940, z: 28, length: 145, width: 120, bonus: 25 },
    { x: 1220, z: -155, length: 150, width: 140, bonus: 50 },
    { x: 1940, z: 95, length: 135, width: 120, bonus: 100 }
  ];
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const fairwayHalfWidth = x => 64 + .18 * Math.max(0, x);
  const distanceFromTee = point => Math.hypot(point.x - tee.x, point.z - tee.z) / unitsPerMetre;

  function randomUnit() {
    return crypto.getRandomValues(randomSample)[0] / 0x100000000;
  }

  function makeArm(pivot) {
    let { x, y, z } = pivot;
    return lengths.map((length, i) => {
      const angle = -.07 - i * .055;
      x += Math.sin(angle) * length;
      y -= Math.cos(angle) * length;
      return { x, y, z, px: x, py: y, pz: z };
    });
  }

  function prepare(state) {
    state.phase = 'ready';
    state.pivot = { ...neutralPivot };
    state.nodes = makeArm(state.pivot);
    state.ball = { ...tee };
    state.distance = 0;
    state.bearing = null;
    state.trail = [];
    state.time = state.driveTime = state.accumulator = state.renderAlpha = 0;
    state.input = { x: 0, z: 0 };
  }

  function create(random = randomUnit) {
    const state = { score: 0, longest: 0, shots: [], totalShots: 3, random };
    prepare(state);
    return state;
  }

  function restart(state) {
    state.score = state.longest = 0;
    state.shots.length = 0;
    prepare(state);
  }

  function wind(state) {
    if (state.phase !== 'ready') return false;
    state.swingSide = state.random() < .5 ? -1 : 1;
    state.swingPhase = (state.random() - .5) * 1.1;
    state.phase = 'wind';
    state.time = state.accumulator = 0;
    return true;
  }

  function steer(state, x, z) {
    if (state.phase === 'wind') {
      state.input.x = clamp(x, -1, 1);
      state.input.z = clamp(z, -1, 1);
    }
  }

  function armStep(state) {
    const { pivot, nodes } = state;
    const winding = state.phase === 'wind';
    const striking = state.phase === 'strike';
    const driving = winding || striking;
    state.driveTime += stepTime;
    const t = state.driveTime;
    // Wind up beside the ball before the joint slides back into its hitting line.
    const clearance = winding ? Math.min(1, Math.max(0, windupTime - t)) : 0;
    const pumping = winding ? 1 : striking ? Math.max(0, 1 - state.time * 2.35) : 0;
    const beat = t * (8.7 + state.shots.length * .31);
    const phase = state.swingPhase;
    const tx = neutralPivot.x + pumping * (16 * Math.sin(beat + phase) + 9 * Math.sin(t * 13.2 + phase) + state.input.x * 26);
    const ty = neutralPivot.y + 4 * clearance - (striking ? 7 : 0) + pumping * 6 * Math.sin(t * 10.3);
    const tz = state.swingSide * (-40 * clearance + pumping * 6 * Math.sin(t * 7.8)) + pumping * state.input.z * 16;
    pivot.x += (tx - pivot.x) * .051;
    pivot.y += (ty - pivot.y) * .071;
    pivot.z += (tz - pivot.z) * .053;
    for (const node of nodes) {
      const vx = (node.x - node.px) * (driving ? .999 : .996);
      const vy = (node.y - node.py) * .999;
      const vz = (node.z - node.pz) * .997;
      node.px = node.x; node.py = node.y; node.pz = node.z;
      node.x += vx;
      node.y += vy - 1510 * stepTime ** 2;
      node.z += vz;
    }
    for (let pass = 0; pass < 12; pass++) {
      for (let i = 0; i < lengths.length; i++) {
        const end = nodes[i], start = i ? nodes[i - 1] : pivot;
        const dx = end.x - start.x, dy = end.y - start.y, dz = end.z - start.z;
        const distance = Math.hypot(dx, dy, dz) || 1;
        const correction = (1 - lengths[i] / distance) * (i ? .5 : 1);
        end.x -= dx * correction; end.y -= dy * correction; end.z -= dz * correction;
        if (i) {
          start.x += dx * correction; start.y += dy * correction; start.z += dz * correction;
        }
      }
    }
  }

  function drawBearing(state) {
    const sample = state.random(), last = state.lastBearing;
    if (last === undefined) return (2 * sample - 1) * maxBearing;
    // Sample both remaining intervals uniformly, leaving a visible gap from the previous shot.
    const nearLeft = Math.max(-maxBearing, last - bearingSeparation);
    const nearRight = Math.min(maxBearing, last + bearingSeparation);
    const leftWidth = nearLeft + maxBearing;
    const offset = sample * (leftWidth + maxBearing - nearRight);
    return offset < leftWidth ? offset - maxBearing : nearRight + offset - leftWidth;
  }

  function launch(state) {
    const { ball } = state, head = state.nodes.at(-1);
    const impactSpeed = (head.x - head.px) / stepTime;
    if (impactSpeed < 75 || Math.hypot(head.x - ball.x, head.y - ball.y, head.z) > 21) return false;

    state.bearing = state.lastBearing = drawBearing(state);
    const direction = state.bearing * Math.PI / 180;
    const strength = state.random();
    const speed = Math.sqrt(530 ** 2 * (1 - strength) + 1060 ** 2 * strength);
    ball.vx = Math.cos(direction) * speed;
    ball.vy = 34 + 41 * state.random();
    ball.vz = Math.sin(direction) * speed;
    state.phase = 'roll';
    state.time = 0;
    state.trail.push({ ...tee });
    return true;
  }

  function roll(state) {
    const ball = state.ball;
    ball.px = ball.x; ball.py = ball.y; ball.pz = ball.z;
    ball.x += ball.vx * stepTime;
    ball.y += ball.vy * stepTime;
    ball.z += ball.vz * stepTime;
    ball.vy -= 442 * stepTime;
    if (ball.y <= ballRadius) {
      ball.y = ballRadius;
      if (ball.vy < -29) {
        ball.vy *= -.32;
        ball.vx *= .9;
        ball.vz *= .9;
      } else {
        ball.vy = 0;
        const speed = Math.hypot(ball.vx, ball.vz);
        if (speed > 0) {
          const rough = Math.abs(ball.z) > fairwayHalfWidth(ball.x);
          const resistance = rough ? 220 + .28 * speed : 104 + .12 * speed;
          const retainedSpeed = Math.max(0, speed - resistance * stepTime) / speed;
          ball.vx *= retainedSpeed;
          ball.vz *= retainedSpeed;
        }
      }
    }
    state.distance = distanceFromTee(ball);
    const previous = state.trail.at(-1);
    if (Math.hypot(ball.x - previous.x, ball.z - previous.z) > 32) {
      state.trail.push({ x: ball.x, y: ball.y, z: ball.z });
      if (state.trail.length > trailLimit) state.trail.shift();
    }
    return ball.y === ballRadius && ball.vx === 0 && ball.vy === 0 && ball.vz === 0;
  }

  function endShot(state, hit) {
    const { ball } = state;
    const landed = hit && zones.find(zone => ((ball.x - zone.x) / zone.length) ** 2 + ((ball.z - zone.z) / zone.width) ** 2 <= 1);
    state.distance = hit ? distanceFromTee(ball) : 0;
    if (hit) state.trail.push({ x: ball.x, y: ball.y, z: ball.z });
    const distance = Math.round(state.distance * 10) / 10;
    const bonus = landed ? landed.bonus : 0;
    const points = Math.round(distance) + bonus;
    state.shots.push({ distance, bonus, points, hit, bearing:state.bearing });
    state.longest = Math.max(state.longest, distance);
    state.score += points;
    state.phase = state.shots.length === state.totalShots ? 'result' : 'between';
    return state.phase;
  }

  function advance(state, dt) {
    if (!['wind', 'strike', 'roll'].includes(state.phase)) return [];
    const events = [];
    state.accumulator += Math.min(.0625, Math.max(0, dt));
    while (state.accumulator >= stepTime) {
      state.accumulator -= stepTime;
      state.time += stepTime;
      if (state.phase !== 'roll' || state.time < 1.7) armStep(state);
      if (state.phase === 'wind') {
        if (state.time >= windupTime) {
          state.phase = 'strike';
          state.time = 0;
          events.push('strike-window');
        }
        continue;
      }
      if (state.phase === 'strike') {
        if (launch(state)) events.push('strike');
        else if (state.time >= strikingTime) {
          events.push(endShot(state, false));
          break;
        }
      } else if (roll(state)) {
        events.push(endShot(state, true));
        break;
      }
    }
    state.renderAlpha = clamp(state.accumulator / stepTime, 0, 1);
    return events;
  }

  function next(state) {
    if (state.phase === 'between') prepare(state);
  }

  return { create, restart, wind, steer, advance, next, tee, ballRadius, neutralPivot, zones, unitsPerMetre, fairwayHalfWidth, trailLimit };
})();
