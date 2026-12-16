const { pointerPosition } = require('./logic');

function withoutWakeName(text) {
  return text.trim().replace(/^(?:hey\s+)?(?:zentex|buddy)[,!: ]+/i, '');
}

function guideRequest(text, active = false) {
  if (active) {
    const change = withoutWakeName(text).match(/^(?:neues ziel|stattdessen|new goal|instead)[,:\s-]+(.+)$/i);
    if (change) return change[1].trim();
  }
  return withoutWakeName(text).match(/^(?:zeig(?:e)? mir (?:den weg|schritt für schritt)|guide me|show me step by step|walk me through)(?:$|[,:\s-]+)(.*)$/i)?.[1]?.trim() ?? null;
}

function guideCommand(text) {
  const input = withoutWakeName(text).replace(/[.!?]+$/, '').toLowerCase();
  if (/^(weiter|nächster schritt|next|next step)$/.test(input)) return 'next';
  if (/^(erneut prüfen|bildschirm erneut prüfen|check again|recheck)$/.test(input)) return 'check';
  if (/^(abbrechen|anleitung abbrechen|cancel|cancel walkthrough)$/.test(input)) return 'cancel';
}

function readStep(content, bounds) {
  let value;
  try { value = JSON.parse(content.trim().replace(/^```(?:json)?\s*|\s*```$/gi, '')); }
  catch { return { kind: 'uncertain' }; }
  if (value?.kind === 'blocked' || value?.kind === 'done') return { kind: value.kind };
  if (value?.kind !== 'step' || value.confidence !== 'high') return { kind: 'uncertain' };
  const clean = (text, max) => typeof text === 'string' && text.trim().length <= max ? text.trim().replace(/\s+/g, ' ') : '';
  const position = pointerPosition(value.box_2d, bounds);
  const target = clean(value.target, 60);
  const instruction = clean(value.instruction, 170);
  if (!position || !target || !instruction) return { kind: 'uncertain' };
  const [top, left, bottom, right] = value.box_2d;
  const size = { width: (right - left) * bounds.width / 1000, height: (bottom - top) * bounds.height / 1000 };
  return { kind: 'step', target, instruction, position, size };
}

function createGuide({ inspect, point, clear, changed, report }) {
  let session;
  const state = () => session?.phase || 'idle';
  function phase(next) {
    session.phase = next;
    changed(next);
  }
  function cancel() {
    if (!session) return;
    session.abort.abort();
    session = undefined;
    clear();
    changed('idle');
  }
  function start(goal) {
    if (session || !goal) return false;
    session = { goal, previous: null, abort: new AbortController() };
    phase('consent');
    return true;
  }
  async function advance(action) {
    const allowed = { share: ['consent'], next: ['waiting'], check: ['waiting', 'uncertain'] }[action];
    if (!session || !allowed?.includes(state())) return;
    const current = session;
    const signal = current.abort.signal;
    phase('checking');
    clear();
    try {
      const result = await inspect(current.goal, current.previous, action, signal);
      if (signal.aborted) return;
      if (result.kind === 'blocked' || result.kind === 'done') {
        cancel();
        report(result.kind);
        return;
      }
      if (result.kind === 'step' && await point(result.position, result.target, result.size, result.instruction)) {
        if (signal.aborted) return;
        current.previous = { target: result.target, instruction: result.instruction };
        phase('waiting');
        report('step', result.instruction);
        return;
      }
      if (signal.aborted) return;
      phase('uncertain');
      report('uncertain');
    } catch {
      if (signal.aborted) return;
      phase('uncertain');
      report('error');
    }
  }
  const hint = () => state() === 'waiting' ? session.previous.instruction : '';
  return { state, start, advance, cancel, hint };
}

module.exports = { createGuide, guideRequest, guideCommand, readStep };
