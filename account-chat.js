const { execFile } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { executable } = require('./development');

const chatPrefix = path.join(os.tmpdir(), 'zentex-chat-');

// Stop hooks may arrive after the CLI exits and its temporary directory is gone.
function isChatDirectory(cwd) {
  if (typeof cwd !== 'string' || !cwd) return false;
  const dir = path.resolve(cwd);
  return dir.toLowerCase().startsWith(chatPrefix.toLowerCase()) &&
    /^[a-z0-9]{6}$/i.test(dir.slice(chatPrefix.length));
}

async function accountChat(provider, cfg, messages) {
  if (provider === 'freellmapi') {
    const url = new URL(cfg.freeUrl);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || !cfg.freeModel) {
      throw new Error('FreeLLMAPI requires an HTTPS base URL and model ID.');
    }
    const basePath = url.pathname.replace(/\/$/, '');
    url.pathname = basePath.endsWith('/chat/completions') ? basePath : basePath + '/chat/completions';
    const response = await fetch(url, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(60000),
      headers: { 'Content-Type': 'application/json', ...(cfg.freeKey && { Authorization: 'Bearer ' + cfg.freeKey }) },
      body: JSON.stringify({ model: cfg.freeModel, messages }),
    });
    if (!response.ok) throw new Error('FreeLLMAPI HTTP ' + response.status);
    const reply = (await response.json()).choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) throw new Error('FreeLLMAPI returned no text.');
    return reply.trim();
  }
  const codex = provider === 'codex';
  const [file, ...prefix] = executable(codex ? 'codex' : 'claude');
  const args = codex
    ? ['exec', '--skip-git-repo-check', '--ephemeral', '--sandbox', 'read-only', '--disable', 'shell_tool', '--json', '-']
    : ['-p', '--tools', '', '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}', '--no-session-persistence'];
  const cwd = await fs.mkdtemp(chatPrefix);
  const env = { ...process.env };
  for (const key of ['ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'CODEX_API_KEY', 'ANTHROPIC_AUTH_TOKEN']) delete env[key];
  try {
    const output = await new Promise((resolve, reject) => {
      const child = execFile(file, [...prefix, ...args], { cwd, env, windowsHide: true, timeout: 90000, maxBuffer: 2000000 },
        (error, stdout) => error ? reject(new Error('Check your CLI installation, login and usage limit.')) : resolve(stdout.trim()));
      child.stdin.on('error', reject);
      child.stdin.end(JSON.stringify(messages));
    });
    const reply = codex ? output.split(/\r?\n/).map(line => JSON.parse(line))
      .filter(event => event.type === 'item.completed' && event.item?.type === 'agent_message').at(-1)?.item.text : output;
    if (!reply) throw new Error('CLI returned no text.');
    return reply;
  } finally { await fs.rm(cwd, { force: true, recursive: true }); }
}
module.exports = { accountChat, isChatDirectory };
