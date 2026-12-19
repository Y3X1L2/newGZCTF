import { useEffect, useRef } from 'react'
import { useOutletContext } from 'react-router'

export interface SheetContext {
  catalog: string
  ready: () => void
}

export function usePracticeSheet(ready: boolean) {
  const desk = useOutletContext<SheetContext | null>()
  const notify = desk?.ready
  useEffect(() => {
    if (ready) notify?.()
  }, [notify, ready])
  return desk?.catalog ?? '/practice'
}

// 多附件、展开的靶机或多步作答可能占满小屏。高于视口四分之一时让该栏随正文滚动。
export function useSheetBar() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const bar = ref.current
    if (!bar || typeof ResizeObserver === 'undefined') return
    const measure = () => bar.toggleAttribute('data-tall', bar.offsetHeight > window.innerHeight / 4)
    const observer = new ResizeObserver(measure)
    observer.observe(bar)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])
  return ref
}
