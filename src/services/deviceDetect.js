// Returns true if the current device is a mobile/tablet.
// Checks both UA string and physical screen width so it works even when
// DevTools mobile emulation is active.
export function isMobileDevice() {
  const ua = navigator.userAgent || '';
  const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(ua);
  const screenMobile = window.screen.width < 1024 || window.screen.height < 600;
  return uaMobile || screenMobile;
}
