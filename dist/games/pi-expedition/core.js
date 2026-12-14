'use strict';

const PiExpedition = (() => {
  const SEARCH_LIMIT = 100_000_000;
  const CHUNK_SIZE = 65_536;
  // The packaged prefix contains every five-digit string and, therefore, every shorter one.
  const PACKAGED_DIGITS = 1_369_564;
  const cpuNames = ['Vela', 'Lyra', 'Cetus', 'Nova', 'Dune', 'Echo', 'Rhea', 'Astra', 'Lumen', 'Vale'];

  function randomCode(length, random = Math.random) {
    return String(Math.floor(random() * 10 ** length)).padStart(length, '0');
  }

  function opponents(code, random = Math.random) {
    const used = new Set([Number(code)]);
    const names = [...cpuNames];
    return Array.from({ length: 5 }, () => {
      let pick = Math.floor(random() * (10 ** code.length - used.size));
      for (const number of [...used].sort((a, b) => a - b)) {
        if (number <= pick) pick++;
      }
      used.add(pick);
      const [name] = names.splice(Math.floor(random() * names.length), 1);
      return { name, code: String(pick).padStart(code.length, '0'), cpu: true };
    });
  }

  async function scan(codes, load, {
    limit = SEARCH_LIMIT, available = limit, chunkSize = CHUNK_SIZE, onProgress
  } = {}) {
    const pending = new Set(codes);
    const positions = new Map(codes.map(code => [code, null]));
    const overlap = Math.max(0, ...codes.map(code => code.length - 1));
    const segments = [];
    const end = Math.min(available, limit);
    let tail = '';

    for (let start = 0; start < end && pending.size; start += chunkSize) {
      const length = Math.min(chunkSize, end - start);
      const segment = await load(start / chunkSize);
      if (typeof segment !== 'string' || segment.length !== length || /[^0-9]/.test(segment)) {
        throw new Error('Invalid decimal data');
      }
      segments.push(segment);
      const window = tail + segment;
      for (const code of pending) {
        const match = window.indexOf(code);
        if (match < 0) continue;
        positions.set(code, start - tail.length + match + 1);
        pending.delete(code);
      }
      tail = overlap ? window.slice(-overlap) : '';
      onProgress?.(start + length);
    }
    if (pending.size && end < limit) throw new Error('Decimal data ended before all codes were resolved');
    return { positions, digits: segments.join('') };
  }

  function rank(players, positions) {
    const ranked = players.map((player, index) => ({ ...player, index, position: positions.get(player.code) ?? null }));
    ranked.sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity) || a.index - b.index);
    return ranked.map((player, order) => ({
      ...player, rank: ranked.length - order,
      status: order === ranked.length - 1 ? 'winner' : player.position === null ? 'outside' : 'out'
    }));
  }

  function stepDuration(order, fast) {
    if (fast) return 250;
    return order === 0 ? 2400 : 1600;
  }

  function stopDuration(winner, fast) {
    if (winner) return 1300;
    return fast ? 350 : 1100;
  }

  return { SEARCH_LIMIT, CHUNK_SIZE, PACKAGED_DIGITS, randomCode, opponents, scan, rank, stepDuration, stopDuration };
})();

if (typeof module !== 'undefined') module.exports = PiExpedition;
