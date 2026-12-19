import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { useNavigate } from 'react-router'
import { canTransition, isPlainClick, startNavigationTransition } from '../../shared/navigationTransition'
import styles from './TicketPunch.module.css'

// 播放记录只在本次页面加载期间有效，站内返回不重播，刷新后自动重置。
const playback = new Map<string, 'printed' | 'punched'>()

export function useTicketMotion(key: string | undefined, destination: string | undefined) {
  const navigate = useNavigate()
  const bars = useRef<HTMLSpanElement>(null)
  const [printing] = useState(() => Boolean(key && !playback.has(key)))
  const onLeave = useRef<(() => void) | undefined>(undefined)

  useEffect(() => {
    if (key && printing) playback.set(key, 'printed')
    return () => onLeave.current?.()
  }, [key, printing])

  function enter(event: MouseEvent<HTMLAnchorElement>) {
    if (!key || !destination || !bars.current || !isPlainClick(event) || !canTransition()) return

    const root = document.documentElement
    if (root.classList.contains(styles.checking)) {
      event.preventDefault()
      return
    }
    if (playback.get(key) !== 'printed') return

    const rect = bars.current.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
    root.style.setProperty('--yn-punch-center', `${x}px ${y}px`)
    root.style.setProperty('--yn-punch-radius', `${Math.ceil(radius)}px`)
    root.classList.add(styles.checking)

    const cancelTransition = startNavigationTransition({
      timeoutMs: 500,
      update(done) {
        if (!bars.current) return done()
        playback.set(key, 'punched')
        // 原票据卸载意味着路由分包已经可用。
        onLeave.current = done
        void navigate(destination)
      },
      cleanup() {
        onLeave.current = undefined
        root.classList.remove(styles.checking)
        root.style.removeProperty('--yn-punch-center')
        root.style.removeProperty('--yn-punch-radius')
      },
    })
    if (cancelTransition) event.preventDefault()
  }

  return { bars, printing, enter }
}
