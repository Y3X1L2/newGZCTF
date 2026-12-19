import { useEffect, useRef } from 'react'
import { Outlet, useBlocker, useLocation, type BlockerFunction } from 'react-router'
import { canTransition, isPlainClick, startNavigationTransition } from '../../shared/navigationTransition'
import { bookMotion } from './bookMotion'
import { turnSheet } from './turnSheet'
import type { BookPageListener } from './useBookPageReady'
import styles from './TrainingBook.module.css'

const shouldAnimate: BlockerFunction = ({ currentLocation: from, nextLocation: to }) =>
  !to.hash &&
  Boolean(bookMotion(from.pathname, to.pathname)) &&
  !new URLSearchParams(from.search).has('tab') &&
  !new URLSearchParams(to.search).has('tab') &&
  canTransition()

export default function TrainingBook() {
  const { pathname } = useLocation()
  const blocker = useBlocker(shouldAnimate)
  const frame = useRef<HTMLDivElement>(null)
  const positions = useRef(new Map<string, number>())
  const cancelTransition = useRef<(() => void) | null>(null)
  const onPageReady = useRef<BookPageListener | null>(null)

  useEffect(() => () => cancelTransition.current?.(), [])

  useEffect(() => {
    const top = positions.current.get(pathname)
    if (top == null) return
    positions.current.delete(pathname)
    window.scrollTo({ top, behavior: 'instant' })
  }, [pathname])

  useEffect(() => {
    const book = frame.current
    if (!book || blocker.state !== 'blocked') return
    const nextPath = blocker.location.pathname
    const move = bookMotion(pathname, nextPath)
    if (!move || cancelTransition.current) {
      cancelTransition.current?.()
      blocker.proceed()
      return
    }

    const sheet = move.direction === 'turn' ? book.querySelector<HTMLElement>('[data-sheet]') : null
    const origin = sheet?.getBoundingClientRect()
    const index = Number(sheet?.dataset.index)
    if (move.direction === 'turn' && (!origin || !Number.isInteger(index) || index < 0)) {
      blocker.proceed()
      return
    }

    const style = styles[move.direction]
    const target = () => book.querySelector<HTMLElement>(move.target)
    let cover = move.direction === 'cover' ? target() : null
    let destination: HTMLElement | null = null
    let previous = false
    cover?.setAttribute('data-travelling', '')
    book.classList.add(style)

    // 目标路由提交后、浏览器拍第二帧前，确定翻页方向或恢复返回焦点。
    const prepareDestination = () => {
      destination = target()
      if (move.direction === 'turn') {
        const next = Number(destination?.dataset.index)
        if (!destination || !origin || !Number.isInteger(next) || next < 0 || next === index) return false
        previous = next < index
        book.classList.toggle(styles.previous, previous)
      } else if (move.returning) {
        if (move.direction === 'cover') {
          cover = destination
          cover?.setAttribute('data-travelling', '')
        }
        const link = destination?.closest('a')
        link?.focus({ preventScroll: true })
        link?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      }
      return true
    }

    cancelTransition.current = startNavigationTransition({
      timeoutMs: 450,
      update(done) {
        onPageReady.current = (path) => {
          if (path !== nextPath) return
          onPageReady.current = null
          if (prepareDestination()) done()
          else cancelTransition.current?.()
        }
        blocker.proceed()
      },
      ready() {
        if (origin && destination) return turnSheet(destination, previous, origin)
      },
      cleanup() {
        onPageReady.current = null
        cancelTransition.current = null
        book.classList.remove(style, styles.previous)
        cover?.removeAttribute('data-travelling')
      },
    })
    if (!cancelTransition.current) blocker.proceed()
  }, [blocker, pathname])

  return (
    <div
      ref={frame}
      onClickCapture={(event) => {
        if (!isPlainClick(event)) return
        const link = event.target instanceof Element && event.target.closest('a')
        if (!link) return
        const move = bookMotion(pathname, link.pathname)
        if (move && move.direction !== 'turn' && !move.returning) positions.current.set(pathname, window.scrollY)
      }}
    >
      <Outlet context={onPageReady} />
    </div>
  )
}
