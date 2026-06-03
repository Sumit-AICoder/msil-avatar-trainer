// Ring-buffered timeline of session events. Persists each session to
// localStorage under msil:session:<id> so the Report page can read it back.

const MAX_EVENTS = 2000;

export function createSessionLogger({ moduleId, sessionId }) {
  const startedAt = Date.now();
  const events = [];
  let scoreSamples = [];
  let answers = [];

  function push(kind, data) {
    if (events.length >= MAX_EVENTS) events.shift();
    events.push({ kind, t: Date.now() - startedAt, ...data });
  }

  return {
    sessionId,
    moduleId,
    startedAt,
    log(ev) { push('violation', ev); },
    note(msg, extra) { push('note', { msg, ...(extra || {}) }); },
    score(s) { scoreSamples.push({ t: Date.now() - startedAt, s }); },
    answer(a) { answers.push({ t: Date.now() - startedAt, ...a }); },
    snapshot() {
      return { sessionId, moduleId, startedAt, events: [...events], scoreSamples: [...scoreSamples], answers: [...answers] };
    },
    persist(extra = {}) {
      const payload = { ...this.snapshot(), endedAt: Date.now(), ...extra };
      try {
        localStorage.setItem(`msil:session:${sessionId}`, JSON.stringify(payload));
        localStorage.setItem(`msil:lastSession:${moduleId}`, sessionId);
      } catch (e) {
        console.warn('Failed to persist session', e);
      }
      return payload;
    },
  };
}

export function loadSession(sessionId) {
  try {
    const raw = localStorage.getItem(`msil:session:${sessionId}`);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function loadLastSessionForModule(moduleId) {
  const id = localStorage.getItem(`msil:lastSession:${moduleId}`);
  return id ? loadSession(id) : null;
}
