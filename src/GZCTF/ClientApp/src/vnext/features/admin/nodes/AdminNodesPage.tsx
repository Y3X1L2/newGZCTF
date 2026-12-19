import { Plus } from 'lucide-react'
import { useState } from 'react'
import { NodeCapability, NodeStatus } from '@Api'
import {
  ActionButton,
  DataTable,
  FilterBar,
  PageShell,
  PopoverSelect,
  SearchInput,
  StatusBadge,
  type DataColumn,
} from '../../../shared'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import type { NodeSummary } from '../api'
import table from '../shared/AdminTable.module.css'
import { AdminListState, AdminPageHeader } from '../shared/AdminWorkbench'
import { TableIdentity } from '../shared/TableIdentity'
import { useAdminListNavigation } from '../shared/useAdminListNavigation'
import { useAdminLocalPage, useAdminQueryState } from '../shared/useAdminQueryState'
import styles from './AdminNodesPage.module.css'
import { NodeRegistrationDialog } from './NodeRegistrationDialog'
import { SlotMeters } from './NodeResourceUsage'
import { formatLoad, slotUsage, telemetrySample } from './nodeTelemetry'
import { formatHeartbeat, hasNodeCapability, nodeStatusMeta, useAdminNodes } from './useAdminNodes'

const PAGE_SIZE = 20

function capabilityText(node: NodeSummary) {
  const labels = []
  if (hasNodeCapability(node.capabilities, NodeCapability.Docker)) labels.push('Docker')
  if (hasNodeCapability(node.capabilities, NodeCapability.Kvm)) labels.push('KVM')
  return labels.length ? labels.join(' · ') : '未检测到运行能力'
}

function matchesCapability(node: NodeSummary, value: string | null) {
  if (!value) return true
  if (value === 'docker') return hasNodeCapability(node.capabilities, NodeCapability.Docker)
  if (value === 'kvm') return hasNodeCapability(node.capabilities, NodeCapability.Kvm)
  if (value === 'unschedulable') return !node.isSchedulable || node.unschedulableReasons.length > 0
  return true
}

const statusOptions = [
  { label: '全部状态', value: '' },
  ...[NodeStatus.Online, NodeStatus.Busy, NodeStatus.Error, NodeStatus.Offline, NodeStatus.Unknown].map((status) => ({
    value: String(status),
    label: nodeStatusMeta(status).label,
  })),
]
const capabilityOptions = [
  { label: '全部能力', value: '' },
  { label: 'Docker', value: 'docker' },
  { label: 'KVM', value: 'kvm' },
  { label: '不可调度', value: 'unschedulable' },
]

const columns: DataColumn<NodeSummary>[] = [
  {
    id: 'identity',
    header: '节点',
    cellClassName: table.name,
    render: (node) => <TableIdentity title={node.name} detail={capabilityText(node)} />,
  },
  {
    id: 'load',
    header: '实时负载',
    visibility: 'desktop',
    render: (node) => {
      const current = telemetrySample([node])
      return current ? (
        <div className={styles.cell}>
          CPU {formatLoad(current.cpu)}
          <span>内存 {formatLoad(current.memory)}</span>
        </div>
      ) : (
        '暂无读数'
      )
    },
  },
  {
    id: 'capacity',
    header: '槽位占用（含预留）',
    visibility: 'desktop',
    cellClassName: table.detail,
    render: (node) => (
      <div className={styles.slots}>
        <SlotMeters slots={slotUsage([node])} />
      </div>
    ),
  },
  { id: 'heartbeat', header: '最后心跳', visibility: 'wide', render: (node) => formatHeartbeat(node.lastHeartbeat) },
  {
    id: 'status',
    header: '状态',
    width: 'compact',
    render: (node) => {
      const status = nodeStatusMeta(node.status)
      return (
        <div className={styles.status}>
          <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
          {node.isSchedulable ? '参与调度' : '暂停调度'}
        </div>
      )
    },
  },
]

export function AdminNodesPage() {
  useVNextPageTitle('节点管理')
  const query = useAdminQueryState(PAGE_SIZE)
  const list = useAdminListNavigation('nodes', query.getSearch)
  const [registerOpen, setRegisterOpen] = useState(false)
  const { nodes, error, mutate } = useAdminNodes()
  const search = query.params.get('q') ?? ''
  const keyword = search.trim().toLowerCase()
  const status = statusOptions.find((o) => o.value === query.params.get('status'))?.value ?? ''
  const capability = capabilityOptions.find((o) => o.value === query.params.get('capability'))?.value ?? ''
  const filtered = nodes?.filter(
    (node) =>
      (!status || String(node.status) === status) &&
      matchesCapability(node, capability) &&
      [node.name, node.hostAddress, capabilityText(node)].some((text) => text.toLowerCase().includes(keyword))
  )
  const page = useAdminLocalPage(filtered, query, PAGE_SIZE)
  return (
    <PageShell>
      <AdminPageHeader
        title="节点管理"
        actions={
          <ActionButton icon={<Plus size={16} />} onClick={() => setRegisterOpen(true)} tone="primary">
            添加节点
          </ActionButton>
        }
      />
      <FilterBar layout="search">
        <SearchInput
          label="搜索节点"
          placeholder="搜索节点名称、地址或能力"
          shape="rounded"
          value={search}
          onValueChange={(q) => query.update({ q }, { replace: true })}
        />
        <PopoverSelect
          label="节点状态"
          shape="rounded"
          options={statusOptions}
          value={status}
          onChange={(status) => query.update({ status })}
        />
        <PopoverSelect
          label="运行能力"
          shape="rounded"
          options={capabilityOptions}
          value={capability}
          onChange={(capability) => query.update({ capability })}
        />
      </FilterBar>
      <AdminListState
        name="节点"
        request={{ data: nodes, error, mutate }}
        pagination={{ page: page.page, pageCount: page.pageCount, onPageChange: query.setPage }}
      >
        <DataTable
          caption="运行节点列表"
          columns={columns}
          rows={page.rows}
          rowKey={(node) => node.id}
          rowRef={node => list.rowRef(node.id)}
          onRowClick={node => list.open('/admin/nodes/' + encodeURIComponent(node.id), node.id)}
          emptyTitle="没有符合条件的节点"
          emptyDescription="调整名称、状态或能力筛选后重试。"
        />
      </AdminListState>
      <NodeRegistrationDialog
        onClose={() => setRegisterOpen(false)}
        onCompleted={async () => {
          await mutate()
        }}
        open={registerOpen}
      />
    </PageShell>
  )
}
