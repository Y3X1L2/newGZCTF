import { useEffect, type RefObject } from 'react'
import type { CraftedSpotKind } from './CraftedSpot'
import { animateCraftedScene } from './craftedMotion'

const played = new Set<string>()

export function useCraftedPlayback(ref: RefObject<SVGSVGElement | null>, kind: CraftedSpotKind) {
  const key = `${window.location.pathname}:${kind}`
  useEffect(() => {
    const svg = ref.current
    if (!svg || played.has(key) || typeof svg.animate !== 'function' || !window.IntersectionObserver) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches) return

    let visible = false
    let waiting = true
    let animations: Animation[] = []
    const startIfVisible = () => {
      if (!waiting || !visible || document.hidden) return
      stopObserving()
      // Multiple empty panels may share a key. Claim it only when a visible one starts.
      if (motion.matches || played.has(key)) return
      played.add(key)
      animations = animateCraftedScene(svg, kind)
    }
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1]
      visible = entry.isIntersecting && entry.intersectionRect.width > 0 && entry.intersectionRect.height > 0
      startIfVisible()
    }, { threshold: 0.01 })

    function stopObserving() {
      waiting = false
      observer.disconnect()
      document.removeEventListener('visibilitychange', startIfVisible)
    }
    function stop() {
      stopObserving()
      motion.removeEventListener('change', stop)
      for (const animation of animations) animation.cancel()
    }

    observer.observe(svg)
    document.addEventListener('visibilitychange', startIfVisible)
    motion.addEventListener('change', stop)
    return stop
  }, [ref, key, kind])
}
