import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getModule } from '../services/moduleLoader.js';
import { initFaceLandmarker, detectForVideo } from '../services/proctoring/faceLandmarker.js';
import { isMobileDevice } from '../services/deviceDetect.js';

export default function PreCheck() {
  const { moduleId } = useParams();
  const navigate = useNavigate();
  const mod = getModule(moduleId);
  const videoRef = useRef(null);
  const [camOk, setCamOk] = useState(false);
  const [faceOk, setFaceOk] = useState(false);
  const [error, setError] = useState(null);
  const [ready, setReady] = useState(false);
  const isMobile = isMobileDevice();

  useEffect(() => {
    let stream;
    let cancelled = false;
    let raf;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' },
          audio: false,
        });
        if (cancelled) return;
        videoRef.current.srcObject = stream;
        setCamOk(true);
        await initFaceLandmarker();
        setReady(true);
        const tick = () => {
          if (cancelled) return;
          const v = videoRef.current;
          if (v && v.readyState >= 2) {
            const r = detectForVideo(v, performance.now());
            setFaceOk((r?.faceLandmarks?.length || 0) === 1);
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch (e) {
        setError(e.message || String(e));
      }
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (!mod) return <div className="card">Module not found.</div>;

  return (
    <div>
      <div className="row" style={{ marginBottom: 16 }}>
        <button className="btn ghost" onClick={() => navigate('/')}>← Back</button>
        <div className="spacer" />
      </div>
      <h1 style={{ marginTop: 0 }}>Pre-session check</h1>
      <div className="muted" style={{ marginBottom: 16 }}>
        We use your webcam and screen activity to confirm attentiveness during training.
        Nothing is sent to a server — all checks run in your browser.
      </div>

      {isMobile && (
        <div className="card" style={{
          border: '1px solid var(--bad)',
          background: 'rgba(239,68,68,0.08)',
          marginBottom: 20,
          display: 'flex',
          gap: 14,
          alignItems: 'flex-start',
        }}>
          <span style={{ fontSize: 28, lineHeight: 1 }}>⚠️</span>
          <div>
            <strong style={{ color: 'var(--bad)', display: 'block', marginBottom: 4 }}>
              Mobile device detected — training not supported
            </strong>
            <p className="muted small" style={{ margin: 0 }}>
              This proctored training requires a <strong>desktop or laptop computer</strong> with a
              built-in or external webcam. Mobile and tablet devices cannot reliably run the
              face-detection proctoring engine.
              <br /><br />
              Please open this link on your PC or laptop and try again.
            </p>
          </div>
        </div>
      )}

      <div className="precheck-grid">
        <div className="card">
          <div className="video-frame">
            <video ref={videoRef} autoPlay muted playsInline />
          </div>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>{mod.title}</h3>
          <p className="muted">{mod.summary}</p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
            <span className={`status-pill ${isMobile ? 'bad' : camOk ? 'good' : 'bad'}`}>
              <span className="dot" />
              {isMobile ? 'Mobile device — not supported' : `Camera ${camOk ? 'granted' : 'pending'}`}
            </span>
            <span className={`status-pill ${ready ? 'good' : 'warn'}`}>
              <span className="dot" /> Face detector {ready ? 'ready' : 'loading'}
            </span>
            <span className={`status-pill ${faceOk ? 'good' : 'warn'}`}>
              <span className="dot" /> {faceOk ? '1 face detected' : 'position your face in frame'}
            </span>
          </div>

          {error && <div className="status-pill bad mt-12"><span className="dot" />{error}</div>}

          <button
            className="btn primary mt-20"
            style={{ width: '100%' }}
            disabled={isMobile || !camOk || !ready || !faceOk}
            onClick={() => navigate(`/session/${moduleId}`)}
          >
            {isMobile ? 'Requires a desktop / laptop' : 'Start training'}
          </button>
        </div>
      </div>
    </div>
  );
}
