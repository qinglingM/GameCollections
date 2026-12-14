'use strict';

const CloudLantern = (() => {
  const referenceSpeed = 4.2;
  const trackCenter = .5;
  const pivot = { x: 0, y: 3.13 };
  const rodLength = 1.18;
  const minTravel = .045;
  const heightFor = speed => 10 + 160 * (speed / referenceSpeed) ** 1.15;
  const glow = state => -Math.expm1(-state.peakSpeed / referenceSpeed);
  const armAngle = trackPosition => (trackPosition - trackCenter) * Math.PI;

  function hangingLantern(trackPosition) {
    const angle = armAngle(trackPosition), length = rodLength + .36;
    return { x: pivot.x + length * Math.sin(angle), y: pivot.y - length * Math.cos(angle), angle };
  }

  function create() {
    return {
      phase: 'ready', trackPosition: trackCenter, ball: trackCenter, rotation: 0, speed: 0, peakSpeed: 0, travel: 0, idle: 0,
      time: 0, height: 0, lantern: hangingLantern(trackCenter)
    };
  }

  function roll(state, position, elapsed) {
    if (state.phase !== 'ready' || !Number.isFinite(position) || !Number.isFinite(elapsed) || elapsed <= 0) return false;
    const distance = position - state.trackPosition;
    if (!distance) return false;
    // One visible span is one game metre, even when the rails continue offscreen.
    const measured = Math.abs(distance) / elapsed;
    state.trackPosition = position;
    state.ball = Math.max(0, Math.min(1, state.ball + distance));
    state.lantern = hangingLantern(position);
    state.rotation += distance * 34;
    state.travel += Math.abs(distance);
    state.idle = 0;
    state.speed = measured + (state.speed - measured) * .64 * Math.exp(-elapsed / .055);
    state.peakSpeed = Math.max(state.peakSpeed, state.speed);
    return true;
  }

  function cancel(state) {
    if (state.phase === 'ready') Object.assign(state, { speed: 0, peakSpeed: 0, travel: 0, idle: 0 });
  }

  function release(state) {
    if (state.phase !== 'ready' || state.travel < minTravel) return false;
    state.phase = 'rise';
    const { angle } = state.lantern;
    state.launch = { ...state.lantern, angle: Math.atan2(Math.sin(angle), Math.cos(angle)) };
    state.lantern.angle = state.launch.angle;
    state.apex = heightFor(state.peakSpeed);
    state.duration = 1.3 + 1.55 * glow(state);
    return true;
  }

  function advance(state, dt) {
    const elapsed = Math.max(0, dt);
    if (state.phase === 'ready' && state.speed > 0) {
      const fading = Math.min(elapsed, Math.max(0, state.idle + elapsed - .095));
      state.idle += elapsed;
      state.speed *= Math.exp(-fading / .10);
      if (state.speed < .005) state.speed = 0;
    }
    if (state.phase !== 'rise') return false;

    state.time = Math.min(state.duration, state.time + elapsed);
    const progress = state.time / state.duration;
    state.height = state.apex * progress * (2 - progress);
    state.lantern.y = state.launch.y + state.height;
    state.lantern.x = state.launch.x * (1 - .7 * progress) + Math.sin(progress * 3.7) * .45;
    state.lantern.angle = state.launch.angle * (1 - progress) + .12 * Math.sin(progress * 5);
    if (progress < 1) return false;
    state.score = Math.round(state.apex);
    state.phase = 'result';
    return true;
  }

  return { create, roll, cancel, release, advance, glow, referenceSpeed, pivot, rodLength, armAngle };
})();

if (typeof module === 'object' && module.exports) module.exports = CloudLantern;
