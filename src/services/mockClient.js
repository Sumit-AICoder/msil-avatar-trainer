// Mock avatar client used when no provider key is configured.
// Speaks using the browser's SpeechSynthesis API and renders a static
// presenter image; the UI treats this identically to a real streaming avatar.

import { humanizeForTts } from './speechHumanizer.js';

// Best-effort selection of a *female* Indian-English voice for Priya.
// Browsers don't expose a reliable gender field, so we use a keyword
// allow-list of known female voice names. Male names (Rishi, Prabhat,
// Aarav, Niraj, Ravi) are explicitly de-ranked so we never pick them.
const FEMALE_VOICE_NAMES = [
  'priya', 'veena', 'neerja', 'raveena', 'aditi', 'kavya', 'isha',
  'monika', 'lekha', 'sangeeta', 'samantha', 'tessa', 'karen', 'fiona',
];
const MALE_VOICE_NAMES = [
  'rishi', 'prabhat', 'aarav', 'niraj', 'ravi', 'hemant', 'daniel',
  'alex', 'fred', 'tom', 'aaron', 'arthur', 'oliver', 'rocko',
];

function isFemaleName(name) {
  const n = (name || '').toLowerCase();
  return FEMALE_VOICE_NAMES.some((k) => n.includes(k));
}
function isMaleName(name) {
  const n = (name || '').toLowerCase();
  return MALE_VOICE_NAMES.some((k) => n.includes(k));
}

function pickIndianVoice(preferredName) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return null;

  // 1. Exact-name match (e.g. Microsoft "en-IN-NeerjaNeural" if installed)
  if (preferredName) {
    const exact = voices.find((v) => v.name === preferredName);
    if (exact) return exact;
  }
  // 2. Female + en-IN (best case — "Veena" on macOS, "Neerja" on Windows)
  const femaleEnIN = voices.find(
    (v) => /en[-_]IN/i.test(v.lang) && isFemaleName(v.name),
  );
  if (femaleEnIN) return femaleEnIN;
  // 3. Any female Indian-named voice regardless of locale (e.g. "Raveena")
  const femaleIndianNamed = voices.find(
    (v) => isFemaleName(v.name) && /india|hindi|priya|veena|neerja|raveena|aditi|kavya/i.test(v.name),
  );
  if (femaleIndianNamed) return femaleIndianNamed;
  // 4. Any en-IN voice that is not on the male list
  const enINNotMale = voices.find(
    (v) => /en[-_]IN/i.test(v.lang) && !isMaleName(v.name),
  );
  if (enINNotMale) return enINNotMale;
  // 5. Any female English voice
  const femaleEn = voices.find((v) => /^en/i.test(v.lang) && isFemaleName(v.name));
  if (femaleEn) return femaleEn;
  // 6. Anything en-* that's not male
  const enNotMale = voices.find((v) => /^en/i.test(v.lang) && !isMaleName(v.name));
  if (enNotMale) return enNotMale;
  // 7. Last resort
  return voices.find((v) => /^en/i.test(v.lang)) || null;
}

export function createMockClient(label = 'mock') {
  const captionCbs = new Set();
  const speechCbs = new Set();
  let voiceName = null;
  let voiceOverride = null; // user-selected from the UI picker
  const emit = (ev) => speechCbs.forEach((cb) => cb(ev));

  function activeVoice() {
    if (voiceOverride && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const voices = window.speechSynthesis.getVoices() || [];
      const v = voices.find((vv) => vv.name === voiceOverride);
      if (v) return v;
    }
    return pickIndianVoice(voiceName);
  }

  // Warm up voice list (some browsers populate it asynchronously)
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
  }

  return {
    providerLabel: label,
    async connect(presenterId, voice) {
      voiceName = voice;
      // Default to the new SVG instructor portrait; presenters that map to a
      // PNG can still be specified explicitly via the module config.
      const img = presenterId && presenterId !== 'amy-Aq6OmGZnMt'
        ? `/avatars/${presenterId}.png`
        : '/avatars/instructor.svg';
      return { stream: null, presenterImage: img };
    },
    speak(rawText) {
      const text = humanizeForTts(rawText);
      return new Promise((resolve) => {
        // The caption pane still shows the human-readable text, not the
        // TTS-mangled spelling like "M.S.I.L."
        captionCbs.forEach((cb) => cb(rawText));
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
          const ms = Math.min(15000, Math.max(1500, text.length * 55));
          setTimeout(resolve, ms);
          return;
        }
        window.speechSynthesis.cancel();

        // Speak sentence-by-sentence — system TTS engines pause more
        // naturally at chunk boundaries than within a giant utterance.
        const chunks = text
          .split(/(?<=[.!?])\s+/)
          .map((s) => s.trim())
          .filter(Boolean);

        emit({ type: 'start', text: rawText });
        let i = 0;
        // Running offset of the current chunk within the full humanized text,
        // so consumers can compute a global character index across chunks.
        let chunkOffset = 0;
        const speakNext = () => {
          if (i >= chunks.length) {
            emit({ type: 'end' });
            return resolve();
          }
          const chunk = chunks[i++];
          const myOffset = chunkOffset;
          const u = new SpeechSynthesisUtterance(chunk);
          u.rate = 0.92;
          u.pitch = 1.0;
          u.volume = 1.0;
          u.lang = 'en-IN';
          const v = activeVoice();
          if (v) { u.voice = v; u.lang = v.lang || 'en-IN'; }
          u.onstart = () => emit({ type: 'chunk-start', chunk, chunkOffset: myOffset });
          u.onboundary = (e) => {
            if (e.name === 'word') {
              const word = chunk.slice(e.charIndex).split(/\s+/)[0] || '';
              emit({
                type: 'word',
                word,
                charIndex: e.charIndex,
                chunk,
                chunkOffset: myOffset,
                globalCharIndex: myOffset + e.charIndex,
              });
            }
          };
          u.onend = () => {
            chunkOffset += chunk.length + 1; // +1 for the space we split on
            emit({ type: 'chunk-end' });
            setTimeout(speakNext, 180);
          };
          u.onerror = () => {
            chunkOffset += chunk.length + 1;
            emit({ type: 'chunk-end' });
            setTimeout(speakNext, 80);
          };
          window.speechSynthesis.speak(u);
        };
        speakNext();
      });
    },
    interrupt() {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    },
    disconnect() { this.interrupt(); },
    onCaption(cb) { captionCbs.add(cb); return () => captionCbs.delete(cb); },
    onSpeechEvent(cb) { speechCbs.add(cb); return () => speechCbs.delete(cb); },
    listVoices() {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
      return (window.speechSynthesis.getVoices() || []).map((v) => ({
        name: v.name, lang: v.lang, isFemale: isFemaleName(v.name), isMale: isMaleName(v.name),
      }));
    },
    currentVoiceName() { return activeVoice()?.name || null; },
    setVoice(name) { voiceOverride = name || null; },
  };
}
