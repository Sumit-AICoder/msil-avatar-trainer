// D-ID Streams API client — minimal WebRTC negotiation against
// https://api.d-id.com/talks/streams. Requires VITE_DID_API_KEY.
// Reference: https://docs.d-id.com/reference/streams-overview
//
// This is a working skeleton for the happy path. It returns the remote
// MediaStream from D-ID so the UI can drop it into a <video> element.

const API = 'https://api.d-id.com';

function authHeader() {
  const key = import.meta.env.VITE_DID_API_KEY;
  return { Authorization: `Basic ${key}`, 'Content-Type': 'application/json' };
}

export function createDidClient() {
  let pc = null;
  let streamId = null;
  let sessionId = null;
  let remoteStream = null;
  const captionCbs = new Set();

  async function connect(presenterId = 'amy-Aq6OmGZnMt') {
    const createRes = await fetch(`${API}/talks/streams`, {
      method: 'POST',
      headers: authHeader(),
      body: JSON.stringify({ source_url: undefined, presenter_id: presenterId }),
    });
    if (!createRes.ok) throw new Error(`D-ID create stream failed: ${createRes.status}`);
    const { id, offer, ice_servers, session_id } = await createRes.json();
    streamId = id;
    sessionId = session_id;

    pc = new RTCPeerConnection({ iceServers: ice_servers });
    remoteStream = new MediaStream();
    pc.ontrack = (e) => e.streams[0].getTracks().forEach((t) => remoteStream.addTrack(t));
    pc.onicecandidate = async (e) => {
      if (!e.candidate) return;
      await fetch(`${API}/talks/streams/${streamId}/ice`, {
        method: 'POST',
        headers: authHeader(),
        body: JSON.stringify({ candidate: e.candidate, session_id: sessionId }),
      });
    };

    await pc.setRemoteDescription(offer);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await fetch(`${API}/talks/streams/${streamId}/sdp`, {
      method: 'POST',
      headers: authHeader(),
      body: JSON.stringify({ answer, session_id: sessionId }),
    });
    return { stream: remoteStream };
  }

  async function speak(text, voice) {
    captionCbs.forEach((cb) => cb(text));
    const body = {
      script: {
        type: 'text',
        provider: { type: 'microsoft', voice_id: voice || 'en-IN-NeerjaNeural' },
        input: text,
      },
      session_id: sessionId,
    };
    const res = await fetch(`${API}/talks/streams/${streamId}`, {
      method: 'POST', headers: authHeader(), body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`D-ID speak failed: ${res.status}`);
    // Best-effort: estimate speech duration; production wiring would listen
    // for the 'stream/done' webhook or RTCDataChannel events.
    const ms = Math.min(20000, Math.max(1500, text.length * 60));
    await new Promise((r) => setTimeout(r, ms));
  }

  function interrupt() {
    if (!streamId) return;
    fetch(`${API}/talks/streams/${streamId}/interrupt`, {
      method: 'POST', headers: authHeader(), body: JSON.stringify({ session_id: sessionId }),
    }).catch(() => {});
  }

  function disconnect() {
    if (streamId) {
      fetch(`${API}/talks/streams/${streamId}`, {
        method: 'DELETE', headers: authHeader(),
        body: JSON.stringify({ session_id: sessionId }),
      }).catch(() => {});
    }
    pc?.close();
    pc = null;
    streamId = null;
    sessionId = null;
  }

  return {
    providerLabel: 'd-id',
    connect, speak, interrupt, disconnect,
    onCaption(cb) { captionCbs.add(cb); return () => captionCbs.delete(cb); },
  };
}
