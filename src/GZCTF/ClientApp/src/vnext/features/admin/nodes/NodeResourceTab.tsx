import { useState } from 'react'
import { PopoverSelect, ToolbarGroup } from '../../../shared'
import { instanceAdminApi } from '../api'
import { InstanceDetailDrawer } from '../instances/InstanceDetailDrawer'
import { InstanceTable } from '../instances/InstanceTable'
import { instanceTypeOptions, resourceKey } from '../instances/instancePresentation'
import { AdminListState } from '../shared/AdminWorkbench'
import layout from '../shared/EditorLayout.module.css'
import { useAdminQueryState, usePageCorrection } from '../shared/useAdminQueryState'
import { useNodeResources } from './useAdminNodes'

const statuses = [
  { value: 'all', label: '全部状态' },
  { value: 'active', label: '运行中' },
  { value: 'history', label: '历史记录' },
] as const
const PAGE_SIZE = 12

export function NodeResourceTab({ nodeId, onMutated }: { nodeId: string; onMutated: () => void | Promise<void> }) {
  const query = useAdminQueryState(PAGE_SIZE)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const type = instanceTypeOptions.find((item) => item.value === query.params.get('type'))?.value ?? ''
  const status = statuses.find((item) => item.value === query.params.get('status'))?.value ?? 'all'
  const { resources, error, mutate } = useNodeResources(nodeId, {
    type: type || 'all',
    status,
    page: query.page,
    pageSize: PAGE_SIZE,
  })
  const pageCount = Math.max(1, Math.ceil((resources?.total ?? 0) / PAGE_SIZE))
  usePageCorrection(query, resources && Math.min(query.page, pageCount))
  const items = resources?.items.map((item) => ({ ...item, nodeId, nodeName: resources.nodeName })) ?? []
  const selected = items.find((item) => resourceKey(item) === selectedKey)
  return (
    <div className={layout.stack}>
      <ToolbarGroup>
        <PopoverSelect
          label="资源状态"
          shape="rounded"
          options={[...statuses]}
          value={status}
          onChange={(value) => query.update({ status: value === 'all' ? null : value })}
        />
        <PopoverSelect
          label="资源类型"
          shape="rounded"
          options={instanceTypeOptions}
          value={type}
          onChange={(type) => query.update({ type })}
        />
      </ToolbarGroup>
      <AdminListState
        name="节点资源"
        request={{ data: resources, error, mutate }}
        pagination={{ page: query.page, pageCount, onPageChange: query.setPage }}
      >
        <InstanceTable items={items} status={status} nodeOnly onSelect={setSelectedKey} />
      </AdminListState>
      {selected && (
        <InstanceDetailDrawer
          key={selectedKey}
          instance={selected}
          destroyPending={false}
          onClose={() => setSelectedKey(null)}
          onDestroy={async () => {
            await instanceAdminApi.destroy(selected)
            setSelectedKey(null)
            await Promise.all([mutate(), onMutated()])
          }}
        />
      )}
    </div>
  )
}
