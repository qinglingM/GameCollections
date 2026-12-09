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
  const zones = [
    { x: 315, z: -13, length: 78, width: 73, bonus: 25 },
    { x: 507, z: 28, length: 104, width: 87, bonus: 50 },
    { x: 751, z: 8, length: 62, width: 68, bonus: 100 }
  ];
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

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
    state.trail = [];
    state.time = state.driveTime = state.accumulator = state.renderAlpha = 0;
    state.input = { x: 0, z: 0 };
  }

  function create() {
    const state = { score: 0, longest: 0, shots: [], totalShots: 3 };
    prepare(state);
    return state;
  }

  function wind(state) {
    if (state.phase !== 'ready') return false;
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
    const tx = neutralPivot.x + pumping * (16 * Math.sin(beat) + 9 * Math.sin(t * 13.2) + state.input.x * 26);
    const ty = neutralPivot.y + 4 * clearance - (striking ? 7 : 0) + pumping * 6 * Math.sin(t * 10.3);
    const tz = -40 * clearance + pumping * (6 * Math.sin(t * 7.8) + state.input.z * 16);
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

  function launch(state) {
    const { ball } = state, head = state.nodes.at(-1);
    const vx = (head.x - head.px) / stepTime;
    if (vx < 75 || Math.hypot(head.x - ball.x, head.y - ball.y, head.z) > 21) return false;
    ball.vx = clamp(vx * 1.63 + 54, 140, 1040);
    ball.vy = clamp((head.y - head.py) / stepTime * .24 + 52, 23, 105);
    ball.vz = clamp((head.z - head.pz) / stepTime * .58 - head.z * 2.2, -165, 165);
    state.phase = 'roll';
    state.time = 0;
    state.trail.push({ x: ball.x, y: ball.y, z: ball.z });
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
        ball.vz *= .88;
      } else {
        ball.vy = 0;
        const speed = Math.hypot(ball.vx, ball.vz);
        if (speed > 0) {
          const sand = Math.abs(ball.z) > 64 + .039 * ball.x;
          const k = Math.max(0, 1 - (sand ? 470 : 155) * stepTime / speed - (sand ? .58 : .18) * stepTime);
          ball.vx *= k;
          ball.vz *= k;
        }
      }
    }
    state.distance = Math.max(0, ball.x / unitsPerMetre);
    if (ball.x - state.trail.at(-1).x > 14) {
      state.trail.push({ x: ball.x, y: ball.y, z: ball.z });
      if (state.trail.length > 32) state.trail.shift();
    }
    return ball.y === ballRadius && Math.hypot(ball.vx, ball.vz) < 3 || state.time >= 6.8;
  }

  function endShot(state, hit) {
    const { ball } = state;
    const landed = hit && zones.find(zone => ((ball.x - zone.x) / zone.length) ** 2 + ((ball.z - zone.z) / zone.width) ** 2 <= 1);
    const distance = Math.round(state.distance * 10) / 10;
    const bonus = landed ? landed.bonus : 0;
    const points = Math.round(distance) + bonus;
    state.shots.push({ distance, bonus, points, hit });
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

  return { create, wind, steer, advance, next, tee, ballRadius, neutralPivot, zones, unitsPerMetre };
})();
