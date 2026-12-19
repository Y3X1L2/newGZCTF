import { useEffect, useMemo, useState } from 'react'
import useSWR from 'swr'
import type { GameInfoModel } from '@Api'
import { adminGameKeys, gameAdminApi } from '../api'
import { gameLifecycle, type GameLifecycle } from './gamePresentation'

const batchSize = 100
const concurrency = 3
const priority: Record<GameLifecycle, number> = { running: 0, scheduled: 1, ended: 2 }

// 列表接口只支持 count / skip。缓存搜索和展示所需的字段，避免保留正文、邀请码等详情。
async function loadGameCatalog() {
  const first = await gameAdminApi.list({ page: 1, pageSize: batchSize })
  const ids = new Set<number>()
  const toRow = ({ id, title, summary, hidden, gameType, start, end }: GameInfoModel) => {
    if (!id || ids.has(id)) throw new Error('赛事编号缺失或重复，请重新加载列表。')
    ids.add(id)
    return { id, title, summary, hidden, gameType, start, end }
  }
  const rows = first.items.map(toRow)
  const pageCount = Math.ceil(first.total / batchSize)
  for (let page = 2; page <= pageCount; page += concurrency) {
    const count = Math.min(concurrency, pageCount - page + 1)
    const batch = await Promise.all(Array.from({ length: count }, (_, index) =>
      gameAdminApi.list({ page: page + index, pageSize: batchSize })
    ))
    for (const part of batch) {
      if (part.total !== first.total) throw new Error('赛事数量已变化，请重新加载列表。')
      rows.push(...part.items.map(toRow))
    }
  }
  if (rows.length !== first.total) throw new Error('赛事列表不完整，请重新加载。')

  // 未返回 total 时，接口适配器用当页长度兜底。满页时继续探测，直到拿到末页。
  if (first.total === batchSize) {
    for (let page = 2; ; page++) {
      const part = await gameAdminApi.list({ page, pageSize: batchSize })
      rows.push(...part.items.map(toRow))
      if (part.items.length < batchSize) break
    }
  }
  return rows
}

export function useAdminGames() {
  const result = useSWR([...adminGameKeys.list({ pageSize: batchSize }), 'catalog'], loadGameCatalog, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })
  const [now, setNow] = useState(Date.now)
  const catalog = useMemo(() => {
    let nextChange = Infinity
    const games = result.data?.map(game => {
      const status = gameLifecycle(game, now)
      if (status === 'scheduled') nextChange = Math.min(nextChange, game.start)
      if (status === 'running') nextChange = Math.min(nextChange, game.end)
      const order = status === 'scheduled' ? game.start : status === 'running' ? game.end : -game.end
      return { ...game, status, order }
    }).sort((a, b) => priority[a.status] - priority[b.status] || a.order - b.order || b.id - a.id)
    return { games, nextChange }
  }, [result.data, now])

  useEffect(() => {
    if (!Number.isFinite(catalog.nextChange)) return
    const delay = Math.min(catalog.nextChange - Date.now(), 2_147_483_647)
    const timer = window.setTimeout(() => setNow(Date.now()), delay)
    return () => window.clearTimeout(timer)
  }, [catalog.nextChange, now])

  return { data: catalog.games, error: result.error, mutate: result.mutate }
}

export function useAdminGame(gameId: number) {
  const valid = Number.isInteger(gameId) && gameId > 0
  const result = useSWR(valid ? adminGameKeys.detail(gameId) : null, () => gameAdminApi.detail(gameId), {
    revalidateOnFocus: false,
  })
  return {
    game: result.data,
    error: result.error,
    isLoading: result.isLoading,
    isRefreshing: result.isValidating,
    mutate: result.mutate,
  }
}

export function useAdminGameChallenges(gameId: number) {
  const valid = Number.isInteger(gameId) && gameId > 0
  const result = useSWR(valid ? adminGameKeys.challenges(gameId) : null, () => gameAdminApi.listChallenges(gameId), {
    revalidateOnFocus: false,
  })
  return {
    challenges: result.data,
    error: result.error,
    isLoading: result.isLoading,
    isRefreshing: result.isValidating,
    mutate: result.mutate,
  }
}

export function useAdminGameChallenge(gameId: number, challengeId: number, poll = false) {
  const valid = Number.isInteger(gameId) && gameId > 0 && Number.isInteger(challengeId) && challengeId > 0
  const result = useSWR(
    valid ? adminGameKeys.challenge(gameId, challengeId) : null,
    () => gameAdminApi.challenge(gameId, challengeId),
    { revalidateOnFocus: false, refreshInterval: poll ? 3_000 : 0 }
  )
  return {
    challenge: result.data,
    error: result.error,
    isLoading: result.isLoading,
    isRefreshing: result.isValidating,
    mutate: result.mutate,
  }
}
