// Run with node e2e/development-smoke.js on Windows. No account or real CLI is used.
const { _electron: electron } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

async function smoke(linkLabs) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'Zentex development '));
  let app;
  try {
    const project = path.join(root, 'My project');
    const script = path.join(root, 'node_modules/@openai/codex/bin/codex.js');
    fs.mkdirSync(project);
    if (linkLabs) {
      const labs = path.join(root, 'Zentex Labs');
      fs.mkdirSync(labs);
      fs.writeFileSync(path.join(labs, 'preferences.json'), JSON.stringify({ active: 'codex', recent: [project] }));
    }
    fs.mkdirSync(path.dirname(script), { recursive: true });
    fs.copyFileSync(process.execPath, path.join(root, 'node.exe'));
    fs.writeFileSync(script, `
      const fs = require('node:fs');
      let input = '';
      process.stdin.setEncoding('utf8').on('data', chunk => input += chunk).on('end', () => {
        fs.writeFileSync('receipt.json', JSON.stringify({ args: process.argv.slice(2), input }));
        console.log(JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'DONE: Fixture result' } }));
        console.log(JSON.stringify({ type: 'turn.completed' }));
      });
    `);
    fs.writeFileSync(path.join(root, 'config.json'), JSON.stringify({
      name: 'Test', language: 'de', linkLabs, devProvider: linkLabs ? 'claude' : 'codex', devFolder: linkLabs ? root : project,
      wakeWord: false, proactive: false, deathRoasts: false, walk: false,
    }));
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== 'path'));
    app = await electron.launch({
      args: [path.resolve(__dirname, '..')],
      env: { ...env, PATH: root, BUDDY_CONFIG_DIR: root, BUDDY_USER_DATA: path.join(root, 'ud'),
        BUDDY_TEST: '1', BUDDY_CLAUDE_PORT: '0' },
    });
    await app.firstWindow();
    if (linkLabs) await app.evaluate(({ app }, folder) => app.setPath('appData', folder), root);
    const opened = app.waitForEvent('window');
    await app.evaluate(({ dialog }) => {
      dialog.showMessageBox = async options => {
        global.preview = options;
        return { response: 1 };
      };
      global.__openApp();
    });
    const page = await opened;
    await page.locator('#text').fill('Zentex, lass Codex die Tests starten');
    await page.locator('#text').press('Enter');
    await page.locator('#log').getByText(/Fixture result/).waitFor({ timeout: 20000 });
    const preview = await app.evaluate(() => global.preview);
    assert.match(preview.message, /Codex/);
    assert.equal(preview.detail, fs.realpathSync.native(project) + '\n\ndie Tests starten');
    assert.equal(preview.cancelId, 0);
    const receipt = JSON.parse(fs.readFileSync(path.join(project, 'receipt.json')));
    assert.deepEqual(receipt.args, ['exec', '--json', '-']);
    assert.ok(receipt.input.endsWith('die Tests starten'));
    console.log('Zentex chat → confirmation → Codex fixture → visible result passed');
  } finally {
    await app?.close();
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 });
  }
}
smoke(false).then(() => smoke(true)).catch(error => { console.error(error); process.exitCode = 1; });
