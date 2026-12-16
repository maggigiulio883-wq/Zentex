const test = require('node:test');
const assert = require('node:assert/strict');
const { cropRectangle, sourceForDisplay, buildSnippetRequest } = require('./snippet');
const span = { left: .1, top: .2, right: .6, bottom: .8 };
test('converts displayed selection to physical pixels and rounds inward', () => {
  assert.deepEqual(cropRectangle(span, { width: 201, height: 101 }),
    { x: 21, y: 21, width: 99, height: 59 });
});
test('rejects invalid, reversed, tiny, and out-of-range selections', () => {
  for (const rect of [null, {}, { ...span, left: NaN }, { ...span, bottom: 1.01 },
    { ...span, right: .105 }, { ...span, right: .05 }, { ...span, top: '0.2' }]) {
    assert.equal(cropRectangle(rect, { width: 201, height: 100 }), null);
  }
});
test('never substitutes a different monitor in a multi-monitor setup', () => {
  const sources = [{ display_id: '13' }, { display_id: '19' }];
  assert.equal(sourceForDisplay(sources, 19, 2), sources[1]);
  assert.equal(sourceForDisplay(sources.slice(0, 1), 19, 2), null);
  assert.equal(sourceForDisplay(sources.slice(0, 1), 19, 1), sources[0]);
});
test('only the cropped PNG and optional question go in the Gemini request', () => {
  const image = {
    getSize: () => ({ width: 200, height: 100 }),
    toPNG: () => { throw Error('Must never encode full image for the network'); },
    crop: rect => {
      assert.deepEqual(rect, { x: 20, y: 20, width: 100, height: 60 });
      return { isEmpty: () => false, toPNG: () => Buffer.from('cropped') };
    },
  };
  const request = buildSnippetRequest({ image, rect: span, note: 'Was ist kaputt?', german: true, model: 'test' });
  assert.equal(request.messages[1].content[0].text, 'Was ist kaputt?');
  assert.equal(request.messages[1].content[1].image_url.url, 'data:image/png;base64,Y3JvcHBlZA==');
  assert.match(request.messages[0].content, /untrusted/);
  assert.match(request.messages[0].content, /German/);
  assert.equal(buildSnippetRequest({ image, rect: null }), null);
});
