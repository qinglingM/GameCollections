'use strict';

const CloudLantern = (() => {
  const step = 1 / 240;
  const windTime = 4;
  const lengths = [.78, .78, .84];
  const reach = lengths.reduce((sum, length) => sum + length, 0);
  const anchor = { x: 0, y: 3.02 };
  const bands = [
    { y: 26, x: -1.25, width: 1.33, push: 4.8 },
    { y: 65, x: 1.17, width: 1.34, push: 6.8 },
    { y: 121, x: 2.58, width: 1.55, push: 8.8 }
  ];
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const copy = p => ({ x: p.x, y: p.y });

  function create() {
    let y = anchor.y;
    const joints = lengths.map(length => {
      y -= length;
      return { x: 0, y, px: 0, py: y };
    });
    return {
      phase: 'ready', joints, time: 0, accum: 0, charge: 0, peak: 0, height: 0,
      lantern: copy(joints.at(-1)), lift: bands.map(band => ({ ...band, crossed: false, caught: false }))
    };
  }

  function position(state, x, y) {
    if (state.phase !== 'ready') return false;
    const nodes = state.joints;
    y = clamp(y, anchor.y - reach, anchor.y + reach * .74);
    x = clamp(x, -reach, reach);
    const radius = Math.hypot(x, y - anchor.y);
    if (radius > reach * .998) {
      x *= reach * .998 / radius;
      y = anchor.y + (y - anchor.y) * reach * .998 / radius;
    }
    // Keep the links rigid while placing the lantern at the drag point.
    if (Math.abs(x) < .04 && Math.abs(nodes[0].x) < .04 && y > anchor.y - reach + .09) {
      nodes[0].x = .1;
      nodes[1].x = -.17;
    }
    for (let pass = 0; pass < 10; pass++) {
      const end = nodes.at(-1);
      end.x = x;
      end.y = y;
      for (let i = nodes.length - 2; i >= 0; i--) placeAt(nodes[i], nodes[i + 1], lengths[i + 1]);
      for (let i = 0; i < nodes.length; i++) placeAt(nodes[i], nodes[i - 1] ?? anchor, lengths[i]);
    }
    for (const node of nodes) {
      node.px = node.x;
      node.py = node.y;
    }
    state.lantern = copy(nodes.at(-1));
    return true;
  }

  function placeAt(point, base, length) {
    const dx = point.x - base.x, dy = point.y - base.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1e-6) {
      point.y = base.y - length;
      return;
    }
    point.x = base.x + dx * length / distance;
    point.y = base.y + dy * length / distance;
  }

  function release(state) {
    if (state.phase !== 'ready') return false;
    state.phase = 'wind';
    state.accum = 0;
    const end = state.joints.at(-1);
    end.px += .0018 * (end.x < 0 ? 1 : -1);
    return true;
  }

  function swing(state) {
    const { joints } = state, last = joints.at(-1);
    const beforeX = last.x - last.px, beforeY = last.y - last.py;
    for (const p of joints) {
      const vx = (p.x - p.px) * .99955, vy = (p.y - p.py) * .99955;
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy - 10.3 * step ** 2;
    }
    for (let pass = 0; pass < 10; pass++) {
      for (let i = 0; i < joints.length; i++) {
        const p = joints[i], q = joints[i - 1] || anchor;
        const dx = p.x - q.x, dy = p.y - q.y;
        const distance = Math.hypot(dx, dy) || 1;
        const correction = (1 - lengths[i] / distance) * (i ? .5 : 1);
        p.x -= dx * correction; p.y -= dy * correction;
        if (i) { q.x += dx * correction; q.y += dy * correction; }
      }
    }
    const speed = Math.hypot(last.x - last.px, last.y - last.py) / step;
    const change = Math.hypot(last.x - last.px - beforeX, last.y - last.py - beforeY) / step;
    state.charge = clamp(state.charge + step * (speed * .032 + change * .28), 0, 1);
    state.lantern = copy(last);
  }

  function launch(state) {
    const tip = state.joints.at(-1), root = state.joints.at(-2);
    const { charge } = state;
    const sideways = (tip.x - tip.px) / step;
    const orientation = tip.x - root.x;
    state.phase = 'rise';
    state.time = 0;
    state.startY = tip.y;
    state.lantern = {
      x: tip.x, y: tip.y,
      vx: clamp(sideways * .59 + orientation, -3.5, 3.5),
      vy: 12.2 + 25 * charge,
      angle: clamp((tip.x - root.x) * .63, -.72, .72)
    };
  }

  function fly(state, events) {
    const { lantern: p, charge } = state;
    const remaining = Math.max(0, 1 - state.time / (1.32 + charge * 1.3));
    const previous = state.height;
    const drift = Math.sin(state.height * .072 + .8) * .87;
    p.vx += (drift - p.vx * .43 - p.x * .12) * step;
    p.vy += ((16 + charge * 32) * remaining - 12.8) * step;
    p.x += p.vx * step;
    p.y += p.vy * step;
    p.angle += (clamp(-p.vx * .23, -.64, .64) - p.angle) * .075;
    state.height = Math.max(0, p.y - state.startY);
    state.peak = Math.max(state.peak, state.height);
    for (const band of state.lift) {
      if (band.crossed || previous >= band.y || state.height < band.y) continue;
      band.crossed = true;
      if (Math.abs(p.x - band.x) <= band.width) {
        band.caught = true;
        p.vy += band.push;
        events.push('lift');
      }
    }
    if (p.vy <= 0 || state.time > 16) {
      state.phase = 'result';
      state.score = Math.round(state.peak);
      events.push('result');
    }
  }

  function advance(state, dt) {
    if (state.phase !== 'wind' && state.phase !== 'rise') return [];
    state.accum += clamp(dt, 0, .075);
    const events = [];
    while (state.accum >= step && state.phase !== 'result') {
      state.accum -= step;
      state.time += step;
      if (state.phase === 'wind') {
        swing(state);
        if (state.time >= windTime) {
          launch(state);
          events.push('rise');
        }
      } else {
        fly(state, events);
      }
    }
    return events;
  }

  return { create, position, release, advance, anchor, reach, windTime };
})();
