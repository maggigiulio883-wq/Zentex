// Pure helpers used by main.js, kept here so they can be tested without Electron (see logic.test.js).

// "Hey Zentex, öffne Discord" -> { rest: "öffne Discord" }; no wake word -> null.
// Also the way Whisper really writes it: Centex, Sentex, Zentechs, and "Hey" heard as Pay/Hate/Hay (glued: "PayZentex").
const WAKE = /\b(?:(?:hey|hi|hallo|ok(?:ay)?|ey|he|hay|pay|hate)[\s,!.]*)?(?:z|c|s|x)en ?(?:t|d)e(?:x|chs|cks|ks|cs)\b[\s,!.]*/i;
function parseWake(text) {
  const m = String(text || '').match(WAKE);
  if (!m) return null;
  return { rest: text.slice(m.index + m[0].length).replace(/^[\s,.!?]+|[\s.]+$/g, '') };
}

// "[lachen] Haha, du Noob." -> { mood: 'laugh', text: 'Haha, du Noob.' }. Any [tags] are never spoken.
const MOODS = { lachen: 'laugh', sauer: 'angry', 'überrascht': 'surprised', verliebt: 'love', traurig: 'sad',
  laugh: 'laugh', angry: 'angry', surprised: 'surprised', love: 'love', sad: 'sad' }; // German and English tags
function parseMood(reply) {
  const tag = String(reply || '').match(/^\s*\[([^\]]+)\]/);
  const mood = tag ? MOODS[tag[1].trim().toLowerCase()] || null : null;
  const text = String(reply || '').replace(/\[[^\]]*\]/g, '').replace(/\s{2,}/g, ' ').trim() || 'Hm.';
  return { mood, text };
}

// Only plain web links may be opened (no file:, javascript:, ms-settings: ...).
const isWebUrl = url => /^https?:\/\/[^\s]+$/i.test(String(url || ''));

// Process names for taskkill: letters, digits, space, dot, dash, underscore only.
function exeName(name) {
  const p = String(name || '').trim();
  if (!/^[\w .-]{1,60}$/.test(p)) return null;
  return /\.exe$/i.test(p) ? p : p + '.exe';
}

// Best shortcut for an app name: exact match first, then the shortest name containing it.
function findApp(shortcuts, name) {
  const q = String(name || '').toLowerCase().trim();
  if (!q) return null;
  return shortcuts.find(s => s.name.toLowerCase() === q)
    || shortcuts.filter(s => s.name.toLowerCase().includes(q)).sort((a, b) => a.name.length - b.name.length)[0]
    || null;
}

// "Wie komm ich an dem Boss vorbei?" -> true. Such questions always get a web search, so tips are never made up.
const HELP = new RegExp('\\b(' + [
  // German
  'wie (komm|schaff|besieg|bekomm|krieg|find|mach|lös|loes|überleb|craft|bau)\\w*', 'wo (find|bekomm|krieg|ist)\\w*', 'hilf\\w*', 'tipps?',
  'lösung', 'loesung', 'skillung', 'rätsel', 'raetsel', 'komm (ich )?nicht (weiter|vorbei)',
  // English
  'how (do|can|to) (i |you )?(beat|get|find|kill|solve|craft|build|unlock|survive|pass|defeat)\\w*', "where (do|can|is|are) (i )?(find|get)?\\w*",
  'help( me)?', 'tips?', 'stuck', 'best (build|loadout|weapon|class)',
  // both
  'guide', 'walkthrough', 'build', 'boss\\w*', 'quest\\w*', 'puzzle',
].join('|') + ')\\b', 'i');
const isGameHelp = text => HELP.test(String(text || ''));

// Which AI thinks: the one picked in the settings if its key is there, otherwise Groq, Gemini, Claude in that order.
// Groq first: in tests it called the tools reliably; Gemini Lite sometimes said "done" without doing it.
// Gemini still does the seeing and aiming (pickVision), where it was pixel-exact.
function pickBrain(cfg = {}) {
  // Ollama needs no key; it is used only when picked in the settings (we can't know it is installed).
  if (['freellmapi', 'codex', 'claude-code'].includes(cfg.brain)) return cfg.brain;
  const has = { gemini: !!cfg.geminiKey, groq: !!cfg.groqKey, claude: !!cfg.apiKey, ollama: cfg.brain === 'ollama' };
  if (has[cfg.brain]) return cfg.brain;
  return ['groq', 'gemini', 'claude'].find(b => has[b]) || null;
}
// Which AI looks at the screen (needs images): Gemini if there, else Groq's vision model.
const pickVision = (cfg = {}) => (cfg.geminiKey ? 'gemini' : cfg.groqKey ? 'groq' : null);

// From Gemini's model list: the newest stable "flash-lite" chat model, else the newest "flash".
// Lite answered in ~1 s and passed every brain test; the big flash models were overloaded (503, 15 s+).
function bestGeminiModel(ids = []) {
  const clean = ids.map(id => String(id).replace(/^models\//, ''));
  const ver = id => parseFloat(id.match(/^gemini-(\d+(?:\.\d+)?)/)[1]);
  const newest = re => clean.filter(id => re.test(id)).sort((a, b) => ver(b) - ver(a))[0];
  return newest(/^gemini-\d+(\.\d+)?-flash-lite$/) || newest(/^gemini-\d+(\.\d+)?-flash$/) || null;
}

// Clicks that buy, pay, delete, install or send something always need a spoken "yes" first,
// whatever the AI decides (in a test, one brain clicked "In den Warenkorb" without asking).
const RISKY = /(kauf|bezahl|zahlung|zahlen|checkout|kasse|bestell|order|purchase|buy|warenkorb|cart|abonn|subscribe|lösch|loesch|delete|entfern|remove|deinstall|uninstall|install|send|absend|abschick|post|veröffentlich|publish|teilen|share|überweis|transfer|spende|donat|bestätig|confirm)/i;
const isRiskyClick = target => RISKY.test(String(target || ''));

// App language: English unless German is picked in the settings.
const lang = (cfg = {}) => (cfg.language === 'de' ? 'de' : 'en');

// ---------- Claude Code ----------
// Folder name for a Claude Code project, from what the brain picked: letters, digits, space, dash, underscore (no dots, no slashes).
const projectName = s => String(s || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40) || null;

// Adds Zentex's hooks ("Claude is done", "Claude needs you") to Claude Code's settings.json object, once; keeps everything else.
function addClaudeHooks(settings, url) {
  const hooks = { ...(settings.hooks || {}) };
  for (const [event, matcher] of [['Stop'], ['Notification', 'permission_prompt']]) {
    const groups = hooks[event] || [];
    if (!JSON.stringify(groups).includes(url)) hooks[event] = [...groups, { ...(matcher && { matcher }), hooks: [{ type: 'http', url, timeout: 5 }] }];
  }
  return { ...settings, hooks };
}

// One JSON-RPC message from Claude Code's MCP client -> Zentex's reply, or null for a notification (nothing to answer).
async function mcpReply(msg, { tools, instructions, version, callTool }) {
  if (!msg || msg.id === undefined || msg.id === null) return null;
  const ok = result => ({ jsonrpc: '2.0', id: msg.id, result });
  const fail = (code, message) => ({ jsonrpc: '2.0', id: msg.id, error: { code, message } });
  switch (msg.method) {
    case 'initialize': return ok({ protocolVersion: msg.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'zentex', version }, instructions });
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools });
    case 'tools/call': {
      const { name, arguments: args = {} } = msg.params || {};
      if (!tools.some(t => t.name === name)) return fail(-32602, 'Unknown tool: ' + name);
      return ok({ content: [{ type: 'text', text: String(await callTool(name, args)) }] });
    }
    default: return fail(-32601, 'Method not found: ' + msg.method);
  }
}

// Wraps the task Zentex's brain wrote in the context Claude Code needs to do good work on its own:
// who it works for, what it can't do in this mode, when it is done, how to ask back, how to report.
function claudeBrief(task, { again = false, language = 'en', user = 'the user' } = {}) {
  const spoken = language === 'de' ? 'German' : 'English';
  return [
    `You are working for ${user}, who is not a programmer. They asked their desktop voice assistant Zentex for this, and Zentex passed it on to you. Nobody is watching the terminal.`,
    again ? 'This folder already holds the project from an earlier job. Read it first and change it; do not start over.' : 'This folder is empty. Build the project here from scratch.',
    '',
    '<task>', task.trim(), '</task>',
    '',
    '<how_to_work>',
    '- You can create and edit files in this folder, but you cannot run shell commands (no npm, pip, git, builds or servers). So pick tech that works without installing anything: for apps, sites and games prefer one index.html with plain HTML, CSS and JavaScript that runs by double-clicking it.',
    '- Make it complete and working, not a sketch: real content instead of placeholders, it looks good, handles the obvious edge cases, and works with keyboard and mouse.',
    '- Fill small gaps with sensible choices yourself. Only if a decision really changes the result, ask one short question with the zentex ask tool; it is spoken aloud, so plain words, no code.',
    `- When you are done, check the files once more against the task, then call the zentex say tool with one or two short spoken ${spoken} sentences: what you built and how to open it (e.g. "double-click index.html in the Zentex Projects folder").`,
    '</how_to_work>',
  ].join('\n');
}

// Gemini reports normalized coordinates. Electron windows are placed in logical pixels.
function pointerPosition(box, bounds) {
  if (!Array.isArray(box) || box.length !== 4 ||
      box.some(value => !Number.isFinite(value) || value < 0 || value > 1000)) return null;
  const [top, left, bottom, right] = box;
  if (top >= bottom || left >= right) return null;
  return {
    x: bounds.x + Math.min(bounds.width - 1, Math.round((left + right) * bounds.width / 2000)),
    y: bounds.y + Math.min(bounds.height - 1, Math.round((top + bottom) * bounds.height / 2000)),
  };
}

module.exports = { pointerPosition, claudeBrief, projectName, addClaudeHooks, mcpReply, parseWake, parseMood, isWebUrl, exeName, findApp, isGameHelp, pickBrain, pickVision, bestGeminiModel, isRiskyClick, lang, MOODS };
