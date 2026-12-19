import { useNavigate } from 'react-router'
import { DataTable, ResourceMeter, StatusBadge, type DataColumn } from '../../../shared'
import type { NodeSummary } from '../api'
import { formatLoad, slotDetail } from '../nodes/nodeTelemetry'
import { nodeStatusMeta } from '../nodes/useAdminNodes'
import styles from './AdminDashboardPage.module.css'
import { comparisonRows } from './dashboardSelectors'

type Row = ReturnType<typeof comparisonRows>[number]

function loadColumn(key: 'cpuLoad' | 'memoryLoad', label: string): DataColumn<Row> {
  return {
    id: key,
    header: label,
    cellClassName: styles.load,
    render: ({ node, fresh }) =>
      fresh ? (
        <ResourceMeter
          inline
          label={label}
          tone={key === 'cpuLoad' ? 'sky' : 'clay'}
          value={node[key] * 100}
          max={100}
          detail={formatLoad(node[key] * 100)}
        />
      ) : (
        '—'
      ),
  }
}

const columns: DataColumn<Row>[] = [
  { id: 'node', header: '节点', render: ({ node }) => <strong className={styles.name}>{node.name}</strong> },
  loadColumn('cpuLoad', 'CPU'),
  loadColumn('memoryLoad', '内存'),
  {
    id: 'docker',
    header: 'Docker 槽位',
    visibility: 'desktop',
    render: ({ docker }) => (docker ? slotDetail(docker) : '—'),
  },
  { id: 'vm', header: 'VM 槽位', visibility: 'desktop', render: ({ vm }) => (vm ? slotDetail(vm) : '—') },
  {
    id: 'status',
    header: '状态',
    align: 'right',
    width: 'compact',
    render: ({ node, fresh }) => {
      const status = nodeStatusMeta(node.status)
      if (status.tone === 'success' && !fresh) return <StatusBadge tone="warning">缺少读数</StatusBadge>
      if (fresh && !node.isSchedulable) return <StatusBadge>暂停调度</StatusBadge>
      return <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
    },
  },
]

export function DashboardNodes({ nodes }: { nodes: NodeSummary[] }) {
  const navigate = useNavigate()
  if (!nodes.length) return <p className={styles.empty}>暂无注册节点</p>
  return (
    <DataTable
      caption="节点负载与容量"
      rows={comparisonRows(nodes)}
      columns={columns}
      rowKey={(row) => row.node.id}
      onRowClick={({ node }) => navigate('/admin/nodes/' + encodeURIComponent(node.id))}
    />
  )
}
