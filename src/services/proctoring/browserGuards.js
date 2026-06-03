// Listens for browser-level focus changes and emits TAB_SWITCH violation events.

export function attachBrowserGuards(onViolation) {
  let hiddenSince = null;
  let blurredSince = null;
  let fullscreenLeftAt = null;

  const finish = (kind, startedAt) => {
    const tEnd = performance.now();
    onViolation({
      type: 'TAB_SWITCH',
      kind, // 'visibility' | 'blur' | 'fullscreen'
      tStart: startedAt,
      tEnd,
      durationMs: tEnd - startedAt,
      severity: tEnd - startedAt > 1500 ? 'high' : 'low',
    });
  };

  const onVisibility = () => {
    if (document.hidden) hiddenSince = performance.now();
    else if (hiddenSince != null) {
      finish('visibility', hiddenSince);
      hiddenSince = null;
    }
  };
  const onBlur = () => { blurredSince = performance.now(); };
  const onFocus = () => {
    if (blurredSince != null) {
      finish('blur', blurredSince);
      blurredSince = null;
    }
  };
  const onFullscreen = () => {
    if (!document.fullscreenElement) fullscreenLeftAt = performance.now();
    else if (fullscreenLeftAt != null) {
      finish('fullscreen', fullscreenLeftAt);
      fullscreenLeftAt = null;
    }
  };

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  document.addEventListener('fullscreenchange', onFullscreen);

  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('fullscreenchange', onFullscreen);
  };
}

export function requestFullscreen(el = document.documentElement) {
  if (el.requestFullscreen) return el.requestFullscreen();
  return Promise.resolve();
}
