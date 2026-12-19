import type { ReactNode } from 'react'
import { RefreshButton, ActionLink, HairlineItem, HairlineList, InlineFeedback, PageShell } from '../../../shared'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { NodeTelemetryPanel } from '../nodes/NodeTelemetryPanel'
import { AdminPageHeader } from '../shared/AdminWorkbench'
import { MonitoringPanel, MonitoringRow } from '../shared/MonitoringPanel'
import styles from './AdminDashboardPage.module.css'
import { DashboardActivity } from './DashboardActivity'
import { DashboardNodes } from './DashboardNodes'
import { DashboardResources } from './DashboardResources'
import { DashboardSectionBoundary } from './DashboardSectionBoundary'
import { dashboardAlerts } from './dashboardSelectors'
import { useAdminDashboard } from './useAdminDashboard'

function DashboardData({
  name,
  request,
  children,
}: {
  name: string
  request: { isLoading: boolean; error: unknown }
  children: ReactNode
}) {
  return (
    <DashboardSectionBoundary name={name}>
      {request.error ? (
        <InlineFeedback tone="danger">{name}读取失败，请刷新概览重试。</InlineFeedback>
      ) : request.isLoading ? (
        <p className={styles.empty} role="status">
          正在读取{name}…
        </p>
      ) : (
        children
      )}
    </DashboardSectionBoundary>
  )
}

export function AdminDashboardPage() {
  useVNextPageTitle('运行概览')
  const dashboard = useAdminDashboard()
  const { nodes, history, instances, images, queue } = dashboard
  const available = nodes.error ? [] : (nodes.nodes ?? [])
  const recent = queue.error ? [] : (queue.queue?.items ?? [])
  const alerts = dashboardAlerts(available, images.error ? [] : (images.images ?? []), instances.inventory, recent)
  const activity = (
    <MonitoringPanel title="最近部署" route="/admin/queue" routeLabel="查看队列">
      <DashboardData name="部署任务" request={queue}>
        <DashboardActivity tasks={recent} />
      </DashboardData>
    </MonitoringPanel>
  )
  return (
    <PageShell className={styles.page} gap="none">
      <AdminPageHeader
        title="运行概览"
        actions={
          <>
            <ActionLink tone="ghost" to="/admin/logs?level=Error">
              查看日志
            </ActionLink>
            <RefreshButton label="刷新概览" onRefresh={dashboard.refresh} />
          </>
        }
      />
      <div className={styles.content}>
        <MonitoringRow>
          <DashboardSectionBoundary name="资源占用">
            <DashboardResources dashboard={dashboard} />
          </DashboardSectionBoundary>
          <DashboardSectionBoundary name="系统负载">
            <NodeTelemetryPanel nodes={available} history={history} />
          </DashboardSectionBoundary>
        </MonitoringRow>
        <MonitoringPanel title="节点负载与容量" route="/admin/nodes" routeLabel="管理节点">
          <DashboardData name="节点" request={nodes}>
            <DashboardNodes nodes={available} />
          </DashboardData>
        </MonitoringPanel>
        {alerts.length || images.error ? (
          <MonitoringRow>
            <MonitoringPanel title="需要处理">
              {images.error && <InlineFeedback tone="danger">镜像读取失败，请刷新概览重试。</InlineFeedback>}
              <HairlineList dimSiblings={false}>
                {alerts.map((item) => (
                  <HairlineItem
                    key={item.label}
                    to={item.to}
                    title={
                      <span className={styles.title}>
                        {item.label}
                        <strong className={styles.count}>{item.count}</strong>
                      </span>
                    }
                    meta={<span className={styles.meta}>{item.detail}</span>}
                  />
                ))}
              </HairlineList>
            </MonitoringPanel>
            {activity}
          </MonitoringRow>
        ) : (
          activity
        )}
      </div>
    </PageShell>
  )
}
