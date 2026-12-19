import { act, renderHook } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { numericEnumValue, patchQuery, positiveInteger, useAdminLocalPage, useAdminQueryState, useAdminSearch, useAdminServerPage } from './useAdminQueryState'

describe('admin query state helpers', () => {
  it('updates the URL immediately and only searches for the final keyword', () => {
    vi.useFakeTimers()
    try {
      const { result } = renderHook(() => {
        const query = useAdminQueryState()
        return { query, ...useAdminSearch(query) }
      }, { wrapper: MemoryRouter })
      act(() => result.current.query.update({ page: 4 }))
      act(() => result.current.searchProps.onValueChange('观'))
      act(() => result.current.searchProps.onValueChange('观测'))
      expect(result.current.query.page).toBe(1)
      expect(result.current.query.params.get('q')).toBe('观测')
      expect(result.current.keyword).toBe('')
      act(() => vi.advanceTimersByTime(250))
      expect(result.current.keyword).toBe('观测')
    } finally {
      vi.useRealTimers()
    }
  })

  it('uses the restored keyword immediately when navigating to another results page', () => {
    const { result } = renderHook(() => {
      const query = useAdminQueryState()
      return { query, ...useAdminSearch(query) }
    }, { wrapper: MemoryRouter })
    act(() => result.current.searchProps.onValueChange('旧搜索'))
    act(() => result.current.query.update({ q: '新搜索', page: 4 }))
    expect(result.current.keyword).toBe('新搜索')
    expect(result.current.query.page).toBe(4)
  })

  it('does not correct a failed page using stale results', () => {
    const { result } = renderHook(() => {
      const query = useAdminQueryState()
      useAdminServerPage(query, { data: { total: 2, pageSize: 30 }, error: new Error(), isValidating: false })
      return query
    }, { wrapper: MemoryRouter })
    act(() => result.current.update({ page: 3 }))
    expect(result.current.page).toBe(3)
  })

  it('ignores previous rows while refreshing and clamps single-page team searches', () => {
    const { result, rerender } = renderHook((refreshing: boolean) => {
      const query = useAdminQueryState()
      return { query, ...useAdminServerPage(query, { data: { total: 90, pageSize: 30, searchResult: true }, isValidating: refreshing }) }
    }, { wrapper: MemoryRouter, initialProps: true })
    act(() => result.current.query.update({ page: 3 }))
    expect(result.current.page).toBe(3)
    rerender(false)
    expect(result.current.page).toBe(1)
    expect(result.current.pageCount).toBe(1)
  })

  it('combines filter changes made before the previous navigation renders', () => {
    const { result } = renderHook(() => useAdminQueryState(), { wrapper: MemoryRouter })
    act(() => result.current.update({ q: '冬季', type: 'Mixed', status: 'running' }))
    act(() => {
      result.current.update({ q: '' }, { replace: true })
      result.current.update({ type: '' })
      expect(result.current.getSearch()).toBe('?status=running')
    })
    expect(result.current.params.toString()).toBe('status=running')
  })

  it('keeps a requested page during loading, then clamps to the loaded results', () => {
    const { result, rerender } = renderHook((items: number[] | undefined) => {
      const query = useAdminQueryState()
      return { query, ...useAdminLocalPage(items, query, 2) }
    }, { wrapper: MemoryRouter })
    act(() => result.current.query.update({ page: 3 }))
    expect(result.current.query.page).toBe(3)
    rerender([1, 2, 3])
    expect(result.current.query.page).toBe(2)
    expect(result.current.rows).toEqual([3])
  })

  it('uses the fallback for missing or invalid page numbers', () => {
    expect(positiveInteger(null, 1)).toBe(1)
    expect(positiveInteger('0', 1)).toBe(1)
    expect(positiveInteger('-2', 1)).toBe(1)
    expect(positiveInteger('2.5', 1)).toBe(1)
    expect(positiveInteger('3', 1)).toBe(3)
  })

  it('does not interpret a missing enum filter as zero', () => {
    expect(numericEnumValue(null, [0, 1] as const)).toBeUndefined()
    expect(numericEnumValue('', [0, 1] as const)).toBeUndefined()
    expect(numericEnumValue('0', [0, 1] as const)).toBe(0)
    expect(numericEnumValue('2', [0, 1] as const)).toBeUndefined()
  })

  it('patches filters without dropping unrelated query state', () => {
    const current = new URLSearchParams('q=linux&page=4&status=0')
    expect(patchQuery(current, { q: 'windows' }).toString()).toBe('q=windows&status=0')
    expect(patchQuery(current, { status: null }).toString()).toBe('q=linux')
    expect(patchQuery(current, { page: 2 }, false).toString()).toBe('q=linux&page=2&status=0')
  })
})
