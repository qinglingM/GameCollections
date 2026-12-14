'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const engine = require('../dist/games/pi-expedition/core.js');

async function check() {
  const lengths = [2, 3, 4, 5];
  const dir = path.join(__dirname, '../dist/games/pi-expedition/digits');
  const segments = Array.from({ length: Math.ceil(engine.PACKAGED_DIGITS / engine.CHUNK_SIZE) }, (_, index) => (
    readFileSync(path.join(dir, index + '.txt'), 'utf8')
  ));
  const data = segments.join('');
  assert.match(data, /^14159265358979323846/);
  assert.equal(data.length, engine.PACKAGED_DIGITS);
  assert.equal(createHash('sha256').update(data).digest('hex'), 'adb2049ad9465c2c0398019b5a4c5f1ddddda3425d09a5e6190d2f6dd51d72d0');
  const coverage = new Set();
  for (let index = 0; index + 5 <= data.length; index++) coverage.add(data.slice(index, index + 5));
  assert.equal(coverage.size, 100_000);

  const loaded = [];
  const scanPi = codes => engine.scan(codes, index => {
    loaded.push(index);
    return segments[index];
  }, { available: engine.PACKAGED_DIGITS });
  const sample = ['14', '59', '92'];
  const { positions } = await scanPi(sample);
  assert.deepEqual(loaded, [0]);
  assert.deepEqual([...positions.values()], [1, 4, 5]);
  const outcome = engine.rank(sample.map(code => ({ code })), positions);
  assert.deepEqual(outcome.map(player => [player.rank, player.status]), [[3, 'out'], [2, 'out'], [1, 'winner']]);

  loaded.length = 0;
  const far = await scanPi(['33394', '00000']);
  assert.equal(loaded.length, segments.length);
  assert.equal(far.positions.get('33394'), 1_369_560);
  assert.equal(far.positions.get('00000'), data.indexOf('00000') + 1);
  assert.equal((await scanPi(['314'])).positions.get('314'), data.indexOf('314') + 1);

  const boundaryCodes = ['014', '141', '410', '999', '007'];
  const pieces = ['90', '14', '10', '07'];
  const boundary = await engine.scan(boundaryCodes, index => pieces[index], { limit: 8, chunkSize: 2 });
  assert.deepEqual([...boundary.positions.values()], [2, 3, 4, null, 6]);
  const fallbackCodes = ['99', '88', '77'];
  const absent = await engine.scan(fallbackCodes, index => pieces[index], { limit: 8, chunkSize: 2 });
  const tied = engine.rank(fallbackCodes.map(code => ({ code })), absent.positions);
  assert.deepEqual(tied.map(player => [player.position, player.rank, player.status]), [
    [null, 3, 'outside'], [null, 2, 'outside'], [null, 1, 'winner']
  ]);
  assert.deepEqual(engine.rank(boundaryCodes.map(code => ({ code })), boundary.positions)
    .map(player => [player.code, player.rank]), [['014', 5], ['141', 4], ['410', 3], ['007', 2], ['999', 1]]);
  const limited = await engine.scan(['007'], index => pieces[index].slice(0, index === 3 ? 1 : 2), { limit: 7, chunkSize: 2 });
  assert.equal(limited.positions.get('007'), null);
  await assert.rejects(engine.scan(['999'], () => '14', { available: 2, chunkSize: 2 }), /ended before/);
  await assert.rejects(engine.scan(['999'], () => '1x', { available: 2, chunkSize: 2 }), /Invalid decimal/);
  for (const length of lengths) {
    const code = engine.randomCode(length, () => 0);
    assert.equal(code, '0'.repeat(length));
    for (const random of [() => 0, () => 0.999999, Math.random]) {
      const cpu = engine.opponents(code, random);
      assert.equal(cpu.length, 5);
      assert.equal(new Set(cpu.map(player => player.name)).size, 5);
      assert.equal(new Set([code, ...cpu.map(player => player.code)]).size, 6);
      assert(cpu.every(player => player.cpu && player.code.length === length && /^\d+$/.test(player.code)));
    }
  }
  assert.deepEqual([engine.stepDuration(0, false), engine.stepDuration(1, false), engine.stepDuration(0, true)], [2400, 1600, 250]);
  assert.deepEqual([engine.stopDuration(false, false), engine.stopDuration(false, true), engine.stopDuration(true, true)], [1100, 350, 1300]);
  console.log('PASS · Pi Expedition decimal integrity, full code coverage, chunk boundaries, ranks, CPU picks and playback');
}

check().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
