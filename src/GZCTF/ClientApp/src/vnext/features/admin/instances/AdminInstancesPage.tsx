import { useState } from 'react'
import {
  ActionButton,
  RefreshButton,
  DataState,
  FilterBar,
  InlineFeedback,
  PageShell,
  PopoverSelect,
  SearchInput,
} from '../../../shared'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { useAdminNodes } from '../nodes/useAdminNodes'
import { AdminSections } from '../shared/AdminSections'
import { AdminListState, AdminPageHeader } from '../shared/AdminWorkbench'
import { useAdminLocalPage, useAdminQueryState } from '../shared/useAdminQueryState'
import { InstanceDetailDrawer } from './InstanceDetailDrawer'
import { InstanceTable } from './InstanceTable'
import { instanceNeedsAttention, instanceTypeOptions, matchesInstance, resourceKey } from './instancePresentation'
import { useAdminInstances } from './useAdminInstances'
import { useInstanceRemoval } from './useInstanceRemoval'

const sections = [
  { id: 'active', label: '运行中' },
  { id: 'history', label: '历史记录' },
] as const
export function AdminInstancesPage() {
  useVNextPageTitle('运行实例')
  const query = useAdminQueryState()
  const history = query.params.get('status') === 'history'
  const attention = !history && query.params.get('attention') === '1'
  const nodeId = query.params.get('node') || undefined
  const type = instanceTypeOptions.find((item) => item.value === query.params.get('type'))?.value ?? ''
  const search = query.params.get('q') ?? ''
  const keyword = search.trim().toLowerCase()
  const nodes = useAdminNodes()
  const request = useAdminInstances(nodes.nodes, nodes.error, { status: history ? 'history' : 'active', nodeId })
  const { inventory } = request
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const items = inventory?.items
  const selected = items?.find((item) => resourceKey(item) === selectedKey)
  const page = useAdminLocalPage(
    items?.filter((item) => (!attention || instanceNeedsAttention(item)) && matchesInstance(item, keyword, type)),
    query,
    20
  )
  const legacy = inventory?.source === 'legacy-containers'
  const nodeOptions = (nodes.nodes ?? []).map((node) => ({ value: node.id, label: node.name }))
  const missingNode = nodeId && nodes.nodes && !nodes.nodes.some((node) => node.id === nodeId)

  function refresh() {
    return Promise.all([nodes.mutate(), request.mutate()])
  }
  const { isPending, remove } = useInstanceRemoval(history ? undefined : inventory, refresh)

  return (
    <PageShell>
      <AdminPageHeader
        title="运行实例"
        actions={
          <>
            <AdminSections
              label="实例状态范围"
              sections={sections}
              section={history ? 'history' : 'active'}
              onChange={(status) => query.update({ attention: null, status: status === 'active' ? null : status })}
            />
            <RefreshButton label="刷新资源" onRefresh={refresh} />
          </>
        }
      />
      <FilterBar layout="search">
        <SearchInput
          shape="rounded"
          label="搜索运行实例"
          placeholder="搜索实例、所有者、节点或入口"
          value={search}
          onValueChange={(q) => query.update({ q }, { replace: true })}
        />
        <PopoverSelect
          label="实例类型"
          shape="rounded"
          value={type}
          options={instanceTypeOptions}
          onChange={(type) => query.update({ type })}
        />
        <PopoverSelect
          label="所属节点"
          shape="rounded"
          value={nodeId ?? ''}
          options={[{ value: '', label: history ? '请选择节点' : '全部节点' }, ...nodeOptions]}
          onChange={(node) => query.update({ node })}
        />
      </FilterBar>
      {attention && (
        <InlineFeedback>
          仅显示异常或超过预计停止时间仍在运行的实例。
          <ActionButton tone="ghost" size="sm" onClick={() => query.update({ attention: null })}>
            查看全部
          </ActionButton>
        </InlineFeedback>
      )}
      {legacy && <InlineFeedback>节点资源不可用，当前仅显示传统比赛容器，无法按节点区分。</InlineFeedback>}
      {!!inventory?.failures.length && (
        <InlineFeedback tone="danger">
          部分节点读取失败，列表未包含{inventory.failures.map((f) => f.nodeName).join('、')}。
        </InlineFeedback>
      )}
      {history && !nodeId && !nodes.error ? (
        <DataState title="选择节点查看历史" description="在所属节点中选择要查看的节点。" />
      ) : missingNode ? (
        <DataState
          title="所选节点不可用"
          description="请重新选择节点。"
          action={<ActionButton onClick={() => query.update({ node: null })}>清除节点筛选</ActionButton>}
        />
      ) : (
        <AdminListState
          name="运行实例"
          request={{
            data: inventory,
            error: request.error,
            mutate: refresh,
          }}
          pagination={{ page: page.page, pageCount: page.pageCount, onPageChange: query.setPage }}
        >
          <InstanceTable
            items={page.rows}
            status={history ? 'history' : 'active'}
            isPending={history ? undefined : isPending}
            onSelect={setSelectedKey}
          />
        </AdminListState>
      )}
      {selected && (
        <InstanceDetailDrawer
          key={resourceKey(selected)}
          instance={selected}
          destroyPending={!history && isPending(selected)}
          onClose={() => setSelectedKey(null)}
          onDestroy={history ? undefined : () => remove(selected)}
        />
      )}
    </PageShell>
  )
}
