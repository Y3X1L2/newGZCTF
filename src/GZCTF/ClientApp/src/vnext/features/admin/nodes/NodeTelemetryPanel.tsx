import { RefreshButton, InlineFeedback } from '../../../shared'
import type { NodeSummary } from '../api'
import { AdminSections } from '../shared/AdminSections'
import { MonitoringPanel } from '../shared/MonitoringPanel'
import { NodeHistoryChart } from './NodeHistoryChart'
import styles from './NodeTelemetryPanel.module.css'
import { formatLoad, telemetrySample } from './nodeTelemetry'
import type { useNodeMetricHistory } from './useNodeMetricHistory'

const ranges = [
  {id: '1h', label: '1 小时', ariaLabel: '近 1 小时'},
  {id: '24h', label: '24 小时', ariaLabel: '近 24 小时'},
  {id: '7d', label: '7 天', ariaLabel: '近 7 天'},
] as const

export function NodeTelemetryPanel({
  nodes,
  nodeId,
  history,
}: {
  nodes: NodeSummary[]
  nodeId?: string
  history: ReturnType<typeof useNodeMetricHistory>
}) {
  const current = telemetrySample(nodes)
  const rangesControl = (
    <AdminSections label="历史时间范围" sections={ranges} section={history.range} onChange={history.setRange} />
  )
  return (
    <MonitoringPanel title={nodeId ? '负载趋势' : '系统负载'} actions={rangesControl}>
      <div className={styles.legend} role="group" aria-label={nodeId ? '实时读数' : '节点实时平均'}>
        <span className={styles.label}>
          CPU <strong className={styles.value}>{formatLoad(current?.cpu)}</strong>
        </span>
        <span className={styles.label} data-memory>
          内存 <strong className={styles.value}>{formatLoad(current?.memory)}</strong>
        </span>
        {!current
          ? '暂无实时读数'
          : current.count < nodes.length
            ? '已采样 ' + current.count + ' / ' + nodes.length + ' 个节点'
            : null}
      </div>
      {history.error ? (
        <InlineFeedback tone="danger">
          <span>历史负载读取失败，请重试。</span>
          <RefreshButton iconOnly label="刷新趋势" size="sm" disabled={history.isValidating} onRefresh={() => history.mutate()} />
        </InlineFeedback>
      ) : history.isLoading ? (
        <p className={styles.emptyHistory} role="status">
          正在加载历史负载…
        </p>
      ) : history.data?.points.some((point) => point.cpuLoad !== null || point.memoryLoad !== null) ? (
        <NodeHistoryChart history={history.data} />
      ) : (
        <p className={styles.emptyHistory}>该时段暂无负载记录</p>
      )}
    </MonitoringPanel>
  )
}
