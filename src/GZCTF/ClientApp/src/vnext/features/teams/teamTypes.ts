import { TeamJoinRequestStatus, type TeamJoinRequestModel } from '@Api'

export type TeamTab = 'overview' | 'members' | 'invite' | 'requests' | 'settings'
export type TeamJoinMode = 'search' | 'code'
export type TeamEntryAction = TeamJoinMode | 'create'

export type TeamFeedback = { tone: 'success' | 'danger'; message: string }

export const validTeamTabs = new Set<TeamTab>(['overview', 'members', 'invite', 'requests', 'settings'])

export function pendingTeamRequests(requests?: TeamJoinRequestModel[]) {
  return requests?.filter((request) => request.status === TeamJoinRequestStatus.Pending)
}

export function parseTeamId(value: string | null) {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}
