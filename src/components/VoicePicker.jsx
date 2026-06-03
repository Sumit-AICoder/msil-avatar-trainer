// Lets the user override which system TTS voice Priya uses, in case the
// auto-picker landed on the wrong one (e.g. only male en-IN voices installed).
// We surface female / Indian-English voices first.

import { useEffect, useState } from 'react';

export default function VoicePicker({ clientRef, onVoiceChange }) {
  const [voices, setVoices] = useState([]);
  const [current, setCurrent] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const refresh = () => {
      const list = clientRef.current?.listVoices?.() || [];
      // Sort: female en-IN > female en-* > en-IN > en-* > rest
      list.sort((a, b) => {
        const score = (v) => {
          const enIN = /en[-_]IN/i.test(v.lang) ? 2 : /^en/i.test(v.lang) ? 1 : 0;
          const fem = v.isFemale ? 2 : v.isMale ? 0 : 1;
          return -(enIN * 10 + fem);
        };
        return score(a) - score(b);
      });
      setVoices(list);
      const name = clientRef.current?.currentVoiceName?.() || '';
      setCurrent((prev) => {
        if (prev !== name) onVoiceChange && onVoiceChange(name);
        return name;
      });
    };
    refresh();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = refresh;
    }
    const t = setInterval(refresh, 2000);
    return () => clearInterval(t);
  }, [clientRef, onVoiceChange]);

  function pick(name) {
    clientRef.current?.setVoice?.(name);
    setCurrent(name);
    onVoiceChange && onVoiceChange(name);
    setOpen(false);
  }

  if (voices.length === 0) return null;

  return (
    <div className="voice-picker">
      <button className="voice-pill" onClick={() => setOpen((o) => !o)} title="Change voice">
        🔊 {current || 'auto'}
      </button>
      {open && (
        <div className="voice-menu">
          <div className="voice-menu-title">Choose instructor voice</div>
          {voices.slice(0, 18).map((v) => (
            <button
              key={v.name}
              className={`voice-option ${v.name === current ? 'on' : ''}`}
              onClick={() => pick(v.name)}
            >
              <span className="voice-name">
                {v.name}
                {v.isFemale && <span className="tag-f">♀</span>}
                {v.isMale && <span className="tag-m">♂</span>}
              </span>
              <span className="voice-lang">{v.lang}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
