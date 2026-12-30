// Website extras around the game: full screen on the first tap on a phone, and the screen kept awake while playing.
const phone = matchMedia('(pointer:coarse)').matches, installed = matchMedia('(display-mode:fullscreen),(display-mode:standalone)').matches;
if (phone && !installed && document.fullscreenEnabled) {
  // Capture phase, so this runs before the game handles the same tap. It tries on every tap until full screen
  // has been entered once, then stops, so leaving full screen on purpose is respected.
  // The Full screen button does its own thing.
  const tap = e => { if (!document.fullscreenElement && !e.target.closest?.('#full')) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); };
  const entered = () => { removeEventListener('pointerup', tap, true); document.removeEventListener('fullscreenchange', entered); };
  addEventListener('pointerup', tap, true);
  document.addEventListener('fullscreenchange', entered);
}

// The browser drops the wake lock whenever the page is hidden, so ask again on return.
const wake = () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => { }); };
document.addEventListener('visibilitychange', wake);
addEventListener('pointerup', wake, { once: true });
