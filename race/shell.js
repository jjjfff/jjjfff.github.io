// Website extras around the game: full screen on the first tap on a phone, and the screen kept awake while playing.
const phone = matchMedia('(pointer:coarse)').matches, installed = matchMedia('(display-mode:fullscreen),(display-mode:standalone)').matches;
if (phone && !installed && document.fullscreenEnabled) {
  // Capture phase, so this runs before the game handles the same tap. The Full screen button does its own thing.
  const first = e => {
    removeEventListener('pointerup', first, true);
    if (document.fullscreenElement || e.target.closest?.('#full')) return;
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { });
  };
  addEventListener('pointerup', first, true);
}

// The browser drops the wake lock whenever the page is hidden, so ask again on return.
const wake = () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => { }); };
document.addEventListener('visibilitychange', wake);
addEventListener('pointerup', wake, { once: true });
