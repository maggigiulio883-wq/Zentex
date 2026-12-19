const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { isChatDirectory } = require('./account-chat');

test('ignore internal Claude hooks even after cleanup, but keep project notifications', async () => {
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'zentex-chat-'));
  await fs.rmdir(cwd);
  assert.equal(isChatDirectory(cwd), true);
  assert.equal(isChatDirectory(cwd.toUpperCase() + path.sep), true);
  assert.equal(isChatDirectory(path.join(os.tmpdir(), 'zentex-chat-project')), false);
  assert.equal(isChatDirectory(path.join(os.homedir(), 'projects', path.basename(cwd))), false);
  assert.equal(isChatDirectory(undefined), false);
});
