import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { errorMessage } from '../../shared/errors'
import { useCurrentAccount } from '../account/useCurrentAccount'
import { TeamConfirmation } from './TeamConfirmationDialog'
import { teamApi, useCurrentTeams, useTeamDetails, useTeamInviteCode, useTeamJoinRequests } from './teamApi'
import { parseTeamId, pendingTeamRequests, TeamFeedback, TeamTab, validTeamTabs } from './teamTypes'
import { useTeamEntryAction } from './useTeamEntryAction'

export function useTeamWorkspaceController() {
  const account = useCurrentAccount()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedId = parseTeamId(searchParams.get('team'))
  const requestedTab = searchParams.get('tab') as TeamTab | null
  const teamsRequest = useCurrentTeams(account.isAuthenticated)
  const selectedId = requestedId ?? teamsRequest.data?.[0]?.id ?? null
  const detailRequest = useTeamDetails(selectedId ?? 0, account.isAuthenticated && selectedId !== null)
  const selectedTeam = detailRequest.data ?? teamsRequest.data?.find((team) => team.id === selectedId)
  const userId = account.user?.userId
  const membership = userId ? selectedTeam?.members?.find((member) => member.id === userId) : undefined
  const isCaptain = Boolean(membership?.captain)
  const activeTab =
    requestedTab &&
    validTeamTabs.has(requestedTab) &&
    (isCaptain || requestedTab === 'overview' || requestedTab === 'members')
      ? requestedTab
      : 'overview'
  const requestsRequest = useTeamJoinRequests(selectedId ?? 0, isCaptain)
  const pendingRequestCount = requestsRequest.error ? undefined : pendingTeamRequests(requestsRequest.data)?.length
  const inviteRequest = useTeamInviteCode(selectedId ?? 0, isCaptain && activeTab === 'invite')

  const [entryAction, setEntryAction] = useTeamEntryAction(account.isAuthenticated, searchParams, setSearchParams)
  const [editName, setEditName] = useState('')
  const [editBio, setEditBio] = useState('')
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmation, setConfirmationState] = useState<TeamConfirmation | null>(null)
  const [feedback, setFeedback] = useState<TeamFeedback | null>(null)

  useEffect(() => {
    if (!selectedTeam) return
    setEditName(selectedTeam.name ?? '')
    setEditBio(selectedTeam.bio ?? '')
  }, [selectedTeam?.id, selectedTeam?.name, selectedTeam?.bio])

  useEffect(() => {
    setAvatarFile(null)
    setConfirmationState(null)
  }, [selectedId])

  const selectTeam = (id: number) => {
    if (id === requestedId) return
    setFeedback(null)
    const next = new URLSearchParams(searchParams)
    next.set('team', String(id))
    next.delete('tab')
    setSearchParams(next)
  }

  const setConfirmation = (action: TeamConfirmation | null) => {
    if (action) setFeedback(null)
    setConfirmationState(action)
  }

  const setTab = (tab: TeamTab) => {
    setFeedback(null)
    const next = new URLSearchParams(searchParams)
    if (selectedId) next.set('team', String(selectedId))
    if (tab === 'overview') next.delete('tab')
    else next.set('tab', tab)
    setSearchParams(next)
  }

  const refreshTeamData = async () => {
    await Promise.all([
      teamsRequest.mutate(),
      detailRequest.mutate(),
      isCaptain ? requestsRequest.mutate() : Promise.resolve(),
    ])
  }

  const runMutation = async (operation: () => Promise<void>, fallback: string, success?: string) => {
    setSubmitting(true)
    setFeedback(null)
    try {
      await operation()
      if (success) setFeedback({ tone: 'success', message: success })
      return true
    } catch (error) {
      setFeedback({ tone: 'danger', message: errorMessage(error, fallback) })
      return false
    } finally {
      setSubmitting(false)
    }
  }

  const saveTeam = async () => {
    if (!selectedTeam?.id) return
    await runMutation(
      async () => {
        await teamApi.update(selectedTeam.id!, { name: editName.trim(), bio: editBio.trim() })
        await refreshTeamData()
      },
      '战队资料保存失败。',
      '战队资料已保存。'
    )
  }

  const uploadAvatar = async () => {
    if (!selectedTeam?.id || !avatarFile) return
    await runMutation(
      async () => {
        await teamApi.uploadAvatar(selectedTeam.id!, avatarFile)
        await refreshTeamData()
        setAvatarFile(null)
      },
      '战队头像上传失败。',
      '战队头像已更新。'
    )
  }

  const reviewRequest = async (requestId: number | undefined, accepted: boolean) => {
    if (!selectedTeam?.id || !requestId) return
    await runMutation(
      async () => {
        await teamApi.reviewJoinRequest(selectedTeam.id!, requestId, accepted)
        await refreshTeamData()
      },
      '申请处理失败。',
      accepted ? '已通过加入申请。' : '已拒绝加入申请。'
    )
  }

  const runMemberAction = async (kind: 'kick' | 'transfer', userId?: string | null) => {
    if (!selectedTeam?.id || !userId) return false
    return runMutation(
      async () => {
        if (kind === 'kick') await teamApi.kickMember(selectedTeam.id!, userId)
        else await teamApi.transferCaptain(selectedTeam.id!, userId)
        await refreshTeamData()
      },
      kind === 'kick' ? '移除成员失败。' : '队长转让失败。'
    )
  }

  const clearSelection = () => {
    const next = new URLSearchParams(searchParams)
    next.delete('team')
    next.delete('tab')
    setSearchParams(next)
  }

  const leaveOrDeleteTeam = async (kind: 'leave' | 'delete') => {
    const teamId = selectedTeam?.id
    if (!teamId) return false
    return runMutation(
      async () => {
        if (kind === 'leave') await teamApi.leave(teamId)
        else await teamApi.delete(teamId)
        await teamsRequest.mutate((teams) => teams?.filter((team) => team.id !== teamId), { revalidate: false })
        clearSelection()
        await teamsRequest.mutate()
      },
      kind === 'leave' ? '退出战队失败。' : '删除战队失败。',
      kind === 'leave' ? '已退出战队。' : '战队已删除。'
    )
  }

  const runConfirmedAction = async () => {
    if (!confirmation) return false
    if (confirmation.kind === 'kick' || confirmation.kind === 'transfer') {
      return runMemberAction(confirmation.kind, confirmation.userId)
    }
    return leaveOrDeleteTeam(confirmation.kind)
  }

  const refreshInviteCode = async () => {
    if (!selectedTeam?.id) return false
    return runMutation(async () => {
      await teamApi.refreshInviteCode(selectedTeam.id!)
      await inviteRequest.mutate()
    }, '邀请码刷新失败。')
  }

  return {
    account,
    teams: teamsRequest.data,
    teamsError: teamsRequest.error,
    mutateTeams: teamsRequest.mutate,
    selectedId,
    selectedTeam,
    detailError: detailRequest.error,
    retryDetails: detailRequest.mutate,
    isMember: Boolean(membership),
    isCaptain,
    activeTab,
    requests: requestsRequest.data,
    requestsError: requestsRequest.error,
    retryRequests: requestsRequest.mutate,
    pendingRequestCount,
    inviteCode: inviteRequest.data,
    inviteError: inviteRequest.error,
    retryInvite: inviteRequest.mutate,
    entryAction,
    setEntryAction,
    editName,
    editBio,
    avatarFile,
    submitting,
    confirmation,
    feedback,
    setEditName,
    setEditBio,
    setAvatarFile,
    setConfirmation,
    setFeedback,
    selectTeam,
    setTab,
    saveTeam,
    uploadAvatar,
    reviewRequest,
    refreshInviteCode,
    runConfirmedAction,
  }
}
