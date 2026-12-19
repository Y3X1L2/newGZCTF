import { useState } from 'react'
import { useOutletContext } from 'react-router'
import { ActionButton, DataState, RefreshButton, InlineFeedback, PageShell, StatusBadge, ToolbarGroup } from '../../../../shared'
import { useVNextPageTitle } from '../../../../shared/useVNextPageTitle'
import { useUnsavedChangesWarning } from '../../shared/useUnsavedChangesWarning'
import { AdminSections, useAdminSection } from '../../shared/AdminSections'
import { GameReadError } from '../GameReadError'
import { errorMessage } from '../../../../shared/errors'
import { AdminPageHeader } from '../../shared/AdminWorkbench'
import { teamLabGameAdminApi, type TeamLabGameReleaseOption, type TeamLabGameRollout, type TeamLabGameTarget } from '../../api/teamlabGameAdminApi'
import { hasGameSection } from '../gameSections'
import type { GameAdminOutletContext } from '../GameAdminShell'
import { GameObjectiveBindingEditor } from './GameObjectiveBindingEditor'
import { TeamLabReleaseSelector } from './TeamLabReleaseSelector'
import { TeamLabRolloutControls } from './TeamLabRolloutControls'
import { TeamLabTargetDrawer } from './TeamLabTargetDrawer'
import { TeamLabTargetTable } from './TeamLabTargetTable'
import { useGameTeamLab } from './useGameTeamLab'
import { rolloutStatusMeta } from './teamLabGamePresentation'

const tabs = [
  { id: 'scene', label: '场景版本' },
  { id: 'objectives', label: '考核目标' },
  { id: 'teams', label: '队伍环境' },
  { id: 'control', label: '运行管理' },
] as const

export function AdminGameTeamLabPage() {
  const { game } = useOutletContext<GameAdminOutletContext>()
  const gameId = hasGameSection(game.gameType, 'pentest') ? game.id ?? 0 : 0
  const data = useGameTeamLab(gameId)
  const [busy, setBusy] = useState(false)
  const [objectivesDirty, setObjectivesDirty] = useState(false)
  const [actionError, setActionError] = useState<unknown>(null)
  const [selectedTarget, setSelectedTarget] = useState<TeamLabGameTarget | null>(null)

  const { section, select } = useAdminSection(tabs, data.state?.rollout ? 'teams' : 'scene')
  useVNextPageTitle(game.title + ' · 渗透演练')
  useUnsavedChangesWarning(objectivesDirty)
  if (!gameId) return <DataState title="当前赛制不使用渗透演练" />
  if (data.isLoading) return <DataState loading title="正在读取演练状态" />
  if (!data.state) return <GameReadError title="演练状态读取失败" error={data.stateError} retry={data.refresh} />
  const { binding, rollout } = data.state
  const meta = rollout && rolloutStatusMeta[rollout.status]
  const locked = Boolean(rollout?.preparationRequested && rollout.status !== 'completed')
  const disabled = busy || Boolean(data.stateError)

  const updateRollout = async (action: () => Promise<TeamLabGameRollout>) => {
    if (busy) return
    setBusy(true)
    setActionError(null)
    try {
      const rollout = await action()
      await data.mutateState({ binding, rollout }, { revalidate: false })
      await data.targets.mutate()
    } catch (error) {
      setActionError(error)
      await data.mutateState()
    } finally {
      setBusy(false)
    }
  }

  const selectRelease = async (release: TeamLabGameReleaseOption) => {
    if (busy) return
    setBusy(true)
    setActionError(null)
    try {
      if (binding?.topologyId !== release.topologyId) {
        await teamLabGameAdminApi.bind(gameId, release.topologyId)
      }
      await teamLabGameAdminApi.activateRelease(gameId, release.releaseId)
      select('objectives')
    } catch (error) {
      setActionError(error)
    } finally {
      await data.mutateState()
      setBusy(false)
    }
  }

  const refreshTargets = async () => {
    await Promise.all([data.mutateState(), data.targets.mutate()])
  }

  return (
    <PageShell>
      <AdminPageHeader title="渗透演练" actions={<ToolbarGroup>
        {meta && <StatusBadge pulse={meta.active} tone={meta.tone}>{meta.label}</StatusBadge>}
        <RefreshButton iconOnly disabled={busy || data.isRefreshing} onRefresh={data.refresh} />
      </ToolbarGroup>} />
      <AdminSections label="渗透演练分区" sections={tabs} section={section} onChange={select} />
      {Boolean(data.stateError) && <InlineFeedback tone="danger">演练状态刷新失败，请刷新后再操作。</InlineFeedback>}
      {actionError ? <InlineFeedback tone="danger">{errorMessage(actionError, '演练操作失败。')}</InlineFeedback> : null}
      {objectivesDirty && section !== 'objectives' && <InlineFeedback>考核目标有未保存的修改。</InlineFeedback>}
      {section === 'scene' && <>
        {locked && <InlineFeedback>清理当前环境后可切换场景版本。</InlineFeedback>}
        {data.releasesLoading ? <DataState loading title="正在读取场景版本" /> : data.releasesError ?
          <DataState title="场景版本读取失败" error={data.releasesError} action={<ActionButton onClick={data.refresh}>重试</ActionButton>} /> :
          <TeamLabReleaseSelector activeId={binding?.activeReleaseId} disabled={disabled || locked || objectivesDirty}
            onSelect={selectRelease} releases={data.releases} />}
      </>}
      {section !== 'scene' && !binding?.activeReleaseId && !rollout && <DataState title="尚未绑定场景"
        description="选择一个已发布的场景版本后即可配置演练。" action={<ActionButton onClick={() => select('scene')}>选择场景</ActionButton>} />}
      {binding?.activeReleaseId && <div hidden={section !== 'objectives'}>
        {Boolean(data.assetsError) && <InlineFeedback tone="danger">资产读取失败，请刷新重试。</InlineFeedback>}
        <GameObjectiveBindingEditor
          assets={data.assets} binding={binding} locked={locked}
          loading={disabled || data.assetsLoading || Boolean(data.assetsError)}
          onDirtyChange={setObjectivesDirty}
          onSave={async request => {
            const updated = await teamLabGameAdminApi.replaceObjectives(gameId, request)
            await data.mutateState({ binding: updated, rollout }, { revalidate: false })
            return updated
          }}
        />
      </div>}
      {section === 'teams' && (rollout ?
        <TeamLabTargetTable onSelect={setSelectedTarget} rollout={rollout} targets={data.targets} /> :
        binding?.activeReleaseId && <DataState title="尚未准备队伍环境" description="准备后可在这里查看已通过审核的队伍。"
          action={<ActionButton onClick={() => select('control')}>前往运行管理</ActionButton>} />)}
      {section === 'control' && (binding?.activeReleaseId || rollout) && <TeamLabRolloutControls
        binding={binding} rollout={rollout} busy={disabled} configurationDirty={objectivesDirty}
        onAccess={open => updateRollout(() => teamLabGameAdminApi.setAccess(gameId, open))}
        onDrain={() => updateRollout(() => teamLabGameAdminApi.drain(gameId))}
        onPrepare={() => updateRollout(() => teamLabGameAdminApi.prepare(gameId))}
      />}

      <TeamLabTargetDrawer
        onCleanup={async (target) => { await teamLabGameAdminApi.cleanupTeam(gameId, target.teamId); setSelectedTarget(null); await refreshTargets() }}
        onClose={() => setSelectedTarget(null)}
        onRebuild={async (target) => { await teamLabGameAdminApi.rebuildTeam(gameId, target.teamId); setSelectedTarget(null); await refreshTargets() }}
        rollout={rollout}
        target={selectedTarget}
      />
    </PageShell>
  )
}
