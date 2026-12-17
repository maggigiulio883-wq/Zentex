'use strict';

const MAX_AUDIO_BYTES = 2 * 1024 * 1024;
const MAX_TURNS = 8;

function createLiveVoice({ transcribe, reply, log }) {
  let active, counter = 0;
  function stop(owner, id) {
    if (!active || active.owner !== owner || (id != null && id !== active.id)) return false;
    const session = active;
    active = null;
    session.abort.abort();
    return true;
  }
  return {
    active: () => !!active,
    start(owner, config) {
      if (active) return null;
      active = { owner, config, id: ++counter, abort: new AbortController(), history: [], pending: false };
      return active.id;
    },
    stop,
    async turn(owner, id, bytes) {
      const session = active;
      if (!session || session.owner !== owner || session.id !== id || session.pending ||
          !(bytes instanceof Uint8Array) || !bytes.byteLength || bytes.byteLength > MAX_AUDIO_BYTES) return {};
      session.pending = true;
      const signal = session.abort.signal;
      try {
        const heard = (await transcribe(bytes, session.config, signal)).slice(0, 1000).trim();
        if (signal.aborted || !heard) return {};
        if (/^(?:zentex[,.!]?\s+)?(?:live[- ]gespräch (?:stopp(?:en)?|beenden)|stop live conversation)[.!?]*$/i.test(heard)) {
          return { stop: true };
        }
        const text = (await reply(heard, session.history.slice(), session.config, signal)).slice(0, 1800);
        if (signal.aborted || !text) return {};
        session.history.push({ role: 'user', content: heard }, { role: 'assistant', content: text });
        session.history = session.history.slice(-MAX_TURNS * 2);
        log(heard, text);
        return { text };
      } finally {
        session.pending = false;
      }
    },
  };
}

module.exports = { createLiveVoice };
