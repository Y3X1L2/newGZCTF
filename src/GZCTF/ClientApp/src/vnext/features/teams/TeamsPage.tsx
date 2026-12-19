import { ActionButton, DataState, InlineFeedback, PageShell, SurfaceCard } from '../../shared'
import accessibility from '../../shared/Accessibility.module.css'
import { useVNextPageTitle } from '../../shared/useVNextPageTitle'
import { TeamConfirmationDialog } from './TeamConfirmationDialog'
import { TeamDetail } from './TeamDetail'
import { TeamDialogs } from './TeamDialogs'
import { TeamEntry } from './TeamEntry'
import styles from './TeamsPage.module.css'
import { useTeamWorkspaceController } from './useTeamWorkspaceController'

export function TeamsPage() {
  const c = useTeamWorkspaceController()
  const { account, teams, selectedTeam } = c
  useVNextPageTitle(selectedTeam?.name || '战队协作')
  const welcome = account.isAuthenticated ? teams?.length === 0 && !c.selectedId && !c.teamsError : !account.isLoading
  const error = c.selectedId ? c.detailError : c.teamsError
  const showDossier = account.isAuthenticated && selectedTeam

  return (
    <PageShell gap={showDossier ? 'lg' : 'md'}>
      {showDossier ? (
        <TeamDetail controller={c} team={selectedTeam} />
      ) : (
        <>
          <h1 className={accessibility.srOnly}>战队协作</h1>
          {welcome ? (
            <TeamEntry onAction={account.isAuthenticated ? c.setEntryAction : undefined} />
          ) : (
            <SurfaceCard className={styles.state}>
              <DataState error={error} loading={!error} title={error ? '战队加载失败' : '正在读取战队'} />
              {Boolean(error) && (
                <ActionButton onClick={c.selectedId ? () => c.retryDetails() : () => c.mutateTeams()}>
                  重试
                </ActionButton>
              )}
            </SurfaceCard>
          )}
        </>
      )}
      {!showDossier && c.feedback && !c.confirmation && ['overview', 'members'].includes(c.activeTab) && (
        <InlineFeedback tone={c.feedback.tone}>{c.feedback.message}</InlineFeedback>
      )}
      {account.isAuthenticated && (
        <>
          <TeamDialogs
            createOpen={c.entryAction === 'create'}
            joinOpen={c.entryAction === 'search' || c.entryAction === 'code'}
            joinMode={c.entryAction === 'code' ? 'code' : 'search'}
            onCreateClose={() => c.setEntryAction(null)}
            onFeedback={c.setFeedback}
            onJoinClose={() => c.setEntryAction(null)}
            onJoinModeChange={c.setEntryAction}
            onTeamCreated={(id) => id != null && c.selectTeam(id)}
            onTeamsChanged={c.mutateTeams}
            teams={teams}
          />
          <TeamConfirmationDialog
            action={c.confirmation}
            error={c.feedback?.tone === 'danger' ? c.feedback.message : undefined}
            onClose={() => c.setConfirmation(null)}
            onConfirm={c.runConfirmedAction}
            teamName={selectedTeam?.name}
          />
        </>
      )}
    </PageShell>
  )
}
