import { afterEach, describe, expect, it, vi } from 'vitest'
import { startNavigationTransition } from './navigationTransition'

function mockTransition() {
  const ready = Promise.withResolvers<void>()
  const finished = Promise.withResolvers<void>()
  const skipTransition = vi.fn()
  let update!: () => Promise<void>
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    value: (callback: typeof update) => {
      update = callback
      return { ready: ready.promise, finished: finished.promise, skipTransition }
    },
  })
  return { ready, finished, skipTransition, update: () => update() }
}

describe('页面转场生命周期', () => {
  afterEach(() => {
    vi.useRealTimers()
    Reflect.deleteProperty(document, 'startViewTransition')
  })

  it('等待内容只占用加载时间，播放期间不再计时，结束时释放动画和页面样式', async () => {
    vi.useFakeTimers()
    const transition = mockTransition()
    const dispose = vi.fn()
    const cleanup = vi.fn()
    startNavigationTransition({ timeoutMs: 450, update: done => done(), ready: () => dispose, cleanup })
    await transition.update()
    transition.ready.resolve()
    await vi.advanceTimersByTimeAsync(510)
    expect(transition.skipTransition).not.toHaveBeenCalled()
    expect(dispose).not.toHaveBeenCalled()
    transition.finished.resolve()
    await transition.finished.promise
    expect(dispose).toHaveBeenCalledOnce()
    expect(cleanup).toHaveBeenCalledOnce()
  })

  it('超时只跳过动画，迟到的页面就绪信号不会重复导航或清理', async () => {
    vi.useFakeTimers()
    const transition = mockTransition()
    const update = vi.fn<(done: () => void) => void>()
    const cleanup = vi.fn()
    startNavigationTransition({ timeoutMs: 500, update, cleanup })
    const waiting = transition.update()
    await vi.advanceTimersByTimeAsync(500)
    await waiting
    transition.ready.reject(new Error('已跳过'))
    transition.finished.resolve()
    await vi.runAllTimersAsync()
    update.mock.calls[0][0]()
    expect(transition.skipTransition).toHaveBeenCalledOnce()
    expect(update).toHaveBeenCalledOnce()
    expect(cleanup).toHaveBeenCalledOnce()
  })

  it('首帧前改选其他页面时，浏览器迟到的回调不会再次执行旧导航', async () => {
    const transition = mockTransition()
    const update = vi.fn()
    const stop = startNavigationTransition({ timeoutMs: 450, update, cleanup: vi.fn() })
    stop?.()
    await transition.update()
    transition.ready.reject(new Error('目标已改变'))
    transition.finished.resolve()
    await transition.finished.promise
    expect(update).not.toHaveBeenCalled()
  })

  it('连续导航时中断旧转场，立即解除页面等待', async () => {
    vi.useFakeTimers()
    const transition = mockTransition()
    const cleanup = vi.fn()
    const stop = startNavigationTransition({ timeoutMs: 450, update: vi.fn(), cleanup })
    const waiting = transition.update()
    stop?.()
    await waiting
    transition.ready.reject(new Error('转场中断'))
    transition.finished.reject(new Error('导航中断'))
    await vi.runAllTimersAsync()
    expect(transition.skipTransition).toHaveBeenCalledOnce()
    expect(cleanup).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })
})
