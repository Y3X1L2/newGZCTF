import { useCallback } from 'react'
import useSWRInfinite from 'swr/infinite'
import { awdpAdminApi } from './api/awdpAdminApi'

export const recordTypes = [
  { id: 'patches', label: '补丁记录' },
  { id: 'attacks', label: '攻击日志' },
] as const

type RecordSource = typeof recordTypes[number]['id']
export type RecordFilter = 'records' | RecordSource
type RecordPage<T> = { rows: T[]; total?: number }
const pageSize = 100

function useRecordPages<T>(
  source: RecordSource,
  gameId: number,
  read: (gameId: number, skip: number, count: number) => Promise<RecordPage<T>>
) {
  const getKey = (page: number, previous: RecordPage<T> | null) => {
    if (!gameId || (page > 0 && !hasNext(previous, page))) return null
    return ['awdp:' + source, gameId, page * pageSize] as const
  }
  const request = useSWRInfinite<RecordPage<T>, Error, typeof getKey>(
    getKey,
    ([, id, skip]) => read(id, skip, pageSize),
    { revalidateFirstPage: false }
  )
  return {
    rows: request.data?.flatMap(page => page.rows),
    hasMore: hasNext(request.data?.at(-1), request.data?.length ?? 0),
    loadMore: () => request.setSize(size => size + 1),
    mutate: request.mutate,
    error: request.error,
    isLoading: request.isLoading,
    isValidating: request.isValidating,
  }
}

function hasNext(page: RecordPage<unknown> | null | undefined, loaded: number) {
  return page?.rows.length === pageSize && (page.total === undefined || page.total > loaded * pageSize)
}

export function useAwdpRecords(gameId: number, filter?: RecordFilter) {
  const patches = useRecordPages('patches', filter && filter !== 'attacks' ? gameId : 0, awdpAdminApi.patches)
  const attacks = useRecordPages('attacks', filter && filter !== 'patches' ? gameId : 0, awdpAdminApi.attacks)
  const mutate = useCallback(() => Promise.allSettled([
    filter !== 'attacks' && patches.mutate(),
    filter !== 'patches' && attacks.mutate(),
  ]), [filter, patches.mutate, attacks.mutate])
  const sources = { patches, attacks }
  const failed = recordTypes.filter(item => sources[item.id].error).map(item => item.label)
  const isLoading = patches.isLoading || attacks.isLoading
  const available = patches.rows?.length || attacks.rows?.length
  return {
    data: !isLoading && (!failed.length || available) ? { patches: patches.rows ?? [], attacks: attacks.rows ?? [] } : undefined,
    error: failed.length ? new Error(failed.join('、') + '读取失败。') : undefined,
    isLoading,
    isValidating: patches.isValidating || attacks.isValidating,
    mutate,
    hasMore: patches.hasMore || attacks.hasMore,
    loadMore: () => Promise.allSettled([patches.hasMore && patches.loadMore(), attacks.hasMore && attacks.loadMore()]),
  }
}
