const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const K = require('../day');
const tick = (d, seconds) => {
  for (let i = 0; i < seconds * 10; i++) K.tick(d, 0.1);
};

test('every panda gets a full day without any mandatory care sequence', () => {
  for (const id of Object.keys(K.friends)) {
    const d = K.create(id);
    const events = [];
    for (let second = 1; second <= 419; second++) {
      const event = K.tick(d, 1);
      if (event) events.push(event);
      assert.equal(d.done, false);
    }
    assert.equal(K.left(d), 1);
    assert.deepEqual(
      events.filter((e) => e !== 'hungry'),
      K.events.map((e) => e[1]),
    );
    assert.equal(K.tick(d, 1), 'finish');
    assert.equal(d.t, 420);
    assert.equal(K.left(d), 0);
    K.use(d, 'ball', 0.3, 0.75);
    assert.equal(
      d.items.some((p) => p.id === 'ball' && p.at > 0),
      false,
    );
    d.done = false;
    d.free = true;
    tick(d, 600);
    assert.equal(d.done, false);
    assert.equal(K.left(d), 0);
  }
});

test('any order of paired props and nearby drags yields one discovery', () => {
  for (const [a, b, key] of [
    ['water', 'ice', 'cool'],
    ['ball', 'tire', 'goal'],
    ['flower', 'butterfly', 'garden'],
  ]) {
    for (const pair of [
      [a, b],
      [b, a],
    ]) {
      const d = K.create('ruibao');
      d.items = [];
      K.use(d, pair[0], 0.12, 0.6);
      K.use(d, pair[1], 0.84, 0.6);
      assert(!d.found.includes(key));
      d.items[1].x = 0.15;
      K.combine(d, d.items[1]);
      K.combine(d, d.items[1]);
      assert.equal(d.found.filter((v) => v === key).length, 1);
    }
  }
});

test('a full or sleeping panda can refuse food without a penalty', () => {
  const d = K.create('fubao');
  K.use(d, 'bamboo', 0.3, 0.8);
  assert(d.found.includes('friend'));
  K.use(d, 'apple', 0.3, 0.8);
  const before = d.hunger;
  assert.equal(K.use(d, 'carrot', 0.3, 0.8), 'full');
  assert.equal(d.hunger, before);
  K.use(d, 'nest', 0.4, 0.7);
  K.use(d, 'bamboo', 0.3, 0.7);
  K.use(d, 'tire', 0.2, 0.7);
  assert(d.found.includes('kind'));
  assert.equal(d.hunger, before);
  assert.equal(d.pose, 'sleep');
  assert(!d.found.includes('nap'));
  tick(d, 13);
  assert(d.found.includes('nap'));
  assert.equal(K.sleeping(d), false);
});

test('a custom walk can collect three scents and can be saved mid-walk', () => {
  let d = K.create('huibao');
  for (let i = 0; i < 8; i++) {
    K.startTrail(d);
    K.tick(d, 0.05);
    assert.equal(d.trail.length, 3);
    K.follow(d, [...d.trail]);
    tick(d, 1);
    d = JSON.parse(JSON.stringify(d));
    tick(d, 5);
    assert.equal(d.walks, i + 1);
    assert.equal(d.trail.length, 0);
  }
  assert(d.found.includes('trail'));
});

test('a busy yard and journal stay bounded even if a child taps repeatedly', () => {
  const d = K.create('lebao');
  const items = Object.keys(K.labels);
  for (let i = 0; i < 4200; i++) {
    K.use(d, items[i % items.length], Math.random(), Math.random());
    K.tick(d, 0.1);
    assert(d.hunger >= 0 && d.energy >= 0 && d.hunger <= 100 && d.energy <= 100);
    assert(d.items.length <= 18 && d.log.length <= 20);
    assert(Number.isFinite(d.x + d.y));
  }
  assert.equal(d.done, true);
});

test('all tools, poses, portraits and spoken cues have local assets', () => {
  const root = path.join(__dirname, '..');
  const names = [
    'yard',
    'cover',
    'leaf',
    'eat',
    'step1',
    'step2',
    'wave',
    'sniff',
    'roll',
    'sleep',
    'sit',
    'joy',
    ...Object.keys(K.friends),
    ...Object.keys(K.labels),
    'snow',
    'rain',
  ];
  for (const id of names) {
    const file = fs.readFileSync(path.join(root, 'art', id + '.webp'));
    assert.equal(file.toString('ascii', 8, 12), 'WEBP', id);
  }
  const lines = require('../voice/lines.json');
  for (const cue of [
    ...K.events.map((e) => e[1]),
    'bake',
    'start',
    'full',
    'hungry',
    'finish',
    'sprout',
    'snowball',
  ]) {
    assert(lines[cue]);
    assert(fs.statSync(path.join(root, 'voice', cue + '.mp3')).size > 1000);
  }
});

test('rainy garden grows by tap, water or sunshine and calls a butterfly to the chosen flower', () => {
  for (const method of ['tap', 'water', 'sun']) {
    const d = K.create('ruibao');
    K.setWeather(d, 'rain');
    K.use(d, 'flower', 0.21, 0.64);
    K.use(d, K.seasonTool(d), 0.3, 0.66);
    const sprout = d.items.at(-1);
    if (method === 'tap') K.playSeason(d, sprout);
    if (method === 'water') K.use(d, 'water', 0.4, 0.6);
    if (method === 'sun') K.setWeather(d, 'sun');
    assert.equal(sprout.id, 'sunflower');
    K.playSeason(d, sprout);
    assert(d.found.includes('garden') && d.found.includes('bloom'));
    assert.equal(d.items.at(-1).x, sprout.x);
  }
});
test('snow friends can be rolled or tapped, saved mid-play and made while the panda sleeps', () => {
  let d = K.create('lebao');
  K.setWeather(d, 'snow');
  K.use(d, 'nest', 0.5, 0.7);
  K.use(d, K.seasonTool(d), 0.2, 0.7);
  K.playSeason(d, d.items.at(-1));
  d = JSON.parse(JSON.stringify(d));
  const ball = d.items.at(-1);
  K.playSeason(d, ball);
  assert.equal(ball.id, 'snowball');
  K.playSeason(d, ball);
  assert.equal(ball.id, 'snowpanda');
  K.use(d, 'snowball', 0.7, 0.7);
  K.playSeason(d, d.items.at(-1), 0.56);
  assert.equal(d.items.at(-1).id, 'snowpanda');
  assert.deepEqual(d.found, ['snowy']);
  assert(K.sleeping(d));
  assert.equal(d.pose, 'sleep');
});
test('choosing snow just before a rain event preserves play without changing day length', () => {
  const d = K.create('fubao');
  tick(d, 180);
  K.setWeather(d, 'snow');
  tick(d, 6);
  assert.equal(d.weather, 'snow');
  assert(!d.message.includes('보슬비'));
  tick(d, 52);
  assert.equal(d.weather, 'sun');
  tick(d, 183);
  assert(d.done);
});
