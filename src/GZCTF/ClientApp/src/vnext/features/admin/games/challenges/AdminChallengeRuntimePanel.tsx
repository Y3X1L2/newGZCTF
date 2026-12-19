import { ExternalLink, Play, Square } from 'lucide-react'
import { ChallengeEditDetailModel, ContainerStatus, EnvironmentType } from '@Api'
import { RefreshButton, ToolbarGroup } from '../../../../shared'
import { ActionButton, InlineFeedback } from '../../../../shared/Interaction'
import { externalEntryHref } from '../../../../shared/urls'
import { challengeEnvironmentLabel } from '../../questions/challengeOptions'
import { AdminFact } from '../../shared/AdminFact'
import table from '../../shared/AdminTable.module.css'
import { AdminEditorSection, StatusBadge } from '../../shared/AdminWorkbench'
import layout from '../../shared/EditorLayout.module.css'
import { formatAdminDate } from '../../shared/adminFormat'
import type { RuntimeOperation } from './useChallengeRuntime'

function runtimeStatus(instance: ChallengeEditDetailModel['testContainer'], operation: RuntimeOperation | null) {
  if (operation) {
    const label = operation.kind === 'create' ? '创建排队中' : '销毁排队中'
    return { label: operation.queuedAt === undefined ? '提交中' : label, tone: 'info' as const }
  }
  if (!instance) return { label: '未创建', tone: 'neutral' as const }
  const status = instance.status
  if (status === ContainerStatus.Running) return { label: '运行中', tone: 'success' as const }
  if (status === ContainerStatus.Pending) return { label: '部署中', tone: 'info' as const }
  return { label: '已销毁', tone: 'neutral' as const }
}

interface AdminChallengeRuntimePanelProps {
  challenge: ChallengeEditDetailModel
  dirty: boolean
  operation: RuntimeOperation | null
  refreshing: boolean
  draftEnvironment: EnvironmentType
  onCreate: () => Promise<void>
  onDestroy: () => Promise<void>
  onRefresh: () => Promise<unknown>
}

export function AdminChallengeRuntimePanel({
  challenge,
  dirty,
  operation,
  refreshing,
  draftEnvironment,
  onCreate,
  onDestroy,
  onRefresh,
}: AdminChallengeRuntimePanelProps) {
  const testContainer = challenge.testContainer
  const status = runtimeStatus(testContainer, operation)
  const entryHref = externalEntryHref(testContainer?.entry)

  return (
    <AdminEditorSection description="仅 Docker 题目支持创建测试实例。" title="测试实例">
      {draftEnvironment === EnvironmentType.Docker ? (
        <>
          <div className={layout.heading}>
            <ToolbarGroup>
              <StatusBadge pulse={Boolean(operation)} tone={status.tone}>
                {status.label}
              </StatusBadge>
              <span className={table.address}>
                {challengeEnvironmentLabel(challenge.environment)} · {challenge.containerImage}
              </span>
            </ToolbarGroup>
            <ToolbarGroup>
              <ActionButton
                disabled={Boolean(operation) || Boolean(testContainer) || dirty}
                icon={<Play size={16} />}
                onClick={() => onCreate()}
                tone="primary"
                type="button"
              >
                创建测试实例
              </ActionButton>
              <ActionButton
                disabled={Boolean(operation) || !testContainer}
                icon={<Square size={16} />}
                onClick={() => onDestroy()}
                tone="danger"
                type="button"
              >
                销毁实例
              </ActionButton>
              <RefreshButton label="刷新状态" disabled={refreshing} onRefresh={onRefresh} />
            </ToolbarGroup>
          </div>
          {dirty ? <InlineFeedback tone="danger">请先保存运行环境更改，再创建测试实例。</InlineFeedback> : null}
          {testContainer ? (
            <dl className={layout.facts}>
              <AdminFact label="启动时间" value={formatAdminDate(testContainer.startedAt)} />
              <AdminFact label="预计停止" value={formatAdminDate(testContainer.expectStopAt)} />
              <AdminFact
                label="访问入口"
                value={
                  entryHref ? (
                    <a className={table.entry} href={entryHref} rel="noreferrer noopener" target="_blank">
                      打开实例 <ExternalLink size={14} />
                    </a>
                  ) : (
                    '等待分配'
                  )
                }
              />
            </dl>
          ) : null}
          {operation?.ticketId ? <code className={table.address}>队列编号 {operation.ticketId}</code> : null}
        </>
      ) : draftEnvironment === EnvironmentType.WindowsVM ? (
        <InlineFeedback>
          后端尚未提供 Windows VM 管理员测试实例接口。请保存配置后，通过专用测试比赛验证选手实例流程。
        </InlineFeedback>
      ) : (
        <InlineFeedback>当前题目没有可测试的 Docker 环境。</InlineFeedback>
      )}
    </AdminEditorSection>
  )
}
