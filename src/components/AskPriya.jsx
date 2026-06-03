// Push-to-talk voice question button. Uses the browser-native
// SpeechRecognition API (Chromium / Safari). On result, we ask the parent to
// resolve the answer (typically: keyword-match against module.faq) and
// pipe it back into the avatar's speak() so Priya answers out loud.

import { useEffect, useRef, useState } from 'react';

const SR =
  typeof window !== 'undefined' &&
  (window.SpeechRecognition || window.webkitSpeechRecognition);

export default function AskPriya({ onAsk, disabled, instructorName = 'the instructor' }) {
  const recogRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [supported, setSupported] = useState(!!SR);

  useEffect(() => {
    if (!SR) { setSupported(false); return; }
    const r = new SR();
    r.lang = 'en-IN';
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.continuous = false;
    r.onresult = (e) => {
      let txt = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        txt += e.results[i][0].transcript;
      }
      setTranscript(txt);
      if (e.results[e.results.length - 1].isFinal) {
        onAsk && onAsk(txt.trim());
      }
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    recogRef.current = r;
    return () => { try { r.abort(); } catch {} };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggle() {
    const r = recogRef.current;
    if (!r) return;
    if (listening) { r.stop(); return; }
    setTranscript('');
    setListening(true);
    try { r.start(); } catch {}
  }

  if (!supported) {
    return (
      <button className="btn ghost" disabled title="Voice recognition not supported in this browser">
        🎤 (unsupported)
      </button>
    );
  }

  return (
    <div className="ask-priya">
      <button
        className={`btn ${listening ? 'primary' : ''}`}
        onClick={toggle}
        disabled={disabled}
        title="Ask the instructor a question"
      >
        {listening ? '● Listening… (click to stop)' : `🎤 Ask ${instructorName}`}
      </button>
      {transcript && (
        <div className="muted small" style={{ marginTop: 6 }}>“{transcript}”</div>
      )}
    </div>
  );
}
