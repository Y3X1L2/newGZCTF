import { useEffect, useRef } from 'react'
import type { TeamInfoModel } from '@Api'
import { DetailDrawer, InlineFeedback } from '../../shared'
import { TeamDetailHeader } from './TeamDetailHeader'
import { TeamDossierAnalytics } from './TeamDossierAnalytics'
import { TeamInviteDialog } from './TeamInviteDialog'
import { TeamMembersPanel } from './TeamMembersPanel'
import { TeamRequestsPanel } from './TeamRequestsPanel'
import { TeamSettingsPanel } from './TeamSettingsPanel'
import { useTeamDossierAnalytics } from './useTeamDossierAnalytics'
import type { useTeamWorkspaceController } from './useTeamWorkspaceController'

export function TeamDetail({
  team,
  controller: c,
}: {
  team: TeamInfoModel
  controller: ReturnType<typeof useTeamWorkspaceController>
}) {
  const analytics = useTeamDossierAnalytics(team)
  const roster = useRef<HTMLElement>(null)
  useEffect(() => {
    if (c.activeTab === 'members') roster.current?.scrollIntoView?.({ block: 'start' })
  }, [c.activeTab, team.id])
  const close = () => c.setTab('overview')
  const feedback = c.feedback && !c.confirmation && (
    <InlineFeedback tone={c.feedback.tone}>{c.feedback.message}</InlineFeedback>
  )

  return (
    <>
      <TeamDetailHeader controller={c} team={team} />
      {['overview', 'members'].includes(c.activeTab) && feedback}
      <TeamMembersPanel
        key={team.id + '-roster'}
        team={team}
        isCaptain={c.isCaptain}
        insights={analytics.members}
        onConfirm={c.setConfirmation}
        sectionRef={roster}
      />
      <TeamDossierAnalytics key={team.id} analytics={analytics} members={team.members} />
      {c.isCaptain && (
        <>
          {c.activeTab === 'invite' && <TeamInviteDialog key={team.id} controller={c} onClose={close} />}
          <DetailDrawer
            open={c.activeTab === 'requests'}
            title="入队申请"
            description={team.name || undefined}
            onClose={close}
          >
            {c.activeTab === 'requests' && (
              <>
                {feedback}
                <TeamRequestsPanel
                  requests={c.requests}
                  error={c.requestsError}
                  onReview={c.reviewRequest}
                  onRetry={c.retryRequests}
                  submitting={c.submitting}
                />
              </>
            )}
          </DetailDrawer>
          <DetailDrawer
            open={c.activeTab === 'settings'}
            title="战队设置"
            description={team.name || undefined}
            onClose={close}
          >
            {c.activeTab === 'settings' && (
              <>
                {feedback}
                <TeamSettingsPanel
                  team={team}
                  editName={c.editName}
                  editBio={c.editBio}
                  avatarFile={c.avatarFile}
                  onEditName={c.setEditName}
                  onEditBio={c.setEditBio}
                  onAvatarFile={c.setAvatarFile}
                  onConfirm={c.setConfirmation}
                  onSave={c.saveTeam}
                  onUploadAvatar={c.uploadAvatar}
                  submitting={c.submitting}
                />
              </>
            )}
          </DetailDrawer>
        </>
      )}
    </>
  )
}
