import { useCallback, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import type { ChallengeInfo } from '@Api'

export function useDossierLocation() {
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const rawId = params.get('challenge')
  const id = rawId && /^\d+$/.test(rawId) ? Number(rawId) : 0
  const selectedId = Number.isSafeInteger(id) && id > 0 ? id : null
  const lastOpen = useRef<{ id: number | null } | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const board = useRef<HTMLDivElement>(null)

  const requested = useRef(rawId !== null)
  useLayoutEffect(() => {
    requested.current = rawId !== null
    if (requested.current) lastOpen.current = { id: selectedId }
  }, [rawId, selectedId])

  const restoreFocus = useCallback(() => {
    if (requested.current || !lastOpen.current) return
    const ticket = board.current?.querySelector<HTMLButtonElement>(`[data-challenge-id="${lastOpen.current.id}"]`)
    const fallback = board.current?.querySelector<HTMLButtonElement>('[data-all-tracks]')
    const target = trigger.current?.isConnected ? trigger.current : (ticket ?? fallback)
    target?.focus({ preventScroll: true })
    lastOpen.current = null
    trigger.current = null
  }, [])

  function filter(key: string, value: string | null) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true, preventScrollReset: true })
  }

  function open(item: ChallengeInfo, button: HTMLButtonElement) {
    trigger.current = button
    const next = new URLSearchParams(params)
    next.set('challenge', String(item.id))
    setParams(next, { state: { dossierFrom: location.pathname }, preventScrollReset: true })
  }

  function close() {
    if (location.state?.dossierFrom === location.pathname) void navigate(-1)
    else filter('challenge', null)
  }

  return { params, board, selectedId, isOpen: rawId !== null, filter, open, close, restoreFocus }
}
