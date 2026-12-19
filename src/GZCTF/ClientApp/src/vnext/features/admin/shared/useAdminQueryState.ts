import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'

export function positiveInteger(value: string | null, fallback: number) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

export function numericEnumValue<T extends number>(value: string | null, allowed: readonly T[]) {
  if (value === null || value.trim() === '') return undefined
  const parsed = Number(value)
  return allowed.includes(parsed as T) ? (parsed as T) : undefined
}

export function patchQuery(
  current: URLSearchParams,
  patch: Record<string, string | number | null | undefined>,
  resetPage = true
) {
  const next = new URLSearchParams(current)
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === undefined || value === '') next.delete(key)
    else next.set(key, String(value))
  }
  if (resetPage && !Object.prototype.hasOwnProperty.call(patch, 'page')) next.delete('page')
  return next
}

export function useAdminQueryState(defaultPageSize = 20) {
  const { state } = useLocation()
  const [params, setParams] = useSearchParams()
  // 路由提交前的连续输入要叠加，后退或前进后以地址栏为准。
  const latest = useRef(params)
  useLayoutEffect(() => { latest.current = params }, [params])
  const page = positiveInteger(params.get('page'), 1)
  const pageSize = positiveInteger(params.get('pageSize'), defaultPageSize)

  const update = useCallback(
    (
      patch: Record<string, string | number | null | undefined>,
      options: { replace?: boolean; resetPage?: boolean } = {}
    ) => {
      latest.current = patchQuery(latest.current, patch, options.resetPage ?? true)
      setParams(latest.current, { replace: options.replace, state })
    },
    [setParams, state]
  )

  const setPage = useCallback(
    (nextPage: number) => {
      update({ page: nextPage <= 1 ? null : nextPage }, { resetPage: false })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    [update]
  )

  const getSearch = useCallback(() => {
    const query = latest.current.toString()
    return query ? '?' + query : ''
  }, [])

  return { params, page, pageSize, update, setPage, getSearch }
}

export function localPage<T>(items: T[], requested: number, size: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / size))
  const page = Math.min(requested, pageCount)
  return { pageCount, page, rows: items.slice((page - 1) * size, page * size) }
}

/** 数据未就绪时保留深链接，待服务端或本地列表确认页码后再纠正地址。 */
export function usePageCorrection(
  { page: requested, update }: ReturnType<typeof useAdminQueryState>,
  actual: number | undefined
) {
  useEffect(() => {
    if (actual && requested !== actual) update({ page: actual === 1 ? null : actual }, { replace: true })
  }, [actual, requested, update])
}

export function useAdminLocalPage<T>(
  items: T[] | undefined,
  query: ReturnType<typeof useAdminQueryState>,
  size: number
) {
  const result = localPage(items ?? [], query.page, size)
  usePageCorrection(query, items && result.page)
  return result
}

/** 地址栏即时保存搜索词，仅延后向服务端发起的查询。 */
export function useAdminSearch(query: ReturnType<typeof useAdminQueryState>) {
  const value = query.params.get('q') ?? ''
  const [debounced, setKeyword] = useState(value.trim())
  useEffect(() => {
    const timer = window.setTimeout(() => setKeyword(value.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [value])
  return {
    // 编辑搜索词总会回到第一页。恢复带页码的历史地址时直接使用该地址的关键词，避免旧结果校正新页码。
    keyword: query.page > 1 ? value.trim() : debounced,
    searchProps: { value, onValueChange: (q: string) => query.update({ q }, { replace: true }) },
  }
}

export function useAdminServerPage(
  query: ReturnType<typeof useAdminQueryState>,
  { data, isValidating, error }: {
    data?: { total: number; pageSize: number; searchResult?: boolean }
    isValidating: boolean
    error?: unknown
  }
) {
  const pageCount = data && !data.searchResult ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1
  usePageCorrection(query, data && !isValidating && !error ? Math.min(query.page, pageCount) : undefined)
  return { page: query.page, pageCount, onPageChange: query.setPage }
}
