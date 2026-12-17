'use strict';

window.setupLiveVoice = function setupLiveVoice({ api, button, status, labels }) {
  let active;
  const show = (key, error) => {
    const l = labels();
    button.textContent = l[active ? 'liveStop' : 'liveStart'];
    button.setAttribute('aria-pressed', String(!!active));
    status.textContent = error || l[key] || '';
  };

  function stop(reason) {
    const session = active;
    if (!session) return;
    active = null;
    // Do this synchronously: pending network or permission promises cannot keep the mic open.
    clearInterval(session.timer);
    clearTimeout(session.voiceTimer);
    const utterance = session.utterance;
    session.finishVoice?.();
    if (session.recorder?.state === 'recording') session.recorder.stop();
    session.stream?.getTracks().forEach(track => track.stop());
    session.context?.close().catch(() => {});
    if (utterance) window.speechSynthesis.cancel();
    if (session.id != null) api.liveStop(session.id).catch(() => {});
    show(reason);
  }

  function listen(session) {
    if (active !== session) return;
    const analyser = session.analyser;
    const buf = new Float32Array(analyser.fftSize);
    const rec = new MediaRecorder(session.stream, { mimeType: 'audio/webm' });
    session.recorder = rec;
    session.stream.getAudioTracks().forEach(track => { track.enabled = true; });
    const chunks = [];
    rec.ondataavailable = event => chunks.push(event.data);
    rec.onerror = () => { if (active === session) stop('liveMicError'); };
    const start = performance.now();
    let first = 0, last = 0, floor = 0.006, spoken = false;
    rec.onstop = async () => {
      if (active !== session || !spoken) return;
      session.stream.getAudioTracks().forEach(track => { track.enabled = false; });
      show('liveThinking');
      try {
        const bytes = new Uint8Array(await new Blob(chunks, { type: 'audio/webm' }).arrayBuffer());
        if (active !== session) return;
        const result = await api.liveTurn(session.id, bytes);
        if (active !== session) return;
        if (result.stop) { stop(); return; }
        if (result.error) { stop(); show('', result.error); return; }
        if (result.text) {
          show('liveSpeaking');
          await speak(session, result.text);
        }
        if (active === session) listen(session);
      } catch {
        if (active === session) stop('liveError');
      }
    };
    rec.start(500);
    show('liveListening');
    session.timer = setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      const rms = Math.sqrt(buf.reduce((sum, n) => sum + n * n, 0) / buf.length);
      const now = performance.now();
      if (rms > Math.max(0.014, floor * 3)) {
        if (!first) first = now;
        last = now;
        if (now - first >= 150) spoken = true;
      } else {
        if (!spoken && last && now - last > 100) first = 0;
        if (!first) floor = floor * 0.98 + rms * 0.02;
      }
      // Restart the buffer periodically so leading silence is never uploaded in full.
      if (now - start > 16000 || (spoken && now - last > 850) || (spoken ? now - first > 12000 : !first && now - start > 4000)) {
        clearInterval(session.timer);
        rec.stop();
        if (!spoken) {
          session.idleSince ??= start;
          if (now - session.idleSince > 45000) return stop('liveTimeout');
          if (active === session) listen(session);
        } else {
          session.idleSince = undefined;
        }
      }
    }, 50);
  }

  function speak(session, text) {
    const synth = window.speechSynthesis;
    const locale = document.documentElement.lang === 'de' ? 'de-DE' : 'en-US';
    const voice = synth?.getVoices().find(v => v.localService && v.lang.toLowerCase().startsWith(locale.slice(0, 2)));
    if (!voice) return Promise.resolve(); // text is always available in chat
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale;
    utterance.voice = voice;
    session.utterance = utterance;
    return new Promise(resolve => {
      const finish = () => {
        clearTimeout(session.voiceTimer);
        session.utterance = null;
        session.finishVoice = null;
        resolve();
      };
      session.finishVoice = finish;
      utterance.onend = utterance.onerror = finish;
      session.voiceTimer = setTimeout(() => { synth.cancel(); finish(); }, 60000);
      synth.speak(utterance);
    });
  }

  async function start() {
    const session = {};
    active = session;
    show('liveStarting');
    try {
      const result = await api.liveStart();
      if (active !== session) {
        if (result.id != null) await api.liveStop(result.id);
        return;
      }
      if (result.id == null) return stop(({ key: 'liveKey', busy: 'busy' })[result.code] || 'liveError');
      session.id = result.id;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (active !== session) { stream.getTracks().forEach(track => track.stop()); return; }
      session.stream = stream;
      stream.getAudioTracks().forEach(track => track.addEventListener('ended', () => {
        if (active === session) stop('liveMicError');
      }));
      session.context = new AudioContext();
      session.analyser = session.context.createAnalyser();
      session.analyser.fftSize = 1024;
      session.context.createMediaStreamSource(stream).connect(session.analyser);
      await session.context.resume();
      listen(session);
    } catch { if (active === session) stop('liveMicError'); }
  }

  button.addEventListener('click', () => { if (active) stop(); else start(); });
  document.addEventListener('keydown', event => { if (active && event.key === 'Escape') stop(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', () => stop());
  return { stop, refresh: () => { if (!active) show(); } };
};
