import { useEffect } from 'react'

/** Keeps the screen on while mounted. The lock is released when the tab is hidden, so re-request on return. */
export function useWakeLock(): void {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let stopped = false
    const request = async () => {
      try {
        const l = await navigator.wakeLock.request('screen')
        if (stopped) void l.release(); else lock = l
      } catch { /* denied (low battery, unsupported): the workout still works */ }
    }
    const onVisible = () => { if (document.visibilityState === 'visible') void request() }
    void request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release()
    }
  }, [])
}
