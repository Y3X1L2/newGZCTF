import { useEffect, useRef, useState, type RefObject } from 'react'
import { useLocation } from 'react-router'
import type { MarkdownOutlineItem } from '../../../shared/MarkdownContent'

export function useChapterSections(
  lecture: RefObject<HTMLDivElement | null>,
  sections: MarkdownOutlineItem[],
  chapterId: number,
  ready: boolean
) {
  const { hash, key } = useLocation()
  const [active, setActive] = useState('')
  const selectedAnchor = useRef<string | null>(null)

  useEffect(() => {
    const body = lecture.current
    if (!body || !ready) return
    selectedAnchor.current = null
    const headings = sections
      .map(({ id }) => document.getElementById(id))
      .filter((node): node is HTMLElement => !!node && body.contains(node))
    if (!headings.length) return
    const margin = parseFloat(getComputedStyle(headings[0]).scrollMarginTop) || 0
    const readingLine = Math.round(margin + 24)
    const sync = () => {
      if (selectedAnchor.current) return
      let current = headings[0]
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top > readingLine + 1) break
        current = heading
      }
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        const last = headings[headings.length - 1]
        current = last.id.startsWith('chapter-lab-')
          ? (body.querySelector<HTMLElement>('#chapter-labs button[aria-expanded=true]') ?? last)
          : last
      }
      setActive(current.id)
    }
    sync()
    // Heading crossings determine the current section; scrollend also covers a short final section.
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(sync, {
            rootMargin: `-${readingLine}px 0px 0px 0px`,
            threshold: [0, 1],
          })
    headings.forEach((heading) => observer?.observe(heading))
    const release = () => {
      selectedAnchor.current = null
    }
    const keyScroll = (event: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) release()
    }
    window.addEventListener('wheel', release, { passive: true })
    window.addEventListener('touchstart', release, { passive: true })
    window.addEventListener('pointerdown', release)
    window.addEventListener('keydown', keyScroll)
    window.addEventListener('scrollend', sync)
    return () => {
      observer?.disconnect()
      window.removeEventListener('wheel', release)
      window.removeEventListener('touchstart', release)
      window.removeEventListener('pointerdown', release)
      window.removeEventListener('keydown', keyScroll)
      window.removeEventListener('scrollend', sync)
    }
  }, [lecture, chapterId, sections, ready])

  useEffect(() => {
    if (!ready || !hash) return
    let id: string
    try {
      id = decodeURIComponent(hash.slice(1))
    } catch {
      return
    }
    const target = document.getElementById(id)
    if (!target || !lecture.current?.contains(target)) return
    selectedAnchor.current = id
    setActive(id)
    let cancelled = false
    const frame = requestAnimationFrame(async () => {
      // Wait for the previous sheet to finish folding before measuring the anchor.
      if (id.startsWith('chapter-lab-')) {
        const animations = target.closest('#chapter-labs')?.getAnimations?.({ subtree: true }) ?? []
        await Promise.allSettled(
          animations
            .filter((a) => 'transitionProperty' in a && a.transitionProperty === 'grid-template-rows')
            .map((a) => a.finished)
        )
        if (cancelled || selectedAnchor.current !== id) return
      }
      if (target.tabIndex < 0) target.tabIndex = -1
      target.focus({ preventScroll: true })
      target.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        block: 'start',
      })
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
    }
  }, [lecture, key, hash, chapterId, ready])

  return sections.some((section) => section.id === active) ? active : sections[0]?.id
}
