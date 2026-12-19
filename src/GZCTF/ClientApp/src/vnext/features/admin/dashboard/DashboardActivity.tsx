import { useState } from 'react'
import { HairlineItem, HairlineList, StatusBadge } from '../../../shared'
import type { DeploymentTask } from '../api'
import { DeploymentTaskDrawer } from '../queue/DeploymentTaskDrawer'
import { deploymentProgress, deploymentStatusMeta } from '../queue/deploymentQueuePresentation'
import { useDeploymentTask } from '../queue/useDeploymentQueue'
import { formatAdminDate } from '../shared/adminFormat'
import styles from './AdminDashboardPage.module.css'

const time = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })

export function DashboardActivity({ tasks }: { tasks: DeploymentTask[] }) {
  const [selectedId, select] = useState<string | null>(null)
  const selected = tasks.find((task) => task.id === selectedId) ?? null
  const detail = useDeploymentTask(selected)
  if (!tasks.length) return <p className={styles.empty}>暂无部署任务</p>
  return (
    <>
      <HairlineList dimSiblings={false}>
        {tasks.slice(0, 4).map((task) => {
          const status = deploymentStatusMeta(task.statusKey)
          const progress = status.active ? deploymentProgress(task) : task.errorMessage
          const created = formatAdminDate(task.createdAt, false)
          return (
            <HairlineItem key={task.id} onClick={() => select(task.id)}>
              <div className={styles.event}>
                <time title={created} dateTime={new Date(task.createdAt).toISOString()} className={styles.time}>
                  {new Date(task.createdAt).toDateString() === new Date().toDateString()
                    ? time.format(task.createdAt)
                    : created.slice(5, 10)}
                </time>
                <div className={styles.description}>
                  <strong className={styles.title}>{task.requestLabel}</strong>
                  <span className={styles.meta}>
                    {[task.targetNodeName, progress || task.ownerLabel].filter(Boolean).join(' · ')}
                  </span>
                </div>
                <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
              </div>
            </HairlineItem>
          )
        })}
      </HairlineList>
      {selected && (
        <DeploymentTaskDrawer
          key={selected.id}
          task={selected}
          detail={detail.task}
          detailLoading={detail.isLoading}
          detailError={detail.error}
          onClose={() => select(null)}
        />
      )}
    </>
  )
}
