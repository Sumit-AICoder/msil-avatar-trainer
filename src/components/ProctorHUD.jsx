import { forwardRef } from 'react';

const ProctorHUD = forwardRef(function ProctorHUD({ state, compact }, videoRef) {
  const faceClass =
    state.faceCount === 1 ? 'good' : state.faceCount === 0 ? 'bad' : 'warn';
  const attentionClass = state.attentive ? 'good' : 'warn';
  const phoneClass =
    !state.phoneDetectorReady || state.phoneDetectorError
      ? 'warn'
      : state.phoneVisible
      ? 'bad'
      : 'good';
  const attentionLabel = state.attentive
    ? 'attentive'
    : state.phoneVisible
    ? 'phone visible'
    : 'looking away';
  const phoneLabel = state.phoneDetectorError
    ? 'phone check unavailable'
    : !state.phoneDetectorReady
    ? 'phone check loading'
    : state.phoneVisible
    ? `phone ${Math.round((state.phoneConfidence || 0) * 100)}%`
    : 'no phone';
  return (
    <div className="card proctor-hud">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <strong style={{ fontSize: 14 }}>Proctoring</strong>
        <span className="muted small">score {state.score}</span>
      </div>
      <div className="video-frame mt-12">
        <video ref={videoRef} autoPlay muted playsInline />
      </div>
      <div className="pills">
        <span className={`status-pill ${faceClass}`}>
          <span className="dot" />
          {state.faceCount === 1
            ? '1 face'
            : state.faceCount === 0
            ? 'no face'
            : `${state.faceCount} faces`}
        </span>
        <span className={`status-pill ${attentionClass}`}>
          <span className="dot" />
          {attentionLabel}
        </span>
        <span className={`status-pill ${phoneClass}`}>
          <span className="dot" />
          {phoneLabel}
        </span>
        {!compact && (
          <>
            <span className="status-pill">yaw {Math.round(state.yaw)}°</span>
            <span className="status-pill">gaze {Math.round(state.gazeYaw)}°</span>
          </>
        )}
      </div>
    </div>
  );
});

export default ProctorHUD;
