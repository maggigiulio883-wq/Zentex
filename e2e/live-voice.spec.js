const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.calls = [];
    let track;
    window.zentex = {
      status: async () => ({ language: 'de', connections: {}, hasBrain: true }),
      history: async () => [], onMessage() {}, onBusy() {}, onChanged() {},
      liveStart: async () => { calls.push('start'); return { id: 21 }; },
      liveStop: async id => { calls.push('stop:' + id); },
      liveTurn: async (id, bytes) => {
        calls.push({ id, bytes: bytes.length, micEnabled: track.enabled });
        return { text: 'Antwort' };
      },
    };
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { configurable: true, value: async () => {
      calls.push('mic-open');
      track = { enabled: true, addEventListener() {}, stop() { calls.push('mic-close'); } };
      return { getAudioTracks: () => [track], getTracks: () => [track] };
    } });
    window.AudioContext = class {
      createAnalyser() { return { fftSize: 1024, getFloatTimeDomainData: b => b.fill(window.loud ? 0.12 : 0) }; }
      createMediaStreamSource() { return { connect() {} }; }
      async close() {}
      async resume() {}
    };
    window.MediaRecorder = class {
      start() { this.state = 'recording'; }
      stop() {
        this.state = 'inactive';
        queueMicrotask(() => { this.ondataavailable({ data: new Blob(['simulated audio']) }); this.onstop(); });
      }
    };
    Object.defineProperty(window, 'speechSynthesis', { value: {
      getVoices: () => [{ localService: true, lang: 'de-DE' }],
      speak: utterance => { calls.push('spoken'); setTimeout(() => utterance.onend(), 40); },
      cancel() { calls.push('speech-cancel'); },
    } });
    window.SpeechSynthesisUtterance = class {};
  });
  await page.goto('/app.html');
});

test('one click supports two spoken turns, pauses the mic during replies, and Escape stops', async ({ page }) => {
  const start = page.getByRole('button', { name: 'Live-Gespräch starten' });
  await expect(start).toBeVisible();
  expect(await page.evaluate(() => calls)).toEqual([]);
  await start.click();
  const status = page.locator('#liveStatus');
  for (let i = 1; i <= 2; i++) {
    await expect(status).toContainText('ich höre zu');
    await page.evaluate(async () => {
      window.loud = true;
      await new Promise(resolve => setTimeout(resolve, 350));
      window.loud = false;
    });
    await expect.poll(() => page.evaluate(() => calls.filter(c => c === 'spoken').length)).toBe(i);
  }
  await page.keyboard.press('Escape');
  await expect(start).toBeVisible();
  expect(await page.evaluate(() => calls)).toEqual([
    'start', 'mic-open',
    { id: 21, bytes: 15, micEnabled: false }, 'spoken',
    { id: 21, bytes: 15, micEnabled: false }, 'spoken',
    'mic-close', 'stop:21',
  ]);
});

test('stop closes a microphone granted after the user has left', async ({ page }) => {
  await page.evaluate(() => {
    const open = navigator.mediaDevices.getUserMedia;
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: () =>
      new Promise(resolve => { window.allowMic = async () => resolve(await open()); }) });
  });
  await page.getByRole('button', { name: 'Live-Gespräch starten' }).click();
  await page.waitForFunction(() => !!window.allowMic);
  await page.getByRole('button', { name: 'Live-Gespräch stoppen' }).click();
  await page.evaluate(() => window.allowMic());
  await expect.poll(() => page.evaluate(() => calls)).toEqual(['start', 'stop:21', 'mic-open', 'mic-close']);
});

test('a session granted after stop is released without opening the microphone', async ({ page }) => {
  await page.evaluate(() => {
    zentex.liveStart = () => new Promise(resolve => { window.allowStart = resolve; });
  });
  await page.getByRole('button', { name: 'Live-Gespräch starten' }).click();
  await page.getByRole('button', { name: 'Live-Gespräch stoppen' }).click();
  await page.evaluate(() => window.allowStart({ id: 45 }));
  await expect.poll(() => page.evaluate(() => calls)).toEqual(['stop:45']);
});
