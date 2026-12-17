'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createLiveVoice } = require('./live-voice');

test('consecutive live turns keep their own bounded conversation only until stop', async () => {
  const logged = [], owner = {}, config = {};
  const voice = createLiveVoice({
    transcribe: async b => 'question ' + b[0],
    reply: async (text, history, cfg) => {
      assert.equal(cfg, config);
      const n = Number(text.split(' ').pop());
      assert.equal(history.length, Math.min(8, n) * 2);
      if (n) assert.equal(history.at(-2).content, 'question ' + (n - 1));
      return 'reply';
    },
    log: (...args) => logged.push(args),
  });
  const id = voice.start(owner, config);
  assert.equal(voice.start(owner, config), null);
  for (let i = 0; i < 10; i++) assert.deepEqual(await voice.turn(owner, id, Uint8Array.of(i)), { text: 'reply' });
  assert.equal(logged.length, 10);
  assert.equal(voice.stop(owner, id), true);
  assert.notEqual(voice.start(owner, config), id);
});

test('wrong owner, overlapping turns, and late responses cannot leak into a new session', async () => {
  let finish, signalled, logged = 0, requests = 0;
  const owner = {};
  const voice = createLiveVoice({
    transcribe: async (_b, _cfg, signal) => {
      requests++;
      signalled = signal;
      return new Promise(resolve => { finish = resolve; });
    },
    reply: () => { throw Error('Must not reply'); },
    log: () => { logged++; },
  });
  const old = voice.start(owner, {});
  const bytes = Uint8Array.of(1);
  assert.deepEqual(await voice.turn({}, old, bytes), {});
  assert.deepEqual(await voice.turn(owner, old, new Uint8Array(2 * 1024 * 1024 + 1)), {});
  const turn = voice.turn(owner, old, bytes);
  assert.deepEqual(await voice.turn(owner, old, bytes), {});
  assert.equal(voice.stop({}, old), false);
  assert.equal(voice.stop(owner, old), true);
  const next = voice.start(owner, {});
  assert.equal(voice.stop(owner, old), false);
  assert.deepEqual(await voice.turn(owner, old, bytes), {});
  assert.notEqual(next, old);
  assert.equal(requests, 1);
  assert.equal(signalled.aborted, true);
  finish('late audio');
  assert.deepEqual(await turn, {});
  assert.equal(logged, 0);
});

test('cancel during model request discards its reply', async () => {
  let finish;
  const owner = {};
  const voice = createLiveVoice({
    transcribe: async () => 'question',
    reply: async () => new Promise(resolve => { finish = resolve; }),
    log: () => { throw Error('Must not log'); },
  });
  const id = voice.start(owner, {});
  const result = voice.turn(owner, id, Uint8Array.of(1));
  await Promise.resolve();
  voice.stop(owner, id);
  finish('late reply');
  assert.deepEqual(await result, {});
});

test('explicit spoken stop never calls the chat provider', async () => {
  const owner = {};
  const voice = createLiveVoice({
    transcribe: async () => 'Zentex, Live-Gespräch beenden.',
    reply: () => { throw Error('Must not call chat'); },
    log: () => { throw Error('Must not log stop command'); },
  });
  const id = voice.start(owner, {});
  assert.deepEqual(await voice.turn(owner, id, Uint8Array.of(1)), { stop: true });
});
