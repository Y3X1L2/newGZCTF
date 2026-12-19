import { useCallback, useEffect, useRef } from 'react'
import { Outlet, useBlocker, useLocation, type BlockerFunction } from 'react-router'
import { canTransition, isPlainClick, startNavigationTransition } from '../../shared/navigationTransition'
import styles from './PracticePage.module.css'

const index = /^\/practice(?:\/browse)?\/?$/
const exercise = /^\/practice\/challenge\/\d+\/?$/
const betweenPages: BlockerFunction = ({ currentLocation: from, nextLocation: to }) =>
  !to.hash &&
  canTransition() &&
  ((index.test(from.pathname) && exercise.test(to.pathname)) ||
    (exercise.test(from.pathname) && index.test(to.pathname)))

// 只裁切当前视口，两张快照中的文字、插图和导航始终保持原尺寸。
function drawSheet(rect: DOMRect, returning: boolean) {
  const inset = [rect.top, innerWidth - rect.right, innerHeight - rect.bottom, rect.left]
    .map((value) => Math.max(0, value) + 'px')
    .join(' ')
  const animation = document.documentElement.animate(
    [{ clipPath: 'inset(' + inset + ' round 10px)' }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }],
    {
      pseudoElement: returning ? '::view-transition-old(root)' : '::view-transition-new(root)',
      duration: returning ? 340 : 410,
      easing: 'cubic-bezier(.32,0,.18,1)',
      direction: returning ? 'reverse' : 'normal',
      fill: 'both',
    }
  )
  return () => animation.cancel()
}

export function PracticePage() {
  const { pathname, search } = useLocation()
  const frame = useRef<HTMLDivElement>(null)
  const origin = useRef<{ path: string; top: number; link: string } | null>(null)
  const cancel = useRef<(() => void) | null>(null)
  const arrival = useRef<(() => void) | null>(null)
  const blocker = useBlocker(betweenPages)
  useEffect(() => {
    // 回到题库时由 ready 在列表就绪后定位，避免浏览器随后还原详情页的滚动位置。
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => {
      window.history.scrollRestoration = previous
      cancel.current?.()
    }
  }, [])

  function row(path: string) {
    return frame.current?.querySelector<HTMLAnchorElement>('a[href="' + path + '"]')
  }

  const ready = useCallback(() => {
    const saved = origin.current
    if (index.test(pathname) && saved) {
      if (saved.path === pathname + search) {
        window.scrollTo({ top: saved.top, behavior: 'instant' })
        row(saved.link)?.focus({ preventScroll: true })
      }
      origin.current = null
    }
    arrival.current?.()
  }, [pathname, search])

  useEffect(() => {
    const desk = frame.current
    if (!desk || blocker.state !== 'blocked') return
    const target = blocker.location.pathname
    const returning = index.test(target)
    let rect = returning ? undefined : row(target)?.getBoundingClientRect()
    if (cancel.current || (!returning && !rect) || (returning && !origin.current)) {
      cancel.current?.()
      blocker.proceed()
      return
    }
    const motion = returning ? styles.file : styles.draw
    desk.classList.add(motion)
    cancel.current = startNavigationTransition({
      timeoutMs: 550,
      update(done) {
        arrival.current = () => {
          if (returning) rect = row(pathname)?.getBoundingClientRect()
          if (rect && rect.bottom > 0 && rect.top < innerHeight) done()
          else cancel.current?.()
        }
        blocker.proceed()
      },
      ready: () => rect && drawSheet(rect, returning),
      cleanup() {
        desk.classList.remove(motion)
        arrival.current = null
        cancel.current = null
      },
    })
    if (!cancel.current) blocker.proceed()
  }, [blocker, pathname])

  return (
    <div
      ref={frame}
      onClickCapture={(event) => {
        if (!index.test(pathname) || !isPlainClick(event)) return
        const link = event.target instanceof Element && event.target.closest('a')
        if (link && exercise.test(link.pathname)) {
          origin.current = { path: pathname + search, top: window.scrollY, link: link.pathname }
        }
      }}
    >
      <Outlet context={{ ready, catalog: origin.current?.path ?? '/practice' }} />
    </div>
  )
}
