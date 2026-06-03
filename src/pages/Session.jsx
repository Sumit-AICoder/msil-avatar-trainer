import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getModule } from '../services/moduleLoader.js';
import { createSessionLogger } from '../services/sessionLogger.js';
import { useAvatarSpeech } from '../hooks/useAvatarSpeech.js';
import { useProctoring } from '../hooks/useProctoring.js';
import { useSessionTimer } from '../hooks/useSessionTimer.js';
import { useLipSync } from '../hooks/useLipSync.js';
import AvatarStage from '../components/AvatarStage.jsx';
import SlidePane from '../components/SlidePane.jsx';
import ProctorHUD from '../components/ProctorHUD.jsx';
import WarningOverlay from '../components/WarningOverlay.jsx';
import QuestionModal from '../components/QuestionModal.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import AskPriya from '../components/AskPriya.jsx';
import KaraokeCaption from '../components/KaraokeCaption.jsx';
import { answerQuestion } from '../services/qa.js';
import { isMobileDevice } from '../services/deviceDetect.js';

export default function Session() {
  const { moduleId } = useParams();
  const navigate = useNavigate();
  const mod = useMemo(() => getModule(moduleId), [moduleId]);

  const sessionId = useMemo(
    () => `${moduleId}-${Date.now().toString(36)}`,
    [moduleId],
  );
  const loggerRef = useRef(null);
  if (!loggerRef.current) loggerRef.current = createSessionLogger({ moduleId, sessionId });

  const [sectionIdx, setSectionIdx] = useState(0);
  // Wall-clock seconds when the actual section *script* (not the intro
  // prefix) began being spoken. Stays null until the avatar's word events
  // confirm we've passed the intro. Checkpoints fire from this baseline so
  // they line up with what Priya is actually saying — not with the moment
  // we called `speak()` (which has API latency + a 2–3s intro).
  const [scriptStartElapsed, setScriptStartElapsed] = useState(null);
  // Char offset within the spoken text where the section script begins
  // (i.e. length of the intro prefix). Reset on each section transition.
  const introLenRef = useRef(0);
  const [activeCheckpoint, setActiveCheckpoint] = useState(null);
  const firedCheckpoints = useRef(new Set());
  const [warning, setWarning] = useState(null);
  const [done, setDone] = useState(false);
  const [instructorName, setInstructorName] = useState('Sarah');
  const webcamRef = useRef(null);
  const userStreamRef = useRef(null);

  const elapsedTotal = useSessionTimer(true);
  // Mirror elapsedTotal into a ref so the speech-event subscription (which
  // is set up once on mount) can read the live value without a stale closure.
  const elapsedRef = useRef(0);
  useEffect(() => { elapsedRef.current = elapsedTotal; }, [elapsedTotal]);

  const sectionElapsed = scriptStartElapsed != null
    ? Math.max(0, elapsedTotal - scriptStartElapsed)
    : 0;

  // Per-type toast cooldown — every violation is still logged, but we only
  // surface a toast once every TOAST_COOLDOWN_MS per violation type so the
  // user isn't spammed while they remain in the same offending state.
  const TOAST_COOLDOWN_MS = 12000;
  const lastToastAtRef = useRef({});
  const onViolation = useCallback((ev) => {
    loggerRef.current.log(ev);
    const now = performance.now();
    const last = lastToastAtRef.current[ev.type];
    if (last != null && now - last < TOAST_COOLDOWN_MS) return;
    lastToastAtRef.current[ev.type] = now;
    const id = Math.random();
    setWarning({ ...ev, _id: id });
    setTimeout(() => setWarning((w) => (w && w._id === id ? null : w)), 2800);
  }, []);

  useEffect(() => {
    let lastMobileDeviceViolationAt = null;
    const MOBILE_DEVICE_REFIRE_MS = 30000;

    const checkMobileDevice = () => {
      if (!isMobileDevice()) return;
      const now = performance.now();
      if (
        lastMobileDeviceViolationAt != null &&
        now - lastMobileDeviceViolationAt < MOBILE_DEVICE_REFIRE_MS
      ) {
        return;
      }
      lastMobileDeviceViolationAt = now;
      onViolation({
        type: 'MOBILE_DEVICE',
        tStart: now,
        tEnd: now,
        severity: 'high',
        screen: {
          width: window.screen.width,
          height: window.screen.height,
        },
      });
    };

    checkMobileDevice();
    window.addEventListener('resize', checkMobileDevice);
    window.addEventListener('orientationchange', checkMobileDevice);
    return () => {
      window.removeEventListener('resize', checkMobileDevice);
      window.removeEventListener('orientationchange', checkMobileDevice);
    };
  }, [onViolation]);

  // Attach webcam for proctoring HUD
  useEffect(() => {
    let stream;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' },
          audio: false,
        });
        userStreamRef.current = stream;
        if (webcamRef.current) webcamRef.current.srcObject = stream;
      } catch (e) {
        console.error('Webcam attach failed', e);
      }
    })();
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, []);

  const { state: proctorState, summary: proctorSummary } = useProctoring({
    videoRef: webcamRef,
    thresholds: mod?.proctoring?.thresholds,
    onViolation,
  });

  // Avatar
  const { ready: avatarReady, stream, presenterImage, caption, speaking, speak, interrupt, clientRef } =
    useAvatarSpeech({ avatarConfig: mod?.avatar });

  // Drive mouth animation + karaoke caption from speech events
  const lipSync = useLipSync(clientRef);

  function handleAsk(transcript) {
    if (!transcript) return;
    loggerRef.current.note('question-asked', { transcript });
    // Q&A speech is unrelated to the section script — set introLen to a huge
    // value so the section timer isn't advanced by these word events.
    introLenRef.current = Number.MAX_SAFE_INTEGER;
    const hit = answerQuestion(transcript, mod?.faq);
    if (hit) {
      loggerRef.current.note('question-answered', { q: hit.q });
      speak(hit.a);
    } else {
      speak(
        'That is a thoughtful question, but it is outside this module. I will note it for the trainer to cover in your next session.',
      );
    }
  }

  // Speak current section's script once on entry. The first section is
  // prefixed with a short tutor-style greeting so the avatar feels like an
  // instructor rather than a TTS dump.
  const spokenSectionRef = useRef(-1);
  const TUTOR_INTROS = [
    'Alright, let us begin.',
    'Good, moving on to the next section.',
    'Pay close attention here, this is important.',
    'Now, let us continue with the next part.',
    'Coming up next — please stay with me.',
  ];
  useEffect(() => {
    if (!mod || !avatarReady || done) return;
    if (spokenSectionRef.current === sectionIdx) return;
    spokenSectionRef.current = sectionIdx;
    const section = mod.sections[sectionIdx];
    if (!section) return;
    loggerRef.current.note('section-start', { section: section.id });
    const intro =
      sectionIdx === 0
        ? `Welcome to the ${mod.title} training. I will be your instructor today. `
        : TUTOR_INTROS[sectionIdx % TUTOR_INTROS.length] + ' ';
    // Record where the actual script begins inside the spoken text so the
    // checkpoint timer can wait until Priya passes that point.
    introLenRef.current = intro.length;
    setScriptStartElapsed(null);
    speak(intro + section.script);
  }, [avatarReady, sectionIdx, mod, done, speak]);

  // Listen for word boundary events from whichever avatar client is active.
  // The first word whose global char index lands inside the script (i.e.
  // past the intro prefix) is when checkpoints should start counting.
  useEffect(() => {
    const client = clientRef?.current;
    if (!client?.onSpeechEvent) return;
    const off = client.onSpeechEvent((ev) => {
      if (ev.type === 'word') {
        const global = ev.globalCharIndex ?? ev.charIndex ?? 0;
        if (global >= introLenRef.current) {
          setScriptStartElapsed((prev) => (prev == null ? elapsedRef.current : prev));
        }
      }
    });
    return off;
  }, [clientRef]);

  function repeatSection() {
    const section = mod.sections[sectionIdx];
    if (!section) return;
    loggerRef.current.note('section-repeat', { section: section.id });
    const prefix = 'Sure, let me repeat that. ';
    introLenRef.current = prefix.length;
    setScriptStartElapsed(null);
    // Re-arm checkpoints for this section so they fire against the new
    // script timeline instead of being skipped as "already fired".
    Array.from(firedCheckpoints.current).forEach((k) => {
      if (k.startsWith(`${sectionIdx}:`)) firedCheckpoints.current.delete(k);
    });
    speak(prefix + section.script);
  }

  // Checkpoint scheduler
  useEffect(() => {
    if (!mod || done || activeCheckpoint) return;
    const section = mod.sections[sectionIdx];
    if (!section?.checkpoints) return;
    for (const cp of section.checkpoints) {
      const key = `${sectionIdx}:${cp.atSec}`;
      if (firedCheckpoints.current.has(key)) continue;
      if (sectionElapsed >= cp.atSec) {
        firedCheckpoints.current.add(key);
        setActiveCheckpoint({ ...cp, _key: key, _shownAt: elapsedTotal });
        break;
      }
    }
  }, [sectionElapsed, sectionIdx, mod, activeCheckpoint, done, elapsedTotal]);

  function handleAnswer({ picked, correct }) {
    loggerRef.current.answer({
      section: mod.sections[sectionIdx].id,
      type: activeCheckpoint.type,
      q: activeCheckpoint.q,
      picked,
      correct,
      latencyMs: Math.round((elapsedTotal - activeCheckpoint._shownAt) * 1000),
    });
    setActiveCheckpoint(null);
  }

  function nextSection() {
    if (sectionIdx + 1 < mod.sections.length) {
      setSectionIdx(sectionIdx + 1);
      setScriptStartElapsed(null);
    } else {
      finish();
    }
  }

  function finish() {
    interrupt();
    const sum = proctorSummary();
    loggerRef.current.persist({
      attentivenessPct: sum.attentivenessPct,
      durationSec: Math.round(elapsedTotal),
    });
    setDone(true);
    navigate(`/report/${moduleId}`);
  }

  if (!mod) return <div className="card">Module not found.</div>;
  const section = mod.sections[sectionIdx];

  return (
    <div>
      <WarningOverlay warning={warning} />
      {activeCheckpoint && (
        <QuestionModal checkpoint={activeCheckpoint} onAnswer={handleAnswer} />
      )}

      <div className="row" style={{ marginBottom: 12 }}>
        <strong>{mod.title}</strong>
        <span className="muted small">
          · section {sectionIdx + 1}/{mod.sections.length} · {Math.round(elapsedTotal)}s
        </span>
        <div className="spacer" />
        <button className="btn ghost" onClick={finish}>End session</button>
      </div>
      <ProgressBar value={sectionIdx} max={mod.sections.length} />

      <div className="session-layout mt-12">
        <div className="stage-col">
          <AvatarStage
            stream={stream}
            presenterImage={presenterImage}
            speaking={speaking || lipSync.speaking}
            mouthLevel={lipSync.mouthLevel}
            clientRef={clientRef}
            onNameChange={setInstructorName}
          />
          <SlidePane
            slide={section.slide}
            sectionIndex={sectionIdx}
            totalSections={mod.sections.length}
          />
          <div className="row">
            <div className="muted small">
              {speaking ? `${instructorName} is speaking…` : 'Continue when ready, or ask a question.'}
            </div>
            <div className="spacer" />
            <AskPriya onAsk={handleAsk} disabled={speaking || !!activeCheckpoint} instructorName={instructorName} />
            <button
              className="btn ghost"
              disabled={!!activeCheckpoint || speaking}
              onClick={repeatSection}
              title="Have the tutor repeat this section"
            >
              ↻ Repeat
            </button>
            <button
              className="btn primary"
              disabled={!!activeCheckpoint || speaking}
              onClick={nextSection}
            >
              {sectionIdx + 1 < mod.sections.length ? 'Next section →' : 'Finish'}
            </button>
          </div>
        </div>
        <div className="side-col">
          <ProctorHUD ref={webcamRef} state={proctorState} />
          {caption && (
            <div className="caption-dock">
              <KaraokeCaption
                caption={caption}
                currentWord={lipSync.currentWord}
                speaking={speaking || lipSync.speaking}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
