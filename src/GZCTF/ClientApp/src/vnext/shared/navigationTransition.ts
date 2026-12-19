import type { MouseEvent } from 'react'

export function isPlainClick(event: MouseEvent) {
  return (
    !event.defaultPrevented && event.button === 0 &&
    !event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey
  )
}

export function canTransition() {
  return (
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

interface NavigationTransition {
  timeoutMs: number
  update: (done: () => void) => void
  ready?: () => void | (() => void)
  cleanup: () => void
}

// 调用方决定何时可以拍第二帧。超时和中断只结束等候，不重新发起导航。
export function startNavigationTransition({ timeoutMs, update, ready, cleanup }: NavigationTransition) {
  let timer: number | undefined
  let release: (() => void) | undefined
  let dispose: (() => void) | void
  let transition: ViewTransition
  let stopped = false

  function done() {
    window.clearTimeout(timer)
    release?.()
    release = undefined
  }

  function skip() {
    if (stopped) return
    stopped = true
    done()
    transition.skipTransition()
  }

  function finish() {
    stopped = true
    done()
    try {
      dispose?.()
    } finally {
      cleanup()
    }
  }

  try {
    transition = document.startViewTransition(() => new Promise<void>((resolve) => {
      if (stopped) return resolve()
      release = resolve
      timer = window.setTimeout(skip, timeoutMs)
      update(done)
    }))
  } catch {
    cleanup()
    return null
  }

  // 浏览器可因窗口尺寸变化而跳过动画，此时 ready 拒绝，finished 仍负责收尾。
  void transition.ready.then(() => {
    if (!stopped) dispose = ready?.()
  }, () => {}).catch(skip)
  void transition.finished.then(finish, finish)
  return skip
}
