// Three.js + Ready Player Me avatar with real viseme lip-sync. We register
// as the avatarClient's playbackHandler so any audio synthesized by
// ElevenLabs (or any other provider) is animated on this 3D head.
//
// Requirements:
//   - VITE_RPM_AVATAR_URL must point to a Ready Player Me .glb with
//     morphTargets=ARKit,Oculus+Visemes appended (TalkingHead needs both).
//   - WebGL2 + ES modules in the browser. Fails gracefully back to 2D if the
//     library can't load.

import { useEffect, useRef, useState } from 'react';
import { TalkingHead } from '@met4citizen/talkinghead';
import { getSavedAvatarUrl, loadGlbBlobUrl } from './AvatarSettings.jsx';

async function resolveAvatarUrl() {
  // Precedence: locally uploaded .glb (IndexedDB) > pasted URL > env default.
  const local = await loadGlbBlobUrl();
  if (local) return local;
  const url = getSavedAvatarUrl() || import.meta.env.VITE_RPM_AVATAR_URL;
  return url || null;
}

export default function TalkingHead3D({ clientRef, onWord, onError }) {
  const containerRef = useRef(null);
  const headRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let head;
    let unregister;

    (async () => {
      try {
        if (!containerRef.current) return;
        head = new TalkingHead(containerRef.current, {
          lipsyncModules: ['en'],
          cameraView: 'upper',
          cameraDistance: 0,
          // We're feeding our own TTS, so don't try to call Google.
          ttsEndpoint: null,
        });
        headRef.current = head;

        const avatarUrl = await resolveAvatarUrl();
        if (!avatarUrl) {
          throw new Error('No 3D avatar configured. Open ✎ Change to upload or set a URL.');
        }
        await head.showAvatar(
          {
            url: avatarUrl,
            body: 'F',
            avatarMood: 'happy',
            lipsyncLang: 'en',
          },
          (ev) => {
            // optional progress event
          },
        );
        if (cancelled) return;
        setLoading(false);

        // Hand off ElevenLabs audio playback to TalkingHead.speakAudio so
        // visemes animate in sync with the actual waveform.
        const client = clientRef?.current;
        if (client?.setPlaybackHandler) {
          client.setPlaybackHandler(async (synth, emit) => {
            // Decode MP3 → AudioBuffer for TalkingHead
            const ac = head.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
            const buf = await synth.blob.arrayBuffer();
            const audioBuffer = await ac.decodeAudioData(buf.slice(0));

            await new Promise((resolve) => {
              head.speakAudio(
                {
                  audio: audioBuffer,
                  words: synth.words.map((w) => w.word),
                  wtimes: synth.wtimes,
                  wdurations: synth.wdurations,
                },
                {},
                (subtitle) => {
                  // TalkingHead fires this per word as it speaks — pipe to
                  // karaoke caption via the same event channel.
                  const idx = synth.words.findIndex((w) => w.word === subtitle);
                  const charIndex = idx >= 0 ? synth.words[idx].charIndex : 0;
                  emit({
                    type: 'word',
                    word: subtitle,
                    charIndex,
                    chunk: synth.text,
                    globalCharIndex: charIndex,
                  });
                  onWord && onWord(subtitle);
                },
              );
              // Approximate end time: last word start + duration + 200ms tail
              const last = synth.words[synth.words.length - 1];
              const ms = (last ? last.start * 1000 + 800 : 1500) + 200;
              setTimeout(resolve, ms);
            });
          });
          unregister = () => client.setPlaybackHandler(null);
        }
      } catch (e) {
        console.error('TalkingHead 3D init failed', e);
        setError(e.message || String(e));
        setLoading(false);
        onError && onError(e);
      }
    })();

    return () => {
      cancelled = true;
      unregister && unregister();
      try { head?.stop?.(); } catch {}
      try { head?.dispose?.(); } catch {}
      headRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) {
    return (
      <div className="th3d-error">
        <div className="muted small">3D avatar failed to load — using 2D fallback.</div>
        <div className="muted small">{error}</div>
      </div>
    );
  }

  return (
    <div className="th3d-wrap" ref={containerRef}>
      {loading && <div className="th3d-loader">Loading 3D instructor…</div>}
    </div>
  );
}
