const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { developmentRequest, startDevelopment, runDeveloper, outcome } = require('./development');
const { tools } = require('./brain');

test('only explicit development commands route to the confirmation, no model tool', () => {
  assert.equal(developmentRequest('Zentex, lass Codex die Tests starten'), 'die Tests starten');
  assert.equal(developmentRequest('Ask Claude Code to run tests'), 'run tests');
  assert.equal(developmentRequest('Dev: prüfe das Projekt'), 'prüfe das Projekt');
  for (const chat of ['Was ist Codex?', 'Kann ich sagen: lass Codex Tests starten?', 'build a site', 'Do not ask Codex to run tests']) {
    assert.equal(developmentRequest(chat), null);
  }
  assert.equal(tools.some(t => t.name === 'claude_code'), false);
});

test('missing project, invalid provider and cancellation never run the CLI', async () => {
  let launched = false;
  const launch = () => { launched = true; };
  for (const cfg of [{}, { devFolder: '.' }, { devFolder: __filename }, { devFolder: __dirname, devProvider: 'other' }]) {
    assert.equal((await startDevelopment(cfg, 'test', assert.fail, launch)).status, 'setup');
  }
  assert.equal((await startDevelopment({ devFolder: __dirname }, 'test', () => false, launch)).status, 'cancelled');
  assert.equal(launched, false);
});

for (const provider of ['claude', 'codex']) {
  test(provider + ' uses confirmed directory, fixed flags and stdin via a real child process', async t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dev project & '));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const task = 'run tests; echo "untrusted" & $(exit 4)';
    const fixture = `
      const fs = require('node:fs');
      fs.writeFileSync('received.json', JSON.stringify([process.argv.slice(1), fs.readFileSync(0,'utf8')]));
      if (process.argv[1] === 'exec') {
        console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'DONE: 3 tests'}}));
        console.log(JSON.stringify({type:'turn.completed'}));
      } else console.log(JSON.stringify({subtype:'success',result:'DONE: 3 tests'}));
    `;
    let preview;
    const job = await startDevelopment({ devProvider: provider, devFolder: dir }, task,
      j => { preview = j; return true; }, j => {
        assert.equal(preview.cwd, fs.realpathSync(dir));
        assert.equal(preview.task, task);
        return runDeveloper(j, name => {
          assert.equal(name, provider);
          return [process.execPath, '-e', fixture, '--'];
        });
      });
    assert.equal(job.status, 'started');
    assert.deepEqual(await job.result, { status: 'done', detail: '3 tests' });
    const [args, input] = JSON.parse(fs.readFileSync(path.join(dir, 'received.json')));
    assert.deepEqual(args, provider === 'codex' ? ['exec', '--json', '-'] : ['-p', '--output-format', 'json']);
    assert.ok(input.endsWith(task));
  });
}

test('failed tests, login, permission denials, broken responses and missing executable', async () => {
  const events = text => JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text } }) + '\n{"type":"turn.completed"}';
  assert.equal(outcome('codex', events('FAILED: 2 tests'), '', 0).status, 'failed');
  assert.equal(outcome('codex', events('INPUT: Which branch?'), '', 0).status, 'input');
  assert.equal(outcome('codex', events('DONE: success'), '', 1).status, 'failed');
  assert.equal(outcome('codex', events('unstructured'), '', 0).status, 'review');
  assert.equal(outcome('codex', '', 'Please run codex login', 1).status, 'input');
  assert.equal(outcome('claude', '{"permission_denials":[{}]}', '', 0).status, 'input');
  assert.equal(outcome('claude', '{"is_error":true}', '', 0).status, 'failed');
  assert.equal(outcome('codex', 'bad JSON', '', 0).status, 'failed');
  const result = await runDeveloper({ provider: 'codex', task: 'test', cwd: __dirname }, () => [path.join(__dirname, 'missing-executable')]);
  assert.equal(result.status, 'missing');
});

test('Windows resolves native executables and npm CLI scripts without cmd or relative PATH entries', () => {
  const { executable } = require('./development');
  const files = new Set(['C:\\Node JS\\node.exe', 'C:\\Tools\\node_modules\\@openai\\codex\\bin\\codex.js',
    'C:\\Tools\\codex.cmd', 'C:\\Tools\\claude.exe', 'codex.exe']);
  const env = { win: true, search: '.;C:\\Tools;C:\\Node JS', isFile: file => files.has(file) };
  assert.deepEqual(executable('codex', env), ['C:\\Node JS\\node.exe', 'C:\\Tools\\node_modules\\@openai\\codex\\bin\\codex.js']);
  assert.deepEqual(executable('claude', env), ['C:\\Tools\\claude.exe']);
  files.delete('C:\\Node JS\\node.exe');
  assert.throws(() => executable('codex', env), /CLI missing/);
});

test('Labs follows project changes without exposing secrets or falling back to stale paths', async t => {
  const { labsProject } = require('./development');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'labs-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const first = fs.mkdirSync(path.join(root, 'GG Code'), { recursive: true });
  const second = fs.mkdirSync(path.join(root, 'Zentex Labs'), { recursive: true });
  const write = (profile, recent, active) => fs.writeFileSync(path.join(profile, 'preferences.json'),
    JSON.stringify({ recent, active, profiles: { custom: { secret: 'private' } } }));
  write(first, [first], 'codex');
  assert.deepEqual(await labsProject(root), { folder: fs.realpathSync(first), provider: 'codex' });
  write(second, [second, first], 'claude');
  assert.deepEqual(await labsProject(root), { folder: fs.realpathSync(second), provider: 'claude' });
  write(second, [first], 'gemini');
  assert.equal((await labsProject(root)).provider, null);
  write(second, [path.join(root, 'deleted'), first], 'codex');
  assert.equal(await labsProject(root), null);
});
