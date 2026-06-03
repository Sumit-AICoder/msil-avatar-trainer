import { useEffect, useRef, useState } from 'react';
import { createAvatarClient } from '../services/avatarClient.js';

export function useAvatarSpeech({ avatarConfig }) {
  const clientRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [stream, setStream] = useState(null);
  const [presenterImage, setPresenterImage] = useState(null);
  const [caption, setCaption] = useState('');
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const client = createAvatarClient();
    clientRef.current = client;
    const offCaption = client.onCaption ? client.onCaption((t) => setCaption(t)) : null;
    (async () => {
      try {
        const { stream: s, presenterImage: img } = await client.connect(
          avatarConfig?.presenter,
          avatarConfig?.voice,
        );
        if (cancelled) return;
        setStream(s || null);
        setPresenterImage(img || null);
        setReady(true);
      } catch (e) {
        console.error('Avatar connect failed', e);
        setReady(true); // allow UI to proceed even if connect fails
      }
    })();
    return () => {
      cancelled = true;
      offCaption && offCaption();
      client.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function speak(text) {
    if (!clientRef.current) return;
    setCaption(text);
    setSpeaking(true);
    try { await clientRef.current.speak(text, avatarConfig?.voice); }
    finally { setSpeaking(false); }
  }

  function interrupt() { clientRef.current?.interrupt(); setSpeaking(false); }

  return { ready, stream, presenterImage, caption, speaking, speak, interrupt, clientRef };
}
