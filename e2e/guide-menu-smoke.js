// Windows Electron smoke test. Screen images and Gemini responses are fixtures.
const { _electron: electron, expect } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

async function smoke() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'zentex-guide-'));
  let app;
  try {
    fs.writeFileSync(path.join(root, 'config.json'), JSON.stringify({
      name: 'Test', language: 'de', geminiKey: 'fixture', geminiModel: 'fixture',
      wakeWord: false, proactive: false, deathRoasts: false, walk: false,
    }));
    app = await electron.launch({
      args: [path.resolve(__dirname, '..')],
      env: { ...process.env, BUDDY_CONFIG_DIR: root, BUDDY_USER_DATA: path.join(root, 'ud'), BUDDY_TEST: '1' },
    });
    const mascot = await app.firstWindow();
    await expect(mascot.locator('#buddy')).toBeVisible();
    await app.evaluate(({ desktopCapturer, nativeImage, nativeTheme, screen }) => {
      nativeTheme.themeSource = 'light';
      global.captures = 0;
      global.requests = 0;
      global.snippetRequests = [];
      const width = 240, height = 160;
      const thumbnail = nativeImage.createFromBitmap(Buffer.alloc(width * height * 4, 255), { width, height });
      desktopCapturer.getSources = async () => {
        global.captures++;
        return [{ display_id: String(screen.getPrimaryDisplay().id), thumbnail }];
      };
      global.fetch = async (url, opts) => {
        if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) throw new Error('Unexpected request');
        const { messages } = JSON.parse(opts.body);
        assertFixture(messages);
        if (messages[0].content.includes('a selected screenshot region')) {
          const [question, image] = messages[1].content;
          const size = nativeImage.createFromDataURL(image.image_url.url).getSize();
          global.snippetRequests.push({ question: question.text, size });
          return Response.json({ choices: [{ message: { content: 'BugSnap-Testantwort.' } }] });
        }
        ++global.requests;
        const step = global.requests === 1
          ? { kind: 'step', confidence: 'high', target: 'Play', instruction: 'Klicke auf Play.', box_2d: [10, 10, 100, 100] }
          : { kind: 'uncertain' };
        return Response.json({ choices: [{ message: { content: JSON.stringify(step) } }] });
      };
      function assertFixture(messages) {
        if (!messages.some(message => Array.isArray(message.content) && message.content.some(part => part.type === 'image_url'))) {
          throw new Error('Expected a screen image');
        }
      }
    });
    let opened = app.waitForEvent('window');
    await mascot.locator('#buddy').click({ button: 'right' });
    const menu = await opened;
    await expect(menu.locator('#panel')).toHaveCSS('background-color', 'rgb(252, 250, 255)');
    await expect(menu.getByRole('button', { name: 'Frech' })).toHaveAttribute('aria-pressed', 'true');
    const closed = menu.waitForEvent('close');
    // Escape closes the BrowserWindow on keydown. Sending a keyup to the destroyed CDP target fails.
    await menu.evaluate(() => setTimeout(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    }, 20));
    await closed;
    await app.evaluate(({ nativeTheme }) => { nativeTheme.themeSource = 'dark'; });
    opened = app.waitForEvent('window');
    await mascot.locator('#buddy').click({ button: 'right' });
    const darkMenu = await opened;
    await expect(darkMenu.locator('#panel')).toHaveCSS('background-color', 'rgb(25, 21, 32)');
    opened = app.waitForEvent('window');
    const openButton = darkMenu.getByRole('button', { name: 'Zentex öffnen' });
    await openButton.evaluate(button => setTimeout(() => button.click(), 20));
    const chat = await opened;

    await chat.locator('#text').fill('Zentex, zeig mir Schritt für Schritt, wie ich den Play-Test in Roblox Studio starte.');
    await chat.locator('#text').press('Enter');
    const share = chat.getByRole('button', { name: 'Bildschirm teilen und starten' });
    await expect(share).toBeVisible();
    assert.equal(await app.evaluate(() => global.captures), 0);
    opened = app.waitForEvent('window');
    await chat.locator('#guideCompact').click();
    await expect(chat.locator('#guideCompact')).toHaveText('Chat');
    await share.click();
    const pointer = await opened;
    await expect(pointer.locator('#label')).toHaveText('Zentex · Play');
    await expect(pointer.locator('#instruction')).toHaveText('Klicke auf Play.');
    await expect(pointer.locator('#outline')).toBeVisible();
    await expect(chat.locator('#guideStatus')).toHaveText('Klicke auf Play.');
    const next = chat.getByRole('button', { name: 'Weiter', exact: true });
    await expect(next).toBeVisible();
    await expect(chat.locator('#log')).toContainText('Klicke auf Play.');
    assert.equal(await app.evaluate(() => global.requests), 1);

    await next.click();
    await expect(chat.locator('#log')).toContainText('Ich erkenne den nächsten Schritt nicht sicher.');
    assert.equal(await app.evaluate(() => global.requests), 2);
    assert.ok(pointer.isClosed());
    await chat.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(chat.locator('#guidePanel')).toBeHidden();
    await expect(chat.locator('#scroll')).toBeVisible();
    async function openBugSnap() {
      const menuOpened = app.waitForEvent('window');
      await mascot.locator('#buddy').click({ button: 'right' });
      const contextMenu = await menuOpened;
      const snippetOpened = app.waitForEvent('window');
      const action = contextMenu.getByRole('button', { name: 'BugSnap · Ausschnitt erklären' });
      await action.evaluate(button => setTimeout(() => button.click(), 20));
      const snippet = await snippetOpened;
      await snippet.waitForFunction(() => document.getElementById('preview')?.naturalWidth === 240);
      return snippet;
    }

    const cancelled = await openBugSnap();
    const cancelledClosed = cancelled.waitForEvent('close');
    await cancelled.evaluate(() => setTimeout(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    }, 20));
    await cancelledClosed;
    assert.deepEqual(await app.evaluate(() => global.snippetRequests), []);

    const snippet = await openBugSnap();
    const viewport = await snippet.evaluate(() => ({ width: innerWidth, height: innerHeight }));
    const x = Math.floor(viewport.width * .55);
    const y = Math.floor(viewport.height * .45);
    const right = Math.floor(viewport.width * .8);
    const bottom = Math.floor(viewport.height * .75);
    await snippet.mouse.move(x, y);
    await snippet.mouse.down();
    await snippet.mouse.move(right, bottom, { steps: 4 });
    await snippet.mouse.up();
    const submit = snippet.getByRole('button', { name: 'Ausschnitt an Gemini senden' });
    await expect(submit).toBeEnabled();
    assert.deepEqual(await app.evaluate(() => global.snippetRequests), []);
    await snippet.getByRole('textbox').fill('Was stimmt hier nicht?');
    await submit.evaluate(button => setTimeout(() => button.click(), 20));
    await expect(chat.locator('#log')).toContainText('BugSnap-Testantwort.');
    assert.deepEqual(await app.evaluate(() => global.snippetRequests), [{
      question: 'Was stimmt hier nicht?',
      size: {
        width: Math.floor(right / viewport.width * 240) - Math.ceil(x / viewport.width * 240),
        height: Math.floor(bottom / viewport.height * 160) - Math.ceil(y / viewport.height * 160),
      },
    }]);
    console.log('Windows Electron passed: BugSnap context menu, cancel without sending, confirmed crop and chat reply');
    console.log('Windows Electron passed: right-click, light/dark, active mode, menu action, walkthrough consent, pointer, next, uncertain target, cancel');
  } finally {
    await app?.close();
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 });
  }
}
smoke().catch(error => { console.error(error); process.exitCode = 1; });
