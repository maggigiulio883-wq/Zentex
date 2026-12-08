// Stand-in for the claude CLI in e2e/claude.spec.js: logs its arguments, and for "-p" answers like `claude -p --output-format json`.
const fs = require('fs');
fs.appendFileSync(process.env.FAKE_CLAUDE_LOG, JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd() }) + '\n');
if (process.argv[2] !== '-p') process.exit(0);
let task = '';
process.stdin.on('data', d => { task += d; }).on('end', () => {
  fs.writeFileSync('task.txt', task);
  setTimeout(() => console.log(JSON.stringify({ type: 'result', is_error: false, result: 'Built it: ' + task })), 1500);
});
