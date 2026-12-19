import { Monitor, Play, Server, Trash2 } from 'lucide-react'
import { ContainerEntryStatus } from '@Api'
import { ActionButton, RefreshButton } from '../../shared/Interaction'
import activity from './InstanceActivity.module.css'
import styles from './InstanceControl.module.css'
import type { InstancePanelProps, RuntimeInstanceController } from './types'

function waitingMessage({ phase, vmStatus, entryStatus, closeTime }: RuntimeInstanceController, practice: boolean) {
  if (vmStatus?.stageMessage) return vmStatus.stageMessage
  if (phase === 'queued') return '等待调度资源'
  if (practice && (entryStatus === ContainerEntryStatus.Pending || closeTime != null)) return '正在准备访问入口'
  return '正在准备运行环境'
}

function WaitingStatus({ controller, presentation }: InstancePanelProps) {
  const practice = presentation === 'practice'
  const queue = controller.vmStatus?.queue
  const { queuePosition, peopleAhead, targetNodeName } = queue ?? {}
  const info: string[] = []
  if (queuePosition) info.push('队列位置 ' + queuePosition)
  if (practice && (peopleAhead ?? 0) > 0) info.push('前方 ' + peopleAhead + ' 人')
  if (!practice && targetNodeName) info.push('目标节点 ' + targetNodeName)
  return (
    <>
      <div className={styles.stageSummary} role="status">
        {!practice && (
          <span aria-hidden className={styles.stageMark}>
            <span className={activity.queueSignal}>
              <i className={activity.queueBar} />
              <i className={activity.queueBar} />
              <i className={activity.queueBar} />
            </span>
          </span>
        )}
        <div className={styles.stageCopy}>
          <strong className={styles.stageTitle}>{waitingMessage(controller, practice)}</strong>
          {info.length > 0 && (
            <span className={styles.queueMeta}>
              {info.map((text) => (
                <span key={text}>{text}</span>
              ))}
            </span>
          )}
        </div>
      </div>
      {practice && <div className={activity.loadingTrack} aria-hidden />}
    </>
  )
}

function startLabel(practice: boolean, retry: boolean) {
  if (practice) return retry ? '重新开启' : '开启靶机'
  return retry ? '重新创建' : '创建实例'
}

export function InstanceSetup({ controller, presentation }: InstancePanelProps) {
  const { phase, kind, busy, entryStatus, closeTime, error } = controller
  const practice = presentation === 'practice'
  const waiting = phase === 'queued' || phase === 'provisioning'
  const retry = phase === 'failed' || (practice && Boolean(error))
  // 有租期的失败实例仍占用资源，只允许刷新或销毁。
  const failedEntry =
    closeTime != null && (entryStatus === ContainerEntryStatus.Error || (practice && phase === 'failed'))
  const canCreate = !waiting && !failedEntry
  const canRefresh = waiting || failedEntry || (practice && Boolean(error))

  return (
    <div className={styles.stagePanel}>
      {waiting && <WaitingStatus controller={controller} presentation={presentation} />}
      {!waiting && !practice && (
        <div className={styles.stageSummary}>
          <span aria-hidden className={styles.stageMark}>
            {kind === 'windows' ? <Monitor size={19} /> : <Server size={19} />}
          </span>
          <strong className={styles.stageTitle}>{retry ? '实例未能就绪' : '当前没有运行实例'}</strong>
        </div>
      )}
      <div className={styles.actions}>
        {canCreate && (
          <ActionButton
            disabled={busy}
            icon={<Play size={15} />}
            onClick={controller.create}
            shape="pill"
            tone={presentation === 'workbench' || practice ? 'secondary' : 'primary'}
            type="button"
          >
            {startLabel(practice, retry)}
          </ActionButton>
        )}
        {canRefresh && (
          <RefreshButton label="刷新状态" shape="pill" onRefresh={controller.refresh} />
        )}
        {!waiting && failedEntry && (
          <ActionButton
            disabled={busy}
            icon={<Trash2 size={15} />}
            onClick={controller.destroy}
            shape="pill"
            tone="danger"
            type="button"
          >
            销毁实例
          </ActionButton>
        )}
      </div>
    </div>
  )
}
