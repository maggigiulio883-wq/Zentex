// Claude Code bridge: Zentex as MCP server, the "Claude is done" hook, the claude_code job and Settings → Connect.
// A fake claude CLI (fixtures/claude) stands in for the real one; config, home and projects live in a temp folder.
const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');
const os = require('os');
const fs = require('fs');

const PORT = 7866;
const url = p => `http://127.0.0.1:${PORT}${p}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zentex-claude-'));
const log = path.join(tmp, 'claude.log');
const projects = path.join(tmp, 'projects');
let app, win;

test.beforeAll(async () => {
  app = await electron.launch({ args: [path.join(__dirname, '..')], env: {
    ...process.env, BUDDY_TEST: '1', BUDDY_USER_DATA: path.join(tmp, 'data'), BUDDY_CONFIG_DIR: tmp, BUDDY_CLAUDE_PORT: String(PORT),
    BUDDY_PROJECTS_DIR: projects, HOME: tmp, USERPROFILE: tmp, FAKE_CLAUDE_LOG: log,
    PATH: path.join(__dirname, 'fixtures', 'claude') + path.delimiter + process.env.PATH,
  } });
  win = await app.firstWindow();
  await win.waitForLoadState('domcontentloaded');
  await expect.poll(() => fetch(url('/mcp'), { method: 'POST', body: '{}' }).then(r => r.status, () => 0)).toBe(202);
});
test.afterAll(async () => { await app?.close(); });

const rpc = (body, headers = {}) => fetch(url('/mcp'), { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const bubble = () => win.getByRole('status');

test('CC-E1 MCP: initialize, tools, notifications; browsers and GET are turned away', async () => {
  const init = await (await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't' } } })).json();
  expect(init.result.serverInfo.name).toBe('zentex');
  expect(init.result.capabilities).toEqual({ tools: {} });
  expect((await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202);
  const list = await (await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })).json();
  expect(list.result.tools.map(t => t.name)).toEqual(['say', 'ask']);
  expect((await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/list' }, { Origin: 'https://evil.example' })).status).toBe(403);
  expect((await fetch(url('/mcp'))).status).toBe(405);
});

test('CC-E2 say: Claude Code makes Zentex talk', async () => {
  const r = await (await rpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'say', arguments: { text: 'Build is green.' } } })).json();
  expect(r.result.content[0].type).toBe('text');
  await expect(bubble()).toHaveText('Build is green.');
});

test('CC-E3 Stop hook: Zentex says Claude is done (plain line without a brain)', async () => {
  const res = await fetch(url('/hook'), { method: 'POST', body: JSON.stringify({ hook_event_name: 'Stop', cwd: path.join(tmp, 'my-shop'), last_assistant_message: 'Done.' }) });
  expect(await res.json()).toEqual({});
  await expect(bubble()).toHaveText('Claude Code is done with "my-shop".', { timeout: 15000 });
});

test('CC-E4 claude_code: job runs in its project folder with the task on stdin, then Zentex reports', async () => {
  const first = await app.evaluate((_e, a) => global.__buddyRunTool('claude_code', a), { task: 'Make a todo app; rm -rf /', project: '../todo' });
  expect(first).toContain('"todo"');
  const again = await app.evaluate((_e, a) => global.__buddyRunTool('claude_code', a), { task: 'x', project: 'todo' });
  expect(again).toContain('noch'); // still busy with that project
  await expect(bubble()).toHaveText('Claude Code is done with "todo".', { timeout: 20000 });
  const sent = fs.readFileSync(path.join(projects, 'todo', 'task.txt'), 'utf8');
  expect(sent).toContain('<task>\nMake a todo app; rm -rf /\n</task>'); // the task, wrapped in Zentex's brief
  expect(sent).toContain('cannot run shell commands');
  const run = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse).find(l => l.args[0] === '-p');
  expect(run.args).toEqual(['-p', '--output-format', 'json', '--permission-mode', 'acceptEdits', '--allowedTools', 'mcp__zentex']);
});

test('CC-E5 Settings → Connect: adds the MCP server and the hooks, keeps the rest of settings.json', async () => {
  fs.mkdirSync(path.join(tmp, '.claude'), { recursive: true });
  fs.writeFileSync(path.join(tmp, '.claude', 'settings.json'), JSON.stringify({ model: 'opus' }));
  const settings = app.windows().find(w => w.url().includes('settings.html')) || await app.waitForEvent('window', w => w.url().includes('settings.html'));
  await settings.getByRole('button', { name: 'Connect' }).click();
  await expect(settings.locator('#status')).toHaveText('Connected ✓ Restart Claude Code.');
  const s = JSON.parse(fs.readFileSync(path.join(tmp, '.claude', 'settings.json'), 'utf8'));
  expect(s.model).toBe('opus');
  expect(s.hooks.Stop[0].hooks[0]).toEqual({ type: 'http', url: url('/hook'), timeout: 5 });
  expect(s.hooks.Notification[0].matcher).toBe('permission_prompt');
  const add = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse).find(l => l.args[0] === 'mcp');
  expect(add.args).toEqual(['mcp', 'add', '--transport', 'http', '--scope', 'user', 'zentex', url('/mcp')]);
});
