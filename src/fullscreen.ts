export const isFullscreen = () => !!document.fullscreenElement
export async function enterFullscreen() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
  } catch { /* the browser refused (no user gesture or not supported) */ }
}
export async function exitFullscreen() {
  try { if (document.fullscreenElement) await document.exitFullscreen() } catch { /* ignore */ }
}
