const test = require('node:test');
const assert = require('node:assert/strict');
const { guideRequest, guideCommand, createGuide, readStep } = require('./guide');

const bounds = { x: 0, y: 0, width: 1000, height: 800 };
const result = { kind: 'step', confidence: 'high', target: 'Play', instruction: 'Klicke auf Play.', box_2d: [10, 20, 50, 80] };
const step = readStep(JSON.stringify(result), bounds);

function fixture(inspect) {
  const events = [];
  const guide = createGuide({
    inspect: (...args) => { events.push(['inspect', ...args.slice(0, 3)]); return inspect(...args); },
    point: async (...args) => { events.push(['point', ...args]); return true; },
    clear: () => events.push(['clear']),
    changed: state => events.push(['state', state]),
    report: (...args) => events.push(['report', ...args]),
  });
  return { guide, events };
}

test('German and English guide requests use the walkthrough while ordinary pointing still applies', () => {
  assert.equal(guideRequest('Zentex, zeig mir Schritt für Schritt, wie ich den Play-Test in Roblox Studio starte.'), 'wie ich den Play-Test in Roblox Studio starte.');
  assert.equal(guideRequest('Show me step by step how to run a play test.'), 'how to run a play test.');
  assert.equal(guideRequest('Zeig mir das Suchfeld'), null);
  assert.equal(guideRequest('Dev: Starte die Tests'), null);
  assert.equal(guideRequest('Guide meetings using examples'), null);
  assert.equal(guideCommand('Zentex, weiter.'), 'next');
  assert.equal(guideCommand('Anleitung abbrechen'), 'cancel');
  assert.equal(guideCommand('Dev: Starte die Tests'), undefined);
});

test('screen data must contain exactly a valid, confident next step', () => {
  assert.deepEqual(step, { kind: 'step', target: 'Play', instruction: 'Klicke auf Play.', position: { x: 50, y: 24 }, size: { width: 60, height: 32 } });
  for (const bad of [null, [], { ...result, confidence: 'low' }, { ...result, box_2d: [50, 80, 10, 20] }, { ...result, instruction: '' }]) {
    assert.equal(readStep(JSON.stringify(bad), bounds).kind, 'uncertain');
  }
  assert.equal(readStep('not JSON', bounds).kind, 'uncertain');
});

test('consent gates capture, a step only points, and only explicit commands request another check', async () => {
  const { guide, events } = fixture(async () => step);
  assert.ok(guide.start('start a play test'));
  await guide.advance('next');
  await guide.advance('check');
  assert.deepEqual(events, [['state', 'consent']]);
  const first = guide.advance('share');
  await guide.advance('share');
  await guide.advance('next');
  await first;
  assert.equal(guide.state(), 'waiting');
  assert.deepEqual(events.filter(([type]) => type === 'point' || type === 'report'), [
    ['point', step.position, 'Play', step.size, step.instruction], ['report', 'step', 'Klicke auf Play.'],
  ]);
  assert.equal(events.filter(([type]) => type === 'inspect').length, 1);
  await guide.advance('next');
  await guide.advance('check');
  assert.deepEqual(events.filter(([type]) => type === 'inspect').map(e => e[3]), ['share', 'next', 'check']);
  assert.deepEqual(events.filter(([type]) => type === 'inspect')[1][2], { target: 'Play', instruction: 'Klicke auf Play.' });
});

test('screen failure and uncertain targets show no pointer and allow only a recheck', async () => {
  let checks = 0;
  const { guide, events } = fixture(async () => {
    if (++checks === 1) throw new Error('no screen');
    return { kind: 'uncertain' };
  });
  guide.start('find Play');
  await guide.advance('share');
  assert.equal(guide.state(), 'uncertain');
  await guide.advance('next');
  assert.equal(checks, 1);
  await guide.advance('check');
  assert.equal(checks, 2);
  assert.ok(!events.some(([type]) => type === 'point'));
  assert.deepEqual(events.filter(([type]) => type === 'report'), [['report', 'error'], ['report', 'uncertain']]);
});

test('cancel aborts a pending check and discards late results', async () => {
  let complete;
  let signal;
  const { guide, events } = fixture((_goal, _last, _action, s) => {
    signal = s;
    return new Promise(resolve => { complete = resolve; });
  });
  guide.start('find Play');
  const pending = guide.advance('share');
  guide.cancel();
  assert.ok(signal.aborted);
  assert.equal(guide.state(), 'idle');
  assert.deepEqual(events.slice(-2), [['clear'], ['state', 'idle']]);
  complete(step);
  await pending;
  assert.ok(!events.some(([type]) => type === 'point' || type === 'report'));
});

test('redirecting a walkthrough requires fresh consent and clears the old hint', async () => {
  assert.equal(guideRequest('Stattdessen Play'), null);
  assert.equal(guideRequest('Zentex, stattdessen Play', true), 'Play');
  assert.equal(guideRequest('New goal: Play', true), 'Play');
  const { guide, events } = fixture(async () => step);
  guide.start('Play');
  await guide.advance('share');
  assert.equal(guide.hint(), step.instruction);
  guide.cancel();
  guide.start(guideRequest('Neues Ziel: Pause', true));
  assert.equal(guide.hint(), '');
  assert.equal(guide.state(), 'consent');
  await guide.advance('next');
  assert.equal(events.filter(([event]) => event === 'inspect').length, 1);
});
