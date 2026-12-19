import { DataTable, type DataColumn } from '../../../shared'
import type { GlobalInstanceItem } from '../api'
import styles from '../shared/AdminTable.module.css'
import { NodeResourceEntry } from '../shared/NodeResourceEntry'
import { TableDate, TableText } from '../shared/TableCells'
import { TableIdentity } from '../shared/TableIdentity'
import { InstanceStatus } from './InstanceDetailDrawer'
import { instanceKindLabel, instanceOwnerLabel, resourceKey } from './instancePresentation'

export function InstanceTable({
  items,
  status,
  nodeOnly = false,
  isPending,
  onSelect,
}: {
  items: GlobalInstanceItem[]
  status: 'active' | 'history' | 'all'
  nodeOnly?: boolean
  isPending?: (item: GlobalInstanceItem) => boolean
  onSelect: (key: string) => void
}) {
  const columns: DataColumn<GlobalInstanceItem>[] = [
    {
      id: 'name',
      header: '实例',
      cellClassName: styles.name,
      render: (item) => (
        <TableIdentity title={item.name} detail={'#' + item.id + ' · ' + instanceKindLabel(item.kind)} />
      ),
    },
    {
      id: 'owner',
      header: '所有者',
      visibility: 'desktop',
      render: (item) => <TableText value={instanceOwnerLabel(item)} />,
    },
    {
      id: 'node',
      header: '所属节点',
      visibility: 'tablet',
      render: (item) => <TableText value={item.nodeName} />,
    },
    {
      id: 'start',
      header: '开始时间',
      visibility: 'wide',
      render: (item) => <TableDate value={item.startedAt} />,
    },
    {
      id: 'time',
      header: status === 'all' ? '到期 / 停止时间' : status === 'history' ? '停止时间' : '到期时间',
      visibility: 'desktop',
      render: (item) => <TableDate value={item.isActive ? item.expectedStopAt : item.stoppedAt} />,
    },
    {
      id: 'status',
      header: '状态',
      width: 'compact',
      render: (item) => <InstanceStatus instance={item} pending={isPending?.(item) ?? false} />,
    },
  ]
  if (items.some((item) => item.isActive && (item.entry || item.ip))) {
    columns.push({
      id: 'entry',
      header: '入口',
      width: 'compact',
      visibility: 'wide',
      render: (item) => <NodeResourceEntry resource={item} />,
    })
  }

  return (
    <DataTable
      caption={nodeOnly ? '节点运行资源' : '全域运行实例'}
      columns={nodeOnly ? columns.filter((c) => c.id !== 'node') : columns}
      rows={items}
      rowKey={resourceKey}
      emptyTitle="没有符合条件的运行实例"
      emptyDescription={nodeOnly ? '切换资源类型或状态后重试。' : '调整类型、节点或关键词后重试。'}
      onRowClick={(item) => onSelect(resourceKey(item))}
    />
  )
}
