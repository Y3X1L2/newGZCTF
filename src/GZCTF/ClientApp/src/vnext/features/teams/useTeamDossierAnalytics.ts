import { useEffect, useState } from 'react'
import type { TeamInfoModel } from '@Api'
import { readTeamHistory, readTeamMembers } from './api/teamDossierApi'

type Reading<T> = { key: string; data?: T; failed?: boolean }

export function useTeamDossierAnalytics(team: TeamInfoModel) {
  const teamId = team.id
  const memberKey = JSON.stringify([...new Set((team.members ?? []).flatMap((m) => (m.id ? [m.id] : [])))].sort())
  const [membersRead, setMembers] = useState<Reading<Awaited<ReturnType<typeof readTeamMembers>>>>()
  const [historyRead, setHistory] = useState<Reading<Awaited<ReturnType<typeof readTeamHistory>>>>()
  const [retryCount, setRetryCount] = useState(0)
  useEffect(() => {
    const abort = new AbortController()
    void readTeamMembers(JSON.parse(memberKey), abort.signal).then(
      (data) => {
        if (!abort.signal.aborted) setMembers({ key: memberKey, data })
      },
      () => {
        if (!abort.signal.aborted) setMembers({ key: memberKey, failed: true })
      }
    )
    return () => abort.abort()
  }, [memberKey, retryCount])
  useEffect(() => {
    if (teamId == null) return
    const abort = new AbortController()
    void readTeamHistory(teamId, abort.signal).then(
      (data) => {
        if (!abort.signal.aborted) setHistory({ key: String(teamId), data })
      },
      () => {
        if (!abort.signal.aborted) setHistory({ key: String(teamId), failed: true })
      }
    )
    return () => abort.abort()
  }, [teamId, retryCount])
  const roster = membersRead?.key === memberKey ? membersRead : undefined
  const history = historyRead?.key === String(teamId) ? historyRead : undefined
  return {
    members: roster?.data?.members ?? {},
    roster,
    history,
    retry: () => setRetryCount((count) => count + 1),
  }
}
