import { useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useLocation, useNavigate, type To } from 'react-router'
import { isPlainClick } from '../../../shared/navigationTransition'

type List = 'games' | 'courses' | 'nodes' | 'challenges' | 'exercises' | 'chapters' | 'labs'
type RowId = string | number

// 每类列表只记最后打开的一行。后退使用原历史键，显式返回携带同一个键。
const visits = new Map<List, { key: string; id: RowId; top: number }>()

export function useAdminListNavigation(list: List, getSearch?: () => string) {
  const navigate = useNavigate()
  const { pathname, search, key, state } = useLocation()
  const origin = (query = search) => ({ adminList: { pathname, search: query, key } })
  const selected = useRef<HTMLTableRowElement>(null)
  // 只在进入列表时读取记录，避免发起跳转后被原页面的重绘提前消费。
  const visit = useMemo(() => visits.get(list), [list, key])

  useLayoutEffect(() => {
    if (!visit || !selected.current || visits.get(list) !== visit) return
    if (visit.key === key || visit.key === state?.adminListKey) {
      window.scrollTo({ top: visit.top, behavior: 'instant' })
      selected.current.focus({ preventScroll: true })
      visits.delete(list)
    }
  })

  function remember(id?: RowId) {
    if (id == null) visits.delete(list)
    else visits.set(list, { key, id, top: window.scrollY })
  }

  function open(to: To, id?: RowId) {
    remember(id)
    navigate(to, { state: origin(getSearch?.()) })
  }
  return {
    open,
    origin: origin(),
    link: (id: RowId) => ({
      state: origin(),
      onClick: (event: MouseEvent) => { if (isPlainClick(event)) remember(id) },
    }),
    rowRef: (id?: RowId) => visit && id === visit.id ? selected : undefined,
  }
}

/** 来源只补充筛选条件，返回路径由页面指定。工作区内切页仍沿用首次进入时的列表。 */
export function useAdminListBack(pathname: string, fallbackSearch = '') {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [origin] = useState(() => {
    const source = state?.adminList
    return source?.pathname === pathname && typeof source.search === 'string' ? source : undefined
  })
  const back = { to: { pathname, search: origin?.search ?? fallbackSearch }, state: { adminListKey: origin?.key } }
  const returnToList = () => navigate(back.to, { replace: true, state: back.state })
  return { back, returnToList }
}
