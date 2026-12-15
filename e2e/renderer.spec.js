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
  await page.click('#save');
  expect(await page.evaluate(() => window.saved)).toMatchObject({ devProvider: 'codex', devFolder: 'C:/Projects/My App' });
});
