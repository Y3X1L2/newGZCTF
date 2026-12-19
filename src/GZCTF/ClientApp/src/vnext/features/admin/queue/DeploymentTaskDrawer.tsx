import { ExternalLink, XCircle } from 'lucide-react'
import { useState } from 'react'
import {
  ActionButton,
  ActionLink,
  DetailDrawer,
  EditorSection,
  InlineFeedback,
  StatusBadge,
  ToolbarGroup,
} from '../../../shared'
import type { DeploymentTask, DeploymentTaskDetail } from '../api'
import { AdminFact } from '../shared/AdminFact'
import layout from '../shared/EditorLayout.module.css'
import {
  deploymentSlotsLabel,
  deploymentStageLabel,
  deploymentStatusMeta,
  formatAdminDate,
  formatDeploymentDuration,
} from './deploymentQueuePresentation'

export function DeploymentTaskDrawer({
  task,
  detail,
  detailError,
  detailLoading,
  cancelPending,
  onClose,
  onCancel,
}: {
  task: DeploymentTask
  detail?: DeploymentTaskDetail
  detailError?: unknown
  detailLoading: boolean
  cancelPending?: boolean
  onClose: () => void
  onCancel?: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const status = deploymentStatusMeta(task.statusKey)
  const startedAt = task.startedAt ?? detail?.startedAt
  const completedAt = task.completedAt ?? detail?.completedAt
  const waiting = status.active && startedAt == null
  const ranked = waiting && task.queuePosition > 0
  const duration = formatDeploymentDuration({ ...task, startedAt: startedAt ?? null, completedAt: completedAt ?? null })
  const correlationId = task.correlationId || detail?.correlationId
  const error = task.errorMessage || detail?.errorMessage
  const node = task.targetNodeName || detail?.targetNodeName || task.targetNodeLabel
  const result = detail?.resultHost
    ? detail.resultHost + (detail.resultPort ? ':' + detail.resultPort : '')
    : task.result
  const stageCode = task.stage ?? detail?.stage
  const stage = deploymentStageLabel(stageCode, task.stageMessage)
  const resource = task.challengeLabel || detail?.resourceDisplayName
  const hasSlots = task.dockerSlots > 0 || task.vmSlots > 0
  return (
    <DetailDrawer
      open
      title={task.requestLabel}
      onClose={onClose}
      footer={
        status.active && onCancel && (
          <ActionButton disabled={cancelPending} icon={<XCircle size={16} />} onClick={onCancel} tone="danger">
            {cancelPending ? '取消确认中' : '取消任务'}
          </ActionButton>
        )
      }
    >
      <div className={layout.stack}>
        <EditorSection
          title={ranked ? `排队第 ${task.queuePosition} 位` : status.active ? stage : '执行结果'}
          actions={
            <StatusBadge pulse={status.active} tone={status.tone}>
              {status.label}
            </StatusBadge>
          }
        >
          {error && <InlineFeedback tone="danger">{error}</InlineFeedback>}
          {task.stageMessage &&
            (!status.active || (ranked && !stageCode) || task.stageMessage !== stage) &&
            task.stageMessage !== error && <InlineFeedback>{task.stageMessage}</InlineFeedback>}
          <dl className={layout.facts}>
            <AdminFact label={waiting ? '已等待' : startedAt != null ? '执行耗时' : '总耗时'} value={duration} />
            <AdminFact label="目标节点" value={node} />
            {ranked && stageCode != null && stageCode !== 0 && <AdminFact label="当前阶段" value={stage} />}
            {status.active && <AdminFact label="阻塞原因" value={task.blockedReasonCode} wide />}
            <AdminFact label="所有者" value={task.ownerLabel || detail?.subjectDisplayName} />
            <AdminFact label="资源需求" value={hasSlots ? deploymentSlotsLabel(task) : task.typeLabel} />
            <AdminFact label="所属赛事" value={task.gameLabel} />
            {resource && !task.requestLabel.includes(resource) && <AdminFact label="业务资源" value={resource} />}
            {task.image && task.image !== resource && <AdminFact label="镜像" value={task.image} wide />}
            <AdminFact label="执行结果地址" value={result} wide />
            <AdminFact label="创建时间" value={formatAdminDate(task.createdAt)} />
            {startedAt != null && <AdminFact label="开始时间" value={formatAdminDate(startedAt)} />}
            {completedAt != null && <AdminFact label="完成时间" value={formatAdminDate(completedAt)} />}
            {!status.active && detail?.retryable != null && (
              <AdminFact label="可重试" value={detail.retryable ? '是' : '否'} />
            )}
          </dl>
        </EditorSection>
        {detailLoading && (
          <span role="status" className={layout.note}>
            正在读取任务详情…
          </span>
        )}
        {detailError ? <InlineFeedback tone="danger">详情读取失败，当前显示列表中的任务信息。</InlineFeedback> : null}
        <ToolbarGroup>
          <ActionButton size="sm" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? '收起技术信息' : '技术信息'}
          </ActionButton>
          {correlationId && (
            <ActionLink size="sm" to={'/admin/logs?correlationId=' + encodeURIComponent(correlationId)}>
              查看关联日志 <ExternalLink size={14} />
            </ActionLink>
          )}
        </ToolbarGroup>
        {expanded && (
          <dl className={layout.facts}>
            <AdminFact label="任务 ID" value={task.id} wide />
            {correlationId !== task.id && <AdminFact label="关联 ID" value={correlationId} wide />}
            <AdminFact label="资源类型" value={task.typeLabel} />
            <AdminFact label="操作" value={task.actionLabel} />
            <AdminFact label="错误分类" value={detail?.errorCategory} />
            <AdminFact label="错误代码" value={detail?.errorCode} />
          </dl>
        )}
      </div>
    </DetailDrawer>
  )
}
