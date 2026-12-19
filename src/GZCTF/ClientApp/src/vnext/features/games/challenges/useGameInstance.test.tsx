import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChallengeDetailModel, ChallengeType, ContainerEntryStatus, EnvironmentType } from '@Api'
import { gamePlayerApi } from '../gamePlayerApi'
import { useGameInstance } from './useGameInstance'

function dockerChallenge(entry: string | null, status?: ContainerEntryStatus): ChallengeDetailModel {
  return {
    id: 19,
    type: ChallengeType.DynamicContainer,
    environment: EnvironmentType.Docker,
    context: {
      closeTime: entry ? Date.now() + 60_000 : null,
      instanceEntry: entry,
      instanceEntryStatus: status,
    },
  } as ChallengeDetailModel
}

function windowsChallenge(): ChallengeDetailModel {
  return {
    id: 40,
    type: ChallengeType.DynamicContainer,
    environment: EnvironmentType.WindowsVM,
    context: {},
  } as ChallengeDetailModel
}

describe('useGameInstance', () => {
  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('replaces a Docker instance only after deletion succeeds, using the returned entry', async () => {
    const release = vi.spyOn(gamePlayerApi, 'destroyContainer').mockResolvedValue(undefined)
    const allocate = vi.spyOn(gamePlayerApi, 'createInstance').mockResolvedValue({
      entry: 'new.example.test:9090', entryStatus: ContainerEntryStatus.Ready,
    })
    const updateChallenge = vi.fn()
    const { result } = renderHook(() => useGameInstance({
      challenge: dockerChallenge('old.example.test:8080'), gameId: 23,
      refreshChallenge: vi.fn(), updateChallenge,
    }))
    await act(async () => { await result.current.reset!() })
    expect(release).toHaveBeenCalledWith(23, 19)
    expect(allocate).toHaveBeenCalledWith(23, 19)
    expect(release.mock.invocationCallOrder[0]).toBeLessThan(allocate.mock.invocationCallOrder[0])
    expect(updateChallenge.mock.calls.map(([v]) => v.context.instanceEntry)).toEqual([null, 'new.example.test:9090'])
    expect(result.current.phase).toBe('running')
  })

  it('preserves the existing instance after rejected deletion, then exposes a failed replacement for retry', async () => {
    vi.spyOn(gamePlayerApi, 'destroyContainer').mockRejectedValueOnce(new Error('删除被拒绝')).mockResolvedValue(undefined)
    const allocate = vi.spyOn(gamePlayerApi, 'createInstance').mockRejectedValue(new Error('暂时无法分配'))
    const updateChallenge = vi.fn()
    const { result } = renderHook(() => useGameInstance({
      challenge: dockerChallenge('old.example.test:8080'), gameId: 23,
      refreshChallenge: vi.fn(), updateChallenge,
    }))
    await act(async () => { await result.current.reset!() })
    expect(allocate).not.toHaveBeenCalled()
    expect(updateChallenge).not.toHaveBeenCalled()
    expect(result.current.phase).toBe('running')
    expect(result.current.error).toMatch(/原实例销毁未获确认/)
    await act(async () => { await result.current.reset!() })
    expect(updateChallenge.mock.calls[0][0].context.instanceEntry).toBeNull()
    expect(result.current.phase).toBe('failed')
    expect(result.current.error).toMatch(/原实例已销毁，新实例创建失败/)
  })

  it('keeps provisioning until the server confirms the public entry', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-20T08:00:00Z'))

    const initialChallenge = dockerChallenge(null)
    const runningChallenge = dockerChallenge('203.195.157.191:30000', ContainerEntryStatus.Ready)
    const refreshChallenge = vi.fn().mockResolvedValue(runningChallenge)
    const updateChallenge = vi.fn()

    vi.spyOn(gamePlayerApi, 'createInstance').mockResolvedValue({
      entry: undefined,
      expectStopAt: Date.now() + 60_000,
      entryStatus: ContainerEntryStatus.Pending,
    })

    const { result, rerender, unmount } = renderHook(
      ({ challenge }) =>
        useGameInstance({
          challenge,
          gameId: 23,
          refreshChallenge,
          updateChallenge,
        }),
      { initialProps: { challenge: initialChallenge } }
    )

    await act(async () => {
      await result.current.create()
    })
    expect(result.current.phase).toBe('provisioning')

    await act(async () => {
      await result.current.refresh()
    })

    expect(result.current.phase).toBe('running')
    expect(updateChallenge).toHaveBeenLastCalledWith(runningChallenge)
    rerender({ challenge: runningChallenge })
    expect(result.current.entryStatus).toBe(ContainerEntryStatus.Ready)
    expect(result.current.entry).toBe('203.195.157.191:30000')
    unmount()
  })

  it('does not poll indefinitely after gateway publication fails', async () => {
    vi.useFakeTimers()
    const failedChallenge = dockerChallenge(null, ContainerEntryStatus.Error)
    const refreshChallenge = vi.fn().mockResolvedValue(failedChallenge)

    const { result, unmount } = renderHook(() =>
      useGameInstance({
        challenge: failedChallenge,
        gameId: 23,
        refreshChallenge,
        updateChallenge: vi.fn(),
      })
    )

    expect(result.current.phase).toBe('failed')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })
    expect(refreshChallenge).not.toHaveBeenCalled()
    unmount()
  })

  it('transitions a queued deployment to the server-projected failure state', async () => {
    vi.useFakeTimers()
    const initialChallenge = dockerChallenge(null)
    const failedChallenge = dockerChallenge(null, ContainerEntryStatus.Error)
    failedChallenge.context!.instanceEntryError = '题目镜像暂不可用，请联系管理员。'
    const refreshChallenge = vi.fn().mockResolvedValue(failedChallenge)

    vi.spyOn(gamePlayerApi, 'createInstance').mockResolvedValue({
      entry: undefined,
      expectStopAt: undefined,
      entryStatus: ContainerEntryStatus.Pending,
    })

    const { result, unmount } = renderHook(() =>
      useGameInstance({
        challenge: initialChallenge,
        gameId: 23,
        refreshChallenge,
        updateChallenge: vi.fn(),
      })
    )

    await act(async () => {
      await result.current.create()
      await vi.advanceTimersByTimeAsync(1_200)
    })

    expect(result.current.phase).toBe('failed')
    expect(result.current.error).toBe('题目镜像暂不可用，请联系管理员。')
    expect(refreshChallenge).toHaveBeenCalledOnce()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })
    expect(refreshChallenge).toHaveBeenCalledOnce()
    unmount()
  })

  it('does not show provisioning forever when the server remains pending', async () => {
    vi.useFakeTimers()
    const startedAt = new Date('2026-09-04T01:48:50Z')
    vi.setSystemTime(startedAt)
    const pendingChallenge = dockerChallenge(null, ContainerEntryStatus.Pending)
    const refreshChallenge = vi.fn().mockResolvedValue(pendingChallenge)
    vi.spyOn(gamePlayerApi, 'createInstance').mockResolvedValue({
      entry: undefined,
      expectStopAt: undefined,
      entryStatus: ContainerEntryStatus.Pending,
    })

    const { result, unmount } = renderHook(() =>
      useGameInstance({
        challenge: dockerChallenge(null),
        gameId: 23,
        refreshChallenge,
        updateChallenge: vi.fn(),
      })
    )

    await act(async () => {
      await result.current.create()
    })
    vi.setSystemTime(new Date(startedAt.getTime() + 130 * 60_000))
    await act(async () => {
      await result.current.refresh()
    })

    expect(result.current.phase).toBe('failed')
    expect(result.current.error).toBe('实例准备超过预期时间，请刷新状态或重新创建。')
    unmount()
  })

  it('surfaces the deployment queue error for a failed Windows VM', async () => {
    const queueError = 'Windows image has no enabled fixed-account RDP configuration.'
    vi.spyOn(gamePlayerApi, 'vmStatus').mockResolvedValue({
      vmInstanceId: '2a44adae-da82-4b52-98aa-cbf436b448bc',
      status: 'Error',
      stage: 'error',
      stageMessage: queueError,
      queue: { errorMessage: queueError },
      createdAt: Date.now(),
    })

    const { result, unmount } = renderHook(() =>
      useGameInstance({
        challenge: windowsChallenge(),
        gameId: 23,
        refreshChallenge: vi.fn(),
        updateChallenge: vi.fn(),
      })
    )

    await act(async () => {
      await result.current.refresh()
    })

    expect(result.current.phase).toBe('failed')
    expect(result.current.error).toBe(queueError)
    unmount()
  })
})
