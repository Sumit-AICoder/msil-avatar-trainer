// Fuses per-frame proctoring signals into a rolling state machine.
// Emits debounced violation events (NO_FACE / MULTI_FACE / LOOK_AWAY /
// MOBILE_PHONE) and a 0-100 attentiveness score sampled at ~1Hz.

const DEFAULT_THRESHOLDS = {
  lookAwaySeconds: 4,
  headYawDeg: 32,
  gazeYawDeg: 28,
  noFaceSeconds: 3,
  maxMultiFace: 1,
  mobilePhoneSeconds: 1.5,
  // Once a LOOK_AWAY violation has fired, suppress re-firing for this many
  // milliseconds even if the user briefly looks back and looks away again.
  // This keeps the on-screen toast and audit log from becoming spammy when
  // the trainee is mostly disengaged.
  lookAwayRefireCooldownMs: 8000,
  mobilePhoneRefireCooldownMs: 10000,
};

export function createAttentivenessEngine({ thresholds, onViolation, onScore } = {}) {
  const cfg = { ...DEFAULT_THRESHOLDS, ...(thresholds || {}) };
  const state = {
    lookAwayStart: null,
    noFaceStart: null,
    multiFaceStart: null,
    lastScoreAt: 0,
    attentiveSamples: 0,
    totalSamples: 0,
    currentScore: 100,
    activeLookAway: false,
    lastLookAwayFireAt: 0,
    mobilePhoneStart: null,
    lastMobilePhoneFireAt: 0,
  };

  const emit = (ev) => onViolation && onViolation(ev);

  function update({ faceCount, headPose, gaze, mobilePhone, tNow }) {
    state.totalSamples += 1;
    const yaw = headPose?.yaw ?? 0;
    const gazeYaw = gaze?.gazeYaw ?? 0;
    const phoneVisible = !!mobilePhone?.present;
    const phoneConfidence = mobilePhone?.confidence ?? 0;
    const isLookingAway =
      Math.abs(yaw) > cfg.headYawDeg || Math.abs(gazeYaw) > cfg.gazeYawDeg;
    const attentive = faceCount === 1 && !isLookingAway && !phoneVisible;
    if (attentive) state.attentiveSamples += 1;

    // NO_FACE
    if (faceCount === 0) {
      if (state.noFaceStart == null) state.noFaceStart = tNow;
      else if (tNow - state.noFaceStart > cfg.noFaceSeconds * 1000 && !state.noFaceFired) {
        state.noFaceFired = true;
        emit({ type: 'NO_FACE', tStart: state.noFaceStart, tEnd: tNow, severity: 'high' });
      }
    } else if (state.noFaceStart != null) {
      state.noFaceStart = null;
      state.noFaceFired = false;
    }

    // MULTI_FACE
    if (faceCount > cfg.maxMultiFace) {
      if (state.multiFaceStart == null) state.multiFaceStart = tNow;
      if (!state.multiFaceFired && tNow - state.multiFaceStart > 500) {
        state.multiFaceFired = true;
        emit({ type: 'MULTI_FACE', tStart: state.multiFaceStart, tEnd: tNow, severity: 'high' });
      }
    } else if (state.multiFaceStart != null) {
      state.multiFaceStart = null;
      state.multiFaceFired = false;
    }

    // LOOK_AWAY — fire at most once per look-away episode, and never more
    // often than lookAwayRefireCooldownMs even across consecutive episodes.
    if (faceCount === 1 && isLookingAway) {
      if (state.lookAwayStart == null) state.lookAwayStart = tNow;
      else if (
        !state.lookAwayFired &&
        tNow - state.lookAwayStart > cfg.lookAwaySeconds * 1000 &&
        tNow - state.lastLookAwayFireAt > cfg.lookAwayRefireCooldownMs
      ) {
        state.lookAwayFired = true;
        state.activeLookAway = true;
        state.lastLookAwayFireAt = tNow;
        emit({
          type: 'LOOK_AWAY',
          tStart: state.lookAwayStart,
          tEnd: tNow,
          yaw,
          gazeYaw,
          severity: 'medium',
        });
      }
    } else if (state.lookAwayStart != null) {
      state.lookAwayStart = null;
      state.lookAwayFired = false;
      state.activeLookAway = false;
    }

    // MOBILE_PHONE
    if (phoneVisible) {
      if (state.mobilePhoneStart == null) state.mobilePhoneStart = tNow;
      else if (
        !state.mobilePhoneFired &&
        tNow - state.mobilePhoneStart > cfg.mobilePhoneSeconds * 1000 &&
        tNow - state.lastMobilePhoneFireAt > cfg.mobilePhoneRefireCooldownMs
      ) {
        state.mobilePhoneFired = true;
        state.lastMobilePhoneFireAt = tNow;
        emit({
          type: 'MOBILE_PHONE',
          tStart: state.mobilePhoneStart,
          tEnd: tNow,
          confidence: phoneConfidence,
          count: mobilePhone?.count || 1,
          severity: 'high',
        });
      }
    } else if (state.mobilePhoneStart != null) {
      state.mobilePhoneStart = null;
      state.mobilePhoneFired = false;
    }

    // Sampled score (~1Hz)
    if (tNow - state.lastScoreAt > 1000) {
      const ratio = state.totalSamples > 0
        ? state.attentiveSamples / state.totalSamples
        : 1;
      state.currentScore = Math.round(ratio * 100);
      state.lastScoreAt = tNow;
      onScore && onScore(state.currentScore);
    }
    return {
      attentive,
      lookingAway: isLookingAway,
      faceCount,
      phoneVisible,
      phoneConfidence,
      score: state.currentScore,
    };
  }

  function summary() {
    return {
      attentivenessPct:
        state.totalSamples > 0
          ? Math.round((state.attentiveSamples / state.totalSamples) * 1000) / 10
          : 100,
      samples: state.totalSamples,
    };
  }

  return { update, summary, thresholds: cfg };
}
