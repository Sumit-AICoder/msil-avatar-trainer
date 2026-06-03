// ElevenLabs TTS client. Uses /v1/text-to-speech/{voice}/with-timestamps so
// we get the audio AND per-character timing, which the lip-sync hook turns
// into real word-aligned mouth movement + karaoke captions.
//
// SECURITY NOTE: VITE_* env vars are inlined into the production bundle at
// build time. For real deployments you must proxy this call through a small
// backend so the API key never reaches the browser.

import { humanizeForTts } from './speechHumanizer.js';
import { createMockClient } from './mockClient.js';

const API = 'https://api.elevenlabs.io';

// Voices that work on the ElevenLabs FREE tier API (verified). Library voices
// (Indian accents, "Monika Sogam", etc.) require a paid plan and return
// HTTP 402 "paid_plan_required" when called from a free key.
const FREE_TIER_VOICES = [
  { voice_id: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah',     gender: 'female' },
  { voice_id: 'FGY2WhTYpPnrIDTdsKH5', name: 'Laura',     gender: 'female' },
  { voice_id: 'Xb7hH8MSUJpSbSDYk0k2', name: 'Alice',     gender: 'female' },
  { voice_id: 'cgSgspJ2msm6clMCkdW9', name: 'Jessica',   gender: 'female' },
  { voice_id: 'pFZP5JQG7iQjIQuC4Bku', name: 'Lily',      gender: 'female' },
  { voice_id: 'XrExE9yKIg1WjnnlVkGX', name: 'Matilda',   gender: 'female' },
  { voice_id: 'pqHfZKP75CvOlQylNhV4', name: 'Bill',      gender: 'male' },
  { voice_id: 'TX3LPaxmHKxFdv7VOQHJ', name: 'Liam',      gender: 'male' },
];
const FALLBACK_VOICE_ID = 'EXAVITQu4vr4xnSDxMaL'; // Sarah

function key() { return import.meta.env.VITE_ELEVENLABS_API_KEY; }
function model() { return import.meta.env.VITE_ELEVENLABS_MODEL || 'eleven_multilingual_v2'; }

function pickVoiceId() {
  const override = import.meta.env.VITE_ELEVENLABS_VOICE_ID;
  if (override) return override;
  // Free tier default — Sarah (warm, clear female voice).
  return FALLBACK_VOICE_ID;
}

function base64ToBlob(b64, mime) {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: mime });
}

// Walk the alignment arrays to produce { word, charIndex, start } records.
function wordsFromAlignment(text, alignment) {
  if (!alignment?.characters) return [];
  const chars = alignment.characters;
  const starts = alignment.character_start_times_seconds || [];
  const out = [];
  let i = 0;
  while (i < chars.length) {
    while (i < chars.length && /\s/.test(chars[i])) i += 1;
    if (i >= chars.length) break;
    const wStart = starts[i] ?? 0;
    const charIndex = i;
    let j = i;
    let word = '';
    while (j < chars.length && !/\s/.test(chars[j])) {
      word += chars[j];
      j += 1;
    }
    out.push({ word, charIndex, start: wStart });
    i = j;
  }
  return out;
}

export function createElevenLabsClient() {
  const captionCbs = new Set();
  const speechCbs = new Set();
  const emit = (ev) => speechCbs.forEach((cb) => cb(ev));

  let voiceId = null;
  let currentAudio = null;
  let playbackHandler = null; // optional: external renderer (e.g. TalkingHead 3D)
  let voiceList = FREE_TIER_VOICES.map((v) => ({
    name: v.name,
    voice_id: v.voice_id,
    labels: { gender: v.gender },
  }));
  // Fallback browser-TTS client used if ElevenLabs returns an error
  // (e.g. monthly free quota exhausted) — the lesson never goes silent.
  const fallback = createMockClient('elevenlabs-fallback');

  async function connect(presenter, voiceHint) {
    if (!key()) throw new Error('VITE_ELEVENLABS_API_KEY is missing');
    voiceId = pickVoiceId();
    await fallback.connect(presenter, voiceHint);
    return { stream: null, presenterImage: '/avatars/instructor.svg' };
  }

  // Bridge fallback's speech events into our own subscribers so the lip-sync
  // hook keeps working when we fall back to browser TTS.
  fallback.onSpeechEvent((ev) => emit(ev));

  async function speakWithFallback(rawText, reason) {
    console.warn('ElevenLabs unavailable, using browser TTS.', reason);
    await fallback.speak(rawText);
  }

  // Pure synthesis: call ElevenLabs and return MP3 bytes + word timings.
  // No playback. Used by both the built-in <audio> player and the
  // TalkingHead 3D renderer.
  async function synthesize(rawText) {
    const text = humanizeForTts(rawText);
    let res;
    try {
      res = await fetch(`${API}/v1/text-to-speech/${voiceId || pickVoiceId()}/with-timestamps`, {
        method: 'POST',
        headers: {
          'xi-api-key': key(),
          'Content-Type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          text,
          model_id: model(),
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.8,
            style: 0.35,
            use_speaker_boost: true,
          },
        }),
      });
    } catch (e) {
      throw new Error(`network: ${e.message}`);
    }
    if (!res.ok) {
      const msg = await res.text().catch(() => '');
      throw new Error(`${res.status} ${msg.slice(0, 200)}`);
    }
    const data = await res.json();
    const blob = base64ToBlob(data.audio_base64, 'audio/mpeg');
    const words = wordsFromAlignment(text, data.alignment);
    return {
      text,
      blob,
      audio_base64: data.audio_base64,
      alignment: data.alignment,
      words,                       // [{ word, charIndex, start }]
      wtimes: words.map((w) => w.start * 1000),
      wdurations: words.map((w, i) =>
        ((i + 1 < words.length ? words[i + 1].start : (words[i].start + 0.3)) - w.start) * 1000,
      ),
    };
  }

  async function speak(rawText) {
    if (!voiceId) voiceId = pickVoiceId();
    captionCbs.forEach((cb) => cb(rawText));
    emit({ type: 'start', text: rawText });

    let synth;
    try { synth = await synthesize(rawText); }
    catch (e) { return speakWithFallback(rawText, e.message); }

    // If an external renderer (TalkingHead 3D) is registered, hand off the
    // audio data and let it own playback + viseme animation.
    if (playbackHandler) {
      try {
        await playbackHandler(synth, (ev) => emit(ev));
      } catch (e) {
        console.error('Playback handler failed, falling back to audio element', e);
        await playInline(synth);
      }
      emit({ type: 'end' });
      return;
    }

    await playInline(synth);
    emit({ type: 'end' });
  }

  async function playInline(synth) {
    const url = URL.createObjectURL(synth.blob);
    const audio = new Audio(url);
    currentAudio = audio;
    let nextWord = 0;
    audio.ontimeupdate = () => {
      while (nextWord < synth.words.length && audio.currentTime >= synth.words[nextWord].start) {
        const w = synth.words[nextWord++];
        emit({
          type: 'word',
          word: w.word,
          charIndex: w.charIndex,
          chunk: synth.text,
          globalCharIndex: w.charIndex,
        });
      }
    };
    await new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        URL.revokeObjectURL(url);
        if (currentAudio === audio) currentAudio = null;
        resolve();
      };
      audio.onended = finish;
      audio.onerror = finish;
      const p = audio.play();
      if (p && p.catch) p.catch(finish);
    });
  }

  function interrupt() {
    if (currentAudio) {
      try { currentAudio.pause(); } catch {}
      currentAudio = null;
    }
    emit({ type: 'end' });
  }

  function disconnect() { interrupt(); }

  return {
    providerLabel: 'elevenlabs',
    connect,
    speak,
    interrupt,
    disconnect,
    onCaption(cb) { captionCbs.add(cb); return () => captionCbs.delete(cb); },
    onSpeechEvent(cb) { speechCbs.add(cb); return () => speechCbs.delete(cb); },
    listVoices() {
      if (!voiceList) return [];
      return voiceList.map((v) => ({
        name: v.name,
        lang: v.labels?.accent || v.labels?.language || 'en',
        isFemale: /female/i.test(v.labels?.gender || ''),
        isMale:
          /\bmale\b/i.test(v.labels?.gender || '') &&
          !/female/i.test(v.labels?.gender || ''),
        _id: v.voice_id,
      }));
    },
    currentVoiceName() {
      return voiceList?.find((v) => v.voice_id === voiceId)?.name || voiceId;
    },
    setVoice(name) {
      const hit = voiceList?.find((v) => v.name === name);
      if (hit) voiceId = hit.voice_id;
    },
    // External-renderer hook: when set, speak() hands the synthesized audio
    // + word timings to this function (e.g. TalkingHead.speakAudio) instead
    // of playing it through an <audio> element.
    setPlaybackHandler(fn) { playbackHandler = fn || null; },
    synthesize,
  };
}
