// The mascot page in a normal browser (demo mode): states, modes, moods, dragging, accessibility.
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

test.beforeEach(async ({ page }) => {
  page.on('console', msg => { if (msg.type() === 'error') throw new Error('console error: ' + msg.text()); });
  page.on('pageerror', err => { throw err; });
  await page.goto('/index.html');
});

const wrap = page => page.locator('#buddy-wrap');

test('F16-H1 every state button switches the state and is marked pressed', async ({ page }) => {
  for (const [label, state] of [['Zuhören', 'listening'], ['Denken', 'thinking'], ['Tanzen', 'dancing'], ['Schlafen', 'sleeping'], ['Ruhe', 'idle']]) {
    const btn = page.getByRole('button', { name: label, exact: true });
    await btn.click();
    await expect(wrap(page)).toHaveAttribute('data-state', state);
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
  }
});

test('F16-H2 talking shows a bubble and goes back to idle', async ({ page }) => {
  await page.getByRole('button', { name: 'Sprechen', exact: true }).click();
  await expect(wrap(page)).toHaveAttribute('data-state', 'talking');
  await expect(page.getByRole('status')).not.toBeEmpty();
  await expect(wrap(page)).toHaveAttribute('data-state', 'idle', { timeout: 10000 });
});

test('F17-H1 the three modes switch and survive a reload', async ({ page }) => {
  for (const [label, m] of [['Chill', 'chill'], ['Süß', 'suess'], ['Frech', 'frech']]) {
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect(wrap(page)).toHaveAttribute('data-mode', m);
  }
  await page.getByRole('button', { name: 'Süß', exact: true }).click();
  await page.reload();
  await expect(wrap(page)).toHaveAttribute('data-mode', 'suess');
});

test('F18-H1 drag moves Zentex and he stays on screen', async ({ page }) => {
  const box = await page.locator('#buddy').boundingBox();
  await page.mouse.move(box.x + 100, box.y + 120);
  await page.mouse.down();
  await page.mouse.move(box.x - 300, box.y - 200, { steps: 10 });
  await page.mouse.up();
  const after = await page.locator('#buddy').boundingBox();
  expect(after.x).toBeLessThan(box.x - 100);
  // F18-E1: dragging far off screen is clamped
  await page.mouse.move(after.x + 100, after.y + 120);
  await page.mouse.down();
  await page.mouse.move(-2000, -2000, { steps: 10 });
  await page.mouse.up();
  const clamped = await page.locator('#buddy-wrap').boundingBox();
  expect(clamped.x).toBeGreaterThanOrEqual(0);
  expect(clamped.y).toBeGreaterThanOrEqual(0);
});

test('F18-H2 double click makes him dance, single click pokes him', async ({ page }) => {
  await page.locator('#buddy').dblclick({ position: { x: 100, y: 150 } });
  await expect(wrap(page)).toHaveAttribute('data-state', 'dancing');
  await page.getByRole('button', { name: 'Ruhe', exact: true }).click();
  await page.locator('#buddy').click({ position: { x: 100, y: 150 } });
  await expect(wrap(page)).toHaveAttribute('data-state', 'talking');
});

test('F15-H2 every mood shows its own face parts', async ({ page }) => {
  const visible = sel => page.locator(sel).first().evaluate(el => getComputedStyle(el).opacity !== '0');
  const cases = { laugh: '.happy', angry: '.angry', love: '.heart', sad: '.sad' };
  for (const [mood, sel] of Object.entries(cases)) {
    await page.evaluate(m => { document.getElementById('buddy-wrap').dataset.mood = m; }, mood);
    await expect.poll(() => visible(sel), { message: mood }).toBe(true);
  }
});

test('F16-E1 F8 push-to-talk demo in the browser', async ({ page }) => {
  await page.keyboard.down('F8');
  await expect(wrap(page)).toHaveAttribute('data-state', 'listening');
  await page.keyboard.up('F8');
  await expect(wrap(page)).toHaveAttribute('data-state', /thinking|talking/);
});

test('F16-A1 accessibility scan has no violations', async ({ page }) => {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.flatMap(v => v.nodes.map(n => `${v.id} @ ${n.target.join(' ')}: ${(n.any[0] || n.all[0] || {}).message || v.help}`))).toEqual([]);
});

test('purple pointer keeps the label on screen and renders the target as text', async ({ page }) => {
  await page.route('**/pointer.html*', route => route.fulfill({
    path: require('node:path').join(__dirname, '..', 'pointer.html'), contentType: 'text/html',
  }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 680, height: 420 });
  const instruction = 'Öffne die Einstellungen, um die Sprache zu ändern.';
  await page.goto('/pointer.html?' + new URLSearchParams({
    x: 280, y: 180, width: 136, height: 40, target: 'Einstellungen', instruction,
  }));
  await expect(page.locator('#instruction')).toHaveText(instruction);
  await expect(page.locator('svg')).toHaveCSS('animation-name', 'none');
  expect(await page.locator('#outline').boundingBox()).toEqual({ x: 207, y: 155, width: 146, height: 50 });
  expect((await page.locator('#card').boundingBox()).y).toBeGreaterThan(205);
  await page.setViewportSize({ width: 440, height: 144 });
  const target = '<b>Search</b> ' + 'field '.repeat(20);
  for (const [x, y] of [[0, 0], [439, 143], [0, 143], [439, 0], [220, 72]]) {
    await page.goto('/pointer.html?' + new URLSearchParams({ x, y, target }));
    const tip = await page.locator('#tip').boundingBox();
    expect([tip.x, tip.y]).toEqual([x, y]);
    const label = page.locator('#label');
    expect(await label.textContent()).toBe('Zentex · ' + target);
    const box = await label.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(440);
    expect(box.y + box.height).toBeLessThanOrEqual(144);
  }
});

test('settings select Codex, show ChatGPT login instructions and save the chosen folder', async ({ page }) => {
  for (const file of ['settings.html', 'tokens.css']) {
    await page.route('**/' + file, route => route.fulfill({ path: require('node:path').join(__dirname, '..', file) }));
  }
  await page.addInitScript(() => {
    window.settingsApi = {
      get: async () => ({ config: { name: 'Test' }, outfits: { hat: [], glasses: [], body: [] }, memory: [], voices: [] }),
      labs: async () => ({ folder: 'C:/Labs/Game', provider: 'claude' }),
      folder: async () => 'C:/Projects/My App',
      save: async data => { window.saved = data.config; },
    };
  });
  await page.goto('/settings.html');
  await expect(page.locator('#connectClaude')).toBeVisible();
  await page.selectOption('#devProvider', 'codex');
  await expect(page.locator('#connectClaude')).toBeHidden();
  await expect(page.locator('#codexSetup')).toContainText('ChatGPT');
  await page.selectOption('#language', 'de');
  await expect(page.locator('#codexSetup')).toContainText('kein API-Key');
  await page.click('#pickFolder');
  await expect(page.locator('#devFolder')).toHaveText('C:/Projects/My App');
  await page.check('#linkLabs');
  await expect(page.locator('#labsStatus')).toContainText('Claude Code · C:/Labs/Game');
  await expect(page.locator('#pickFolder')).toBeHidden();
  await page.click('#save');
  await expect.poll(() => page.evaluate(() => window.saved?.linkLabs)).toBe(true);
  await page.uncheck('#linkLabs');
  await expect(page.locator('#devFolder')).toBeVisible();
  await page.click('#save');
  expect(await page.evaluate(() => window.saved)).toMatchObject({ devProvider: 'codex', devFolder: 'C:/Projects/My App' });
});

test('Zentex menu fits near the pointer, shows the active mode and handles keyboard selection', async ({ page }) => {
  const groups = [
    ['open'], ['listen', 'look', 'pointer'], ['frech', 'chill', 'suess'],
    ['whack', 'dance', 'sleep', 'forget'], ['settings', 'quit'],
  ];
  const labels = {
    open: 'Zentex öffnen', listen: 'Zuhören', look: 'Was siehst du?', pointer: 'Lila Zeiger testen',
    mode: 'Modus', frech: 'Frech', chill: 'Chill', suess: 'Süß', whack: 'Whack-a-Zentex spielen',
    dance: 'Tanzen', sleep: 'Schlafen', forget: 'Gespräch vergessen', settings: 'Einstellungen …', quit: 'Beenden',
  };
  await page.addInitScript(() => {
    window.selections = [];
    window.zentexMenu = { select: id => window.selections.push(id) };
  });
  for (const file of ['mascot-menu.html', 'tokens.css']) {
    await page.route('**/' + file + '*', route => route.fulfill({ path: require('node:path').join(__dirname, '..', file) }));
  }
  await page.setViewportSize({ width: 290, height: 476 });
  await page.goto('/mascot-menu.html?' + new URLSearchParams({ data: JSON.stringify({ language: 'de', mode: 'chill', labels, groups }) }));
  await expect(page.getByRole('button', { name: labels.open })).toBeFocused();
  await expect(page.getByRole('button', { name: labels.chill })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('#panel').evaluate(el => el.scrollHeight - el.clientHeight)).toBe(0);
  await page.screenshot({ path: test.info().outputPath('zentex-menu-hell.png') });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('#panel')).toHaveCSS('background-color', 'rgb(25, 21, 32)');
  await page.screenshot({ path: test.info().outputPath('zentex-menu-dunkel.png') });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: labels.suess }).click();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => window.selections)).toEqual(['listen', 'suess', null]);
});

test('chat walkthrough offers consent, then next, recheck and cancel at the right time', async ({ page }) => {
  const { createGuide, guideRequest, readStep } = require('../guide');
  let inspections = 0;
  let points = 0;
  let release;
  const guide = createGuide({
    inspect: async () => {
      if (++inspections === 2) throw Error('screen unavailable');
      if (inspections === 3) await new Promise(resolve => { release = resolve; });
      return readStep(JSON.stringify({
        kind: 'step', confidence: 'high', target: 'Play', instruction: 'Klicke auf Play.',
        box_2d: [10, 10, 20, 20],
      }), { x: 0, y: 0, width: 100, height: 100 });
    },
    point: async () => { points++; return true; },
    clear: () => {},
    changed: state => page.evaluate(s => window.mockGuideState(s), state),
    report: (kind, instruction) => page.evaluate(m => window.mockMessage(m), {
      from: 'zentex', text: instruction || kind, at: Date.now(),
    }),
  });
  await page.exposeFunction('submitWalkthrough', text => {
    const goal = guideRequest(text);
    if (goal) guide.start(goal);
    return 'ok';
  });
  await page.exposeFunction('walkthroughControl', command => {
    if (command === 'toggleCompact') return page.evaluate(
      hint => window.mockGuideState('waiting', hint, !document.body.classList.contains('compact')), guide.hint());
    if (command === 'cancel') guide.cancel();
    else guide.advance(command);
  });
  await page.addInitScript(() => {
    window.zentex = {
      status: async () => ({ language: 'de', connections: { gemini: true }, guideState: 'idle' }),
      history: async () => [],
      send: window.submitWalkthrough,
      guide: window.walkthroughControl,
      onGuide: fn => { window.mockGuideState = fn; },
      onMessage: fn => { window.mockMessage = fn; },
      onBusy: () => {}, onChanged: () => {},
    };
  });
  for (const file of ['app.html', 'tokens.css', 'ui.css']) {
    await page.route('**/' + file + '*', route => route.fulfill({ path: require('node:path').join(__dirname, '..', file) }));
  }
  await page.goto('/app.html');
  await page.getByRole('button', { name: 'Zeig mir den Weg' }).click();
  const box = page.getByRole('textbox');
  await expect(box).toHaveValue(/^Zeig mir Schritt für Schritt/);
  await box.fill('Zentex, zeig mir Schritt für Schritt, wie ich den Play-Test in Roblox Studio starte.');
  await box.press('Enter');
  const share = page.getByRole('button', { name: 'Bildschirm teilen und starten' });
  await expect(share).toBeVisible();
  expect(inspections).toBe(0);
  await share.click();
  const next = page.getByRole('button', { name: 'Weiter', exact: true });
  await expect(next).toBeVisible();
  await expect(page.getByRole('log')).toContainText('Klicke auf Play.');
  expect([inspections, points]).toEqual([1, 1]);
  await page.locator('#guideCompact').click();
  await page.setViewportSize({ width: 472, height: 281 });
  await expect(page.locator('#guideStatus')).toHaveText('Klicke auf Play.');
  for (const id of ['guideNext', 'guideCheck', 'guideCancel', 'text', 'ptt', 'send']) {
    await expect(page.locator('#' + id)).toBeInViewport({ ratio: 1 });
  }
  await page.locator('#guideCompact').click();
  await page.setViewportSize({ width: 1000, height: 720 });
  await next.click();
  await expect(page.getByRole('log')).toContainText('error');
  await expect(next).toBeHidden();
  await page.getByRole('button', { name: 'Erneut prüfen' }).click();
  await expect(page.locator('#guideStatus')).toContainText('wird geprüft');
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(page.locator('#guidePanel')).toBeHidden();
  release();
  await expect(page.getByRole('button', { name: 'Zeig mir den Weg' })).toBeVisible();
  expect([inspections, points]).toEqual([3, 1]);
});
