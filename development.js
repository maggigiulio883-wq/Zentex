const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

// Only direct commands from answer(), never a model-generated tool call or a hook.
function developmentRequest(text) {
  const match = text.trim().match(/^(?:(?:hey\s+)?(?:zentex|buddy)[,!: ]+)?(?:bitte |please )?(?:(?:lass|beauftrage|ask|let)\s+(codex|claude code)\b(?:\s+to\b)?|(?:codex|claude code|dev|entwicklungsauftrag)\s*:)[,:\s-]*([\s\S]*)$/i);
  return match ? match[2].trim() : null;
}

// Resolve only absolute PATH entries. Never search the project for a CLI or run a .cmd shim.
function executable(provider, {
  win = process.platform === 'win32', search = process.env.PATH || '',
  isFile = file => fs.statSync(file, { throwIfNoEntry: false })?.isFile(),
} = {}) {
  const paths = win ? path.win32 : path.posix;
  const dirs = search.split(paths.delimiter).filter(d => paths.isAbsolute(d));
  const find = name => dirs.map(d => paths.join(d, name)).find(isFile);
  const native = find(provider + (win ? '.exe' : ''));
  if (native) return [native];
  if (win) {
    const script = find(provider === 'codex' ? 'node_modules/@openai/codex/bin/codex.js' : 'node_modules/@anthropic-ai/claude-code/cli.js');
    const node = find('node.exe');
    if (script && node) return [node, script];
  }
  throw new Error('CLI missing');
}

function outcome(provider, stdout, stderr, code) {
  const bad = { status: 'failed' };
  const needs = { status: 'input' };
  try {
    let report;
    if (provider === 'codex') {
      const events = stdout.trim().split(/\r?\n/).map(line => JSON.parse(line));
      if (code !== 0 || events.at(-1)?.type !== 'turn.completed' || events.some(e => e.type === 'turn.failed')) throw new Error();
      report = events.filter(e => e.type === 'item.completed' && e.item?.type === 'agent_message').at(-1)?.item.text;
    } else {
      const result = JSON.parse(stdout);
      if (result.permission_denials?.length) return needs;
      if (code !== 0 || result.is_error || result.subtype !== 'success') throw new Error();
      report = result.result;
    }
    const match = report?.trim().match(/^(DONE|FAILED|INPUT):\s*([\s\S]+)$/);
    if (!match) return { status: 'review' };
    return { status: { DONE: 'done', FAILED: 'failed', INPUT: 'input' }[match[1]],
      detail: match[2].replace(/[\x00-\x1f]+/g, ' ').slice(0, 350) };
  } catch {
    return /login|log in|sign in|authentication|approval required|permission denied|not inside a trusted directory/i.test(stderr + stdout) ? needs : bad;
  }
}

function runDeveloper({ provider, cwd, task, de }, resolveCli = executable, launch = spawn) {
  const [file, ...prefix] = resolveCli(provider);
  const args = provider === 'codex' ? ['exec', '--json', '-'] : ['-p', '--output-format', 'json'];
  const child = launch(file, [...prefix, ...args], { cwd, shell: false, windowsHide: true });
  return new Promise(resolve => {
    let stdout = '', stderr = '';
    child.on('error', () => resolve({ status: 'missing' }));
    let inputFailed = false;
    child.stdin.on('error', () => { inputFailed = true; });
    child.stdout.setEncoding('utf8').on('data', data => {
      stdout += data;
      if (stdout.length > 2000000) {
        stdout = stdout.slice(-2000000);
        if (provider === 'codex') stdout = stdout.slice(stdout.indexOf('\n') + 1);
      }
    });
    child.stderr.setEncoding('utf8').on('data', data => { stderr = (stderr + data).slice(-16000); });
    child.once('close', code => resolve(outcome(provider, stdout, stderr, inputFailed ? -1 : code)));
    child.stdin.end('Work on this request in the selected project. Respect all permissions. Return only one short line in ' +
      (de ? 'German' : 'English') + ' with an English prefix: DONE: verified result, FAILED: failure or failed tests, or INPUT: required clarification, login or permission. Never claim unverified success.\nRequest:\n' + task);
  });
}

async function startDevelopment(cfg, task, confirm, run = runDeveloper) {
  const provider = cfg.devProvider || 'claude';
  if (!['claude', 'codex'].includes(provider) || !task || !cfg.devFolder || !path.isAbsolute(cfg.devFolder)) return { status: 'setup' };
  let cwd;
  try {
    cwd = fs.realpathSync.native(cfg.devFolder);
    if (!fs.statSync(cwd).isDirectory()) return { status: 'setup' };
  } catch { return { status: 'setup' }; }
  const job = { provider, cwd, task, de: cfg.language === 'de' };
  if (!await confirm(job)) return { status: 'cancelled' };
  try { return { status: 'started', result: run(job) }; }
  catch { return { status: 'missing' }; }
}



// Labs stores the most recently opened project first, even after switching to free chat.
async function labsProject(appData) {
  for (const profile of ['Zentex Labs', 'GG Code', 'GG Labs']) {
    let raw;
    try {
      raw = await fs.promises.readFile(path.join(appData, profile, 'preferences.json'), 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') continue;
      return null;
    }
    try {
      const { recent, active } = JSON.parse(raw);
      const folder = Array.isArray(recent) && recent[0];
      if (typeof folder !== 'string' || !path.isAbsolute(folder)) return null;
      const cwd = await fs.promises.realpath(folder);
      if (!(await fs.promises.stat(cwd)).isDirectory()) return null;
      return { folder: cwd, provider: ['codex', 'claude'].includes(active) ? active : null };
    } catch {
      return null;
    }
  }
  return null;
}

module.exports = { executable, developmentRequest, startDevelopment, runDeveloper, outcome, labsProject };
