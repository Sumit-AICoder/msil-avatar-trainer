// Runs MediaPipe FaceLandmarker against a <video> element on every animation
// frame, feeds the result into an attentivenessEngine, and exposes the live
// state for the HUD. The browser-guard listeners are attached here too.

import { useEffect, useRef, useState } from 'react';
import { initFaceLandmarker, detectForVideo } from '../services/proctoring/faceLandmarker.js';
import { headPoseFromResult } from '../services/proctoring/headPose.js';
import { gazeFromLandmarks } from '../services/proctoring/gazeEstimator.js';
import { attachBrowserGuards } from '../services/proctoring/browserGuards.js';
import { createAttentivenessEngine } from '../services/proctoring/attentivenessEngine.js';
import {
  detectMobilePhoneForVideo,
  initMobilePhoneDetector,
} from '../services/proctoring/mobilePhoneDetector.js';

const PHONE_CHECK_INTERVAL_MS = 1000;

export function useProctoring({ videoRef, thresholds, onViolation, enabled = true }) {
  const engineRef = useRef(null);
  const rafRef = useRef(0);
  const [state, setState] = useState({
    ready: false,
    faceCount: 0,
    yaw: 0,
    pitch: 0,
    gazeYaw: 0,
    score: 100,
    attentive: true,
    phoneDetectorReady: false,
    phoneDetectorError: false,
    phoneVisible: false,
    phoneConfidence: 0,
  });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let phoneDetectorReady = false;
    let lastPhoneCheckAt = 0;
    let lastPhone = { present: false, count: 0, confidence: 0, detections: [] };
    engineRef.current = createAttentivenessEngine({
      thresholds,
      onViolation,
      onScore: (s) => setState((p) => ({ ...p, score: s })),
    });
    const detach = attachBrowserGuards((ev) => onViolation && onViolation(ev));

    initMobilePhoneDetector()
      .then(() => {
        if (cancelled) return;
        phoneDetectorReady = true;
        setState((p) => ({ ...p, phoneDetectorReady: true }));
      })
      .catch((e) => {
        console.warn('Mobile phone detector init failed', e);
        if (!cancelled) setState((p) => ({ ...p, phoneDetectorError: true }));
      });

    (async () => {
      try {
        await initFaceLandmarker();
        if (cancelled) return;
        setState((p) => ({ ...p, ready: true }));
        const loop = () => {
          if (cancelled) return;
          const video = videoRef.current;
          if (video && video.readyState >= 2) {
            const tNow = performance.now();
            const result = detectForVideo(video, tNow);
            const lms = result?.faceLandmarks?.[0];
            const headPose = headPoseFromResult(result);
            const gaze = gazeFromLandmarks(lms);
            if (phoneDetectorReady && tNow - lastPhoneCheckAt > PHONE_CHECK_INTERVAL_MS) {
              lastPhoneCheckAt = tNow;
              try {
                lastPhone = detectMobilePhoneForVideo(video, tNow);
              } catch (e) {
                console.warn('Mobile phone detection failed', e);
                lastPhone = { present: false, count: 0, confidence: 0, detections: [] };
              }
            }
            const status = engineRef.current.update({
              faceCount: result?.faceLandmarks?.length || 0,
              headPose,
              gaze,
              mobilePhone: lastPhone,
              tNow,
            });
            setState((p) => ({
              ...p,
              faceCount: status.faceCount,
              yaw: headPose?.yaw || 0,
              pitch: headPose?.pitch || 0,
              gazeYaw: gaze?.gazeYaw || 0,
              attentive: status.attentive,
              phoneVisible: status.phoneVisible,
              phoneConfidence: status.phoneConfidence,
            }));
          }
          rafRef.current = requestAnimationFrame(loop);
        };
        rafRef.current = requestAnimationFrame(loop);
      } catch (e) {
        console.error('Proctoring init failed', e);
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      detach();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  function summary() {
    return engineRef.current?.summary() || { attentivenessPct: 100, samples: 0 };
  }

  return { state, summary };
}
