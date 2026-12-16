'use strict';
const byId = id => document.getElementById(id);
const surface = byId('surface'), selection = byId('selection'), status = byId('status');
const submit = byId('submit'), cancel = byId('cancel'), note = byId('note');
const german = new URLSearchParams(location.search).get('lang') === 'de';
const strings = german ? {
  select: 'Zieh einen Rahmen um die Stelle. Nur dieser Ausschnitt wird nach deiner Bestätigung an Gemini gesendet.',
  note: 'Frage zum Ausschnitt (optional)', send: 'Ausschnitt an Gemini senden',
  cancel: 'Abbrechen', error: 'Der Ausschnitt ist zu klein. Zieh einen größeren Rahmen.',
  capture: 'Die Vorschau konnte nicht geladen werden.',
} : {
  select: 'Drag a box around the area. Only your selection is sent to Gemini after you confirm.',
  note: 'Question about the selection (optional)', send: 'Send selection to Gemini',
  cancel: 'Cancel', error: 'That selection is too small. Drag a larger box.',
  capture: 'Could not load the screenshot preview.',
};
document.documentElement.lang = german ? 'de' : 'en';
byId('note-label').textContent = strings.note;
status.textContent = strings.select;
submit.textContent = strings.send;
cancel.textContent = strings.cancel;
let start, activeId, rect, ready = false;
function point(event) {
  return { x: Math.max(0, Math.min(innerWidth, event.clientX)), y: Math.max(0, Math.min(innerHeight, event.clientY)) };
}
function draw(end) {
  rect = { left: Math.min(start.x, end.x), right: Math.max(start.x, end.x),
    top: Math.min(start.y, end.y), bottom: Math.max(start.y, end.y) };
  selection.hidden = false;
  Object.assign(selection.style, { left: rect.left + 'px', top: rect.top + 'px',
    width: (rect.right - rect.left) + 'px', height: (rect.bottom - rect.top) + 'px' });
}
surface.addEventListener('pointerdown', event => {
  if (!ready || event.button !== 0 || activeId !== undefined) return;
  event.preventDefault();
  activeId = event.pointerId;
  surface.setPointerCapture(activeId);
  start = point(event); draw(start); submit.disabled = true;
  status.textContent = strings.select;
});
surface.addEventListener('pointermove', event => { if (activeId === event.pointerId) draw(point(event)); });
surface.addEventListener('pointerup', event => {
  if (activeId !== event.pointerId) return;
  draw(point(event)); activeId = undefined;
  submit.disabled = rect.right - rect.left < 10 || rect.bottom - rect.top < 10;
  if (submit.disabled) status.textContent = strings.error;
});
surface.addEventListener('pointercancel', () => {
  activeId = undefined; rect = null; selection.hidden = true; submit.disabled = true;
});
window.addEventListener('resize', () => {
  activeId = undefined; rect = null; selection.hidden = true; submit.disabled = true;
});
submit.addEventListener('click', async () => {
  if (!rect || submit.disabled) return;
  submit.disabled = true;
  const normalized = { left: rect.left / innerWidth, right: rect.right / innerWidth,
    top: rect.top / innerHeight, bottom: rect.bottom / innerHeight };
  try { if (await window.zentexSnippet.submit(normalized, note.value)) return; } catch {}
  status.textContent = strings.error;
});
cancel.addEventListener('click', () => window.zentexSnippet.cancel());
window.addEventListener('keydown', event => { if (event.key === 'Escape') window.zentexSnippet.cancel(); });
(async () => {
  try {
    const url = await window.zentexSnippet.preview();
    if (!url) throw new Error('No preview');
    const img = byId('preview');
    img.src = url;
    await img.decode();
    ready = true;
  } catch { status.textContent = strings.capture; }
})();
