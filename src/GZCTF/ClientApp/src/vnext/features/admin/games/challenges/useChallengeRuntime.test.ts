import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ContainerStatus } from '@Api'
import { useChallengeRuntime } from './useChallengeRuntime'

const api = vi.hoisted(() => ({
  createTestInstance: vi.fn(),
  destroyTestInstance: vi.fn(),
  mutate: vi.fn(),
  instance: null as { status: ContainerStatus } | null,
}))
vi.mock('../../api', () => ({ gameAdminApi: api }))
vi.mock('../useAdminGames', () => ({
  useAdminGameChallenge: (_game: number, _id: number, poll: boolean) => ({
    challenge: { id: 1, testContainer: api.instance },
    mutate: api.mutate,
    poll,
  }),
}))

describe('challenge test instance', () => {
  afterEach(() => {
    api.instance = null
    vi.useRealTimers()
    vi.resetAllMocks()
  })

  it('waits for the detail response before confirming a queued task', async () => {
    const notify = vi.fn()
    api.createTestInstance.mockResolvedValue({ ticketId: 'test' })
    const { result, rerender } = renderHook(() => useChallengeRuntime(1, 1, notify))
    await act(() => result.current.run('create'))
    expect(result.current.operation?.ticketId).toBe('test')
    expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ tone: 'neutral' }))
    await act(() => result.current.run('create'))
    expect(api.createTestInstance).toHaveBeenCalledTimes(1)

    api.instance = { status: ContainerStatus.Running }
    rerender()
    expect(result.current.operation).toBeNull()
    expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ tone: 'success' }))

    await act(() => result.current.run('destroy'))
    expect(result.current.operation?.kind).toBe('destroy')
    api.instance = null
    rerender()
    expect(result.current.operation).toBeNull()
  })

  it('does not restart the timeout on refresh or report success without confirmation', async () => {
    vi.useFakeTimers()
    api.createTestInstance.mockResolvedValue({})
    const notify = vi.fn()
    const { result, rerender } = renderHook(() => useChallengeRuntime(1, 1, notify))
    await act(() => result.current.run('create'))
    act(() => vi.advanceTimersByTime(90_000))
    rerender()
    expect(result.current.operation).not.toBeNull()
    act(() => vi.advanceTimersByTime(30_000))
    expect(result.current.operation).toBeNull()
    expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ tone: 'neutral', message: expect.stringContaining('部署队列') }))
  })
})
