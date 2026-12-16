const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.calls = [];
    window.zentexSnippet = {
      preview: async () => 'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%221%22%20height%3D%221%22%2F%3E',
      submit: async (rect, note) => { window.calls.push({ rect, note }); return true; },
      cancel: () => window.calls.push('cancel'),
    };
  });
  await page.goto('/snippet.html?lang=de');
  await page.waitForFunction(() => document.getElementById('preview').naturalWidth > 0);
});

test('selection waits for explicit Gemini confirmation and sends normalized bounds', async ({ page }) => {
  const send = page.getByRole('button', { name: 'Ausschnitt an Gemini senden' });
  await expect(send).toBeDisabled();
  await page.mouse.move(620, 420);
  await page.mouse.down();
  await page.mouse.move(480, 300, { steps: 4 });
  await page.mouse.up();
  await expect(send).toBeEnabled();
  expect(await page.evaluate(() => window.calls)).toEqual([]);
  await page.getByRole('textbox').fill('Was stimmt hier nicht?');
  await send.click();
  const [{ rect, note }] = await page.evaluate(() => window.calls);
  const { width, height } = page.viewportSize();
  expect(rect).toEqual({ left: 480 / width, right: 620 / width, top: 300 / height, bottom: 420 / height });
  expect(note).toBe('Was stimmt hier nicht?');
});

test('Escape cancels without sending anything', async ({ page }) => {
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => window.calls)).toEqual(['cancel']);
});
