import { Link } from 'react-router'
import { Pie, PieChart } from 'recharts'
import { InlineFeedback } from '../../../shared'
import type { GlobalInstanceInventory } from '../api'
import { instanceKindLabel } from '../instances/instancePresentation'
import { SlotMeters } from '../nodes/NodeResourceUsage'
import { slotUsage } from '../nodes/nodeTelemetry'
import { MonitoringPanel } from '../shared/MonitoringPanel'
import styles from './DashboardResources.module.css'
import { activeDistribution } from './dashboardSelectors'
import type { useAdminDashboard } from './useAdminDashboard'

const fills: Record<string, string> = {
  container: 'var(--yn-track-sky)',
  vm: 'var(--yn-track-clay)',
  teamlab: 'var(--yn-track-violet)',
  pentest: 'var(--yn-track-amber)',
}

function Distribution({ inventory }: { inventory: GlobalInstanceInventory }) {
  const { total, parts, coverage } = activeDistribution(inventory)
  const slices = parts.map((part) => ({ ...part, fill: fills[part.kind] ?? 'var(--yn-color-muted)' }))
  return (
    <>
      <div className={styles.distribution}>
        <div className={styles.figure}>
          {slices.length > 1 && (
            <div className={styles.ring} aria-hidden="true">
              <PieChart width={148} height={148} accessibilityLayer={false}>
                <Pie
                  data={slices}
                  nameKey="kind"
                  dataKey="value"
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={2}
                  innerRadius={53}
                  outerRadius={69}
                  stroke="none"
                  isAnimationActive={false}
                />
              </PieChart>
            </div>
          )}
          <div className={styles.count}>
            <strong className={styles.total}>{total}</strong>活跃实例
          </div>
        </div>
        {slices.length > 0 && (
          <div className={styles.kinds}>
            {slices.map(({ kind, value }) => (
              <Link key={kind} className={styles.kind} to={'/admin/instances?type=' + encodeURIComponent(kind)}>
                {slices.length > 1 && <span className={styles.dot} data-kind={kind} />}
                {instanceKindLabel(kind)}
                {slices.length > 1 && <strong className={styles.number}>{value}</strong>}
                {slices.length > 1 && <span className={styles.percent}>{Math.round((value * 100) / total)}%</span>}
              </Link>
            ))}
          </div>
        )}
      </div>
      {coverage && <span className={styles.coverage}>{coverage}</span>}
    </>
  )
}

export function DashboardResources({ dashboard }: { dashboard: ReturnType<typeof useAdminDashboard> }) {
  const { nodes, instances } = dashboard
  return (
    <MonitoringPanel title="资源占用" route="/admin/instances" routeLabel="查看实例">
      <div className={styles.body}>
        {instances.error ? (
          <InlineFeedback tone="danger">实例读取失败，请刷新概览重试。</InlineFeedback>
        ) : instances.inventory ? (
          <Distribution inventory={instances.inventory} />
        ) : (
          <span className={styles.coverage} role="status">
            正在读取实例…
          </span>
        )}
        {!nodes.error && nodes.nodes && <SlotMeters slots={slotUsage(nodes.nodes)} />}
      </div>
    </MonitoringPanel>
  )
}
