import test from 'node:test';
import assert from 'node:assert/strict';
import {createSound, SOUND_KEY, SOUNDS} from '../sound.js';

const memory = () => { const map = new Map(); return {getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), map}; };
function fakeAudio() {
  const log = {made: 0, oscillators: 0, resumed: 0};
  const param = () => ({setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}});
  class Fake {
    constructor() { log.made += 1; this.state = 'suspended'; this.currentTime = 0; this.destination = {}; }
    resume() { log.resumed += 1; this.state = 'running'; return Promise.resolve(); }
    createOscillator() { log.oscillators += 1; return {frequency: param(), connect() {}, start() {}, stop() {}}; }
    createGain() { return {gain: param(), connect() {}}; }
  }
  return {log, Fake};
}

test('sound is on by default and the choice persists', () => {
  const store = memory();
  const a = createSound({storage: () => store, AudioContextClass: () => undefined});
  assert.equal(a.soundOn(), true);
  a.setSoundOn(false);
  assert.equal(store.map.get(SOUND_KEY), 'off');
  const b = createSound({storage: () => store, AudioContextClass: () => undefined});
  assert.equal(b.soundOn(), false);
  b.setSoundOn(true);
  assert.equal(createSound({storage: () => store, AudioContextClass: () => undefined}).soundOn(), true);
});

test('missing or broken storage never throws', () => {
  const s = createSound({storage: () => { throw new Error('denied'); }, AudioContextClass: () => undefined});
  assert.equal(s.soundOn(), true);
  assert.doesNotThrow(() => s.setSoundOn(false));
  assert.equal(s.soundOn(), false);
});

test('playSound is a no-op without AudioContext', () => {
  const s = createSound({storage: memory, AudioContextClass: () => undefined});
  assert.equal(s.playSound('correct'), false);
  const broken = createSound({storage: memory, AudioContextClass: () => { throw new Error('nope'); }});
  assert.equal(broken.playSound('correct'), false);
});

test('known names play, unknown names are ignored, and the context is created lazily once', () => {
  const {log, Fake} = fakeAudio();
  const s = createSound({storage: memory, AudioContextClass: () => Fake});
  assert.equal(log.made, 0);
  assert.equal(s.playSound('nope'), false);
  assert.equal(s.playSound('toString'), false);
  assert.equal(log.made, 0);
  assert.equal(s.playSound('correct'), true);
  assert.equal(s.playSound('wrong'), true);
  assert.equal(log.made, 1);
  assert.equal(log.resumed, 1);
  assert.equal(log.oscillators, SOUNDS.correct.length + SOUNDS.wrong.length);
});

test('muted plays nothing and creates no context', () => {
  const {log, Fake} = fakeAudio();
  const s = createSound({storage: memory, AudioContextClass: () => Fake});
  s.setSoundOn(false);
  assert.equal(s.playSound('correct'), false);
  assert.equal(log.made, 0);
  assert.equal(log.oscillators, 0);
});

test('every sound is short and soft', () => {
  for (const [name, notes] of Object.entries(SOUNDS)) {
    const end = Math.max(...notes.map(n => n.at + n.len));
    assert.ok(end <= 0.6, `${name} lasts ${end}s`);
    assert.ok(notes.every(n => n.g <= 0.2), `${name} is too loud`);
  }
});
