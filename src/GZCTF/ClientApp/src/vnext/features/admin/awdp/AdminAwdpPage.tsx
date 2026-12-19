import { Play, Square } from 'lucide-react'
import { useState } from 'react'
import { useOutletContext } from 'react-router'
import { ActionButton, DataState, PageShell, FilterBar, RefreshButton, InlineFeedback, PopoverSelect, StatusBadge, ToolbarGroup, VNextConfirmDialog } from '../../../shared'
import { errorMessage } from '../../../shared/errors'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { phaseMeta } from '../../awdp/awdpDomain'
import type { GameAdminOutletContext } from '../games/GameAdminShell'
import { hasGameSection } from '../games/gameSections'
import { AdminPageHeader } from '../shared/AdminWorkbench'
import { AdminSections } from '../shared/AdminSections'
import layout from '../shared/EditorLayout.module.css'
import { AwdpRecordTable } from './AwdpRecordTable'
import { AwdpScoreboardPanel } from './AwdpAuditPanels'
import { AwdpRuntimePanel } from './AwdpRuntimePanel'
import { AwdpServicePanel } from './AwdpServicePanel'
import { awdpServiceWarnings } from './awdpServiceForm'
import { awdpTabs, recordFilters, useAdminAwdpController } from './useAdminAwdpController'

export function AdminAwdpPage() {
  const { game } = useOutletContext<GameAdminOutletContext>()
  const id = hasGameSection(game.gameType, 'awdp') ? game.id ?? 0 : 0
  const controller = useAdminAwdpController(id)
  const { status, current, section, select, running, operation, feedback } = controller
  const [action, setAction] = useState<'start' | 'stop' | null>(null)
  useVNextPageTitle(game.title + ' · AWDP 服务')
  if (!id) return <DataState title="当前赛制不使用 AWDP 服务" />
  if (status.isLoading) return <DataState loading title="正在读取轮次" />

  const phase = phaseMeta(status.data?.status ?? null)
  const services = controller.services.data
  const ready = services?.length && services.every(service => !awdpServiceWarnings(service).length)
  const locked = Boolean(status.error || !status.data || current.error)
  const { records, recordFilter } = controller
  return (
    <PageShell>
      <AdminPageHeader title="AWDP 服务" actions={<ToolbarGroup>
        {status.data && <StatusBadge tone={phase.tone}>
          {status.data.currentRound ? '第 ' + status.data.currentRound + ' 轮 · ' : ''}{phase.label}
        </StatusBadge>}
        <RefreshButton iconOnly disabled={controller.refreshing} onRefresh={controller.refresh} />
      </ToolbarGroup>} />
      <FilterBar>
        <AdminSections label="AWDP 分区" section={section} sections={awdpTabs} onChange={select} />
        {recordFilter && <PopoverSelect label="记录类型" shape="rounded" value={recordFilter}
          options={recordFilters} onChange={controller.selectRecord} />}
      </FilterBar>
      {Boolean(status.error) && <InlineFeedback tone="danger">轮次状态读取失败，请刷新后再操作。</InlineFeedback>}
      {feedback && <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback>}
      {Boolean(current.error) && <InlineFeedback tone="danger">{errorMessage(current.error, '当前分区读取失败。')}
        {!recordFilter && current.data && ' 当前显示上次读取的数据。'} <ActionButton size="sm" onClick={controller.refresh}>重试</ActionButton>
      </InlineFeedback>}
      {current.isLoading && <DataState loading title="正在读取当前分区" />}
      {section === 'services' && services && <AwdpServicePanel services={services}
        operation={operation} onSave={controller.saveService} onDelete={controller.deleteService}
        locked={locked || running} failure={feedback?.tone === 'danger' ? feedback.message : undefined} />}
      {section === 'services' && !running && services && <FilterBar>
        <span className={layout.note}>{ready ? '启动后将为已通过审核的队伍部署服务。' : '请先创建服务并补齐验证配置。'}</span>
        <ActionButton disabled={locked || !!operation || !ready} icon={<Play size={15} />} onClick={() => setAction('start')}>开始 AWDP</ActionButton>
      </FilterBar>}
      {section === 'runtime' && <>
        <FilterBar>
          <span className={layout.note}>{controller.monitorState === 'connected' ? '实时更新' : '每 30 秒自动刷新'}</span>
          {running && <ActionButton disabled={!!operation || !!status.error} tone="danger" size="sm"
            icon={<Square size={14} />} onClick={() => setAction('stop')}>停止当前轮次</ActionButton>}
        </FilterBar>
        {controller.runtime.data && <AwdpRuntimePanel instances={controller.runtime.data}
          disabled={locked || !!operation || !running} onAction={controller.runInstanceAction} />}
      </>}
      {recordFilter && records.data && <>
        <AwdpRecordTable filter={recordFilter} patches={records.data.patches} attacks={records.data.attacks} />
        {records.hasMore && <ToolbarGroup><ActionButton disabled={records.isValidating}
          onClick={records.loadMore}>加载更多</ActionButton></ToolbarGroup>}
      </>}
      {section === 'scoreboard' && controller.scoreboard.data && <AwdpScoreboardPanel scoreboard={controller.scoreboard.data} />}
      <VNextConfirmDialog title={action === 'start' ? '开始 AWDP？' : '停止当前轮次？'}
        confirmationText={action === 'start' ? game.title : undefined}
        message={action === 'start' ? '请确认服务配置和节点容量。已通过审核的队伍将获得服务实例。' : '当前轮次将结束，比赛实例将被清理。'}
        confirmLabel={action === 'start' ? '确认开始' : '确认停止'} open={Boolean(action)} onClose={() => setAction(null)}
        onConfirm={async () => {
          if (status.error || (action === 'start' ? running || !ready : !running)) return false
          const ok = await controller.setRunning(action === 'start')
          setAction(null)
          if (ok) select('runtime')
          return ok
        }} />
    </PageShell>
  )
}
