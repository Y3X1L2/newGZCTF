import { useEffect, useState } from 'react'
import type { SetURLSearchParams } from 'react-router'
import type { TeamEntryAction } from './teamTypes'

export function useTeamEntryAction(authenticated: boolean, params: URLSearchParams, setParams: SetURLSearchParams) {
  const [action, setAction] = useState<TeamEntryAction | null>(null)

  useEffect(() => {
    const requested = params.get('action')
    if (!authenticated || (requested !== 'search' && requested !== 'code' && requested !== 'create')) return
    setAction(requested)
    const next = new URLSearchParams(params)
    next.delete('action')
    setParams(next, { replace: true })
  }, [authenticated, params, setParams])

  return [action, setAction] as const
}
