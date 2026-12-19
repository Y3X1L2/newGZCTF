import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { SWRConfig } from 'swr'
import { expect, it, vi } from 'vitest'
import { createSWRConfig } from '../../../api-client/swr'
import { useGameChallenge, useGameChallengeCatalog, useGameScoreboard, useRefreshAcceptedSubmission } from './gamePlayerApi'

it('refreshes the participant cache for the submitted challenge and keeps unrelated challenges intact', async () => {
  let awarded = 0
  let offline = false
  const fetcher = vi.fn(async (path: string) => {
    if (offline && path.endsWith('/details')) throw new Error('队分暂不可用')
    if (path.endsWith('/details')) return { rank: { score: awarded } }
    if (path.endsWith('/scoreboard')) return { items: [{ score: awarded }] }
    return { attempts: awarded ? 1 : 0 }
  })
  const config = { ...createSWRConfig(), fetcher, shouldRetryOnError: false }
  const wrapper = ({ children }: { children: ReactNode }) => <SWRConfig value={config}>{children}</SWRConfig>
  const { result } = renderHook(() => ({
    catalog: useGameChallengeCatalog(4, 0).data,
    submitted: useGameChallenge(4, 11, 0, true).data,
    other: useGameChallenge(4, 12, 0, true).data,
    scoreboard: useGameScoreboard(4, 0).data,
    refresh: useRefreshAcceptedSubmission(),
  }), { wrapper })

  await waitFor(() => {
    expect(result.current.catalog?.rank?.score).toBe(0)
    expect(result.current.scoreboard?.items?.[0]?.score).toBe(0)
    expect(result.current.submitted?.attempts).toBe(0)
    expect(result.current.other?.attempts).toBe(0)
  })
  fetcher.mockClear()
  awarded = 250
  await act(() => result.current.refresh(4, 11))
  expect(fetcher.mock.calls.map(([path]) => path).sort()).toEqual([
    '/api/game/4/challenges/11', '/api/game/4/details', '/api/game/4/scoreboard',
  ])
  expect(result.current.catalog?.rank?.score).toBe(250)
  expect(result.current.scoreboard?.items?.[0]?.score).toBe(250)
  expect(result.current.submitted?.attempts).toBe(1)
  expect(result.current.other?.attempts).toBe(0)

  offline = true
  await act(async () => {
    await expect(result.current.refresh(4, 11)).rejects.toThrow('队分暂不可用')
  })
  expect(result.current.catalog?.rank?.score).toBe(250)
})
