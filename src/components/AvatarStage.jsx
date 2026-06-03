import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import LiveAvatar from './LiveAvatar.jsx';
import VoicePicker from './VoicePicker.jsx';
import AvatarSettings, { getSavedRenderer } from './AvatarSettings.jsx';

// 3D renderer lazy-loaded so users who never enable it don't pay the
// three.js + talkinghead bundle cost. User can switch via the ✎ Change modal.
const TalkingHead3D = lazy(() => import('./TalkingHead3D.jsx'));
const RENDERER = getSavedRenderer();

export default function AvatarStage({
  stream,
  presenterImage,
  speaking,
  mouthLevel = 0,
  clientRef,
  onNameChange,
}) {
  const videoRef = useRef(null);
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const [threeDFailed, setThreeDFailed] = useState(false);
  const [instructorName, setInstructorName] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const use3D = RENDERER === '3d' && !threeDFailed && clientRef;
  const display = instructorName || 'Priya';

  return (
    <div className="avatar-stage">
      {stream ? (
        <video ref={videoRef} autoPlay playsInline />
      ) : use3D ? (
        <Suspense fallback={<div className="th3d-loader">Loading 3D instructor…</div>}>
          <TalkingHead3D
            clientRef={clientRef}
            onError={() => setThreeDFailed(true)}
          />
        </Suspense>
      ) : (
        <LiveAvatar speaking={speaking} mouthLevel={mouthLevel} />
      )}
      <div className="presenter-badge">
        <span className="live-dot" />
        AI Instructor · {display}
      </div>
      <button
        type="button"
        className="instructor-edit"
        onClick={() => setSettingsOpen(true)}
        title="Change instructor avatar"
      >
        ✎ Change
      </button>
      {clientRef && (
        <VoicePicker clientRef={clientRef} onVoiceChange={(n) => { setInstructorName(n); onNameChange && onNameChange(n); }} />
      )}
      <AvatarSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
