import { useEffect, useState } from 'react'
import {
  ActionButton,
  RefreshButton,
  CursorPaginationBar,
  DataState,
  DataTable,
  FilterBar,
  InlineFeedback,
  PageShell,
  PaginationBar,
  PopoverSelect,
  SearchInput,
  StatusBadge,
  VNextConfirmDialog,
  type DataColumn,
} from '../../../shared'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { deploymentQueueAdminApi, type DeploymentTask } from '../api'
import table from '../shared/AdminTable.module.css'
import { AdminPageHeader } from '../shared/AdminWorkbench'
import { TableText } from '../shared/TableCells'
import { TableIdentity } from '../shared/TableIdentity'
import { useAdminCursorState } from '../shared/useAdminCursorState'
import { useAdminQueryState } from '../shared/useAdminQueryState'
import { DeploymentTaskDrawer } from './DeploymentTaskDrawer'
import {
  activeDeploymentStatuses,
  deploymentProgress,
  statusOptions,
  deploymentStatusMeta,
  formatDeploymentDuration,
} from './deploymentQueuePresentation'
import { useDeploymentQueue, useDeploymentTask } from './useDeploymentQueue'

const PAGE_SIZE = 20

export function AdminQueuePage() {
  useVNextPageTitle('部署队列')
  const queryState = useAdminQueryState(PAGE_SIZE)
  const statusFilter =
    statusOptions.find((item) => item.value === queryState.params.get('status')?.toLowerCase())?.value ?? ''
  const cursorState = useAdminCursorState(statusFilter)
  const query = queryState.params.get('q') ?? ''
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [cancelTarget, setCancelTarget] = useState<DeploymentTask | null>(null)
  const [cancelPendingIds, setCancelPendingIds] = useState<Set<string>>(() => new Set())
  const [failure, setFailure] = useState<string | null>(null)
  const queueRequest = useDeploymentQueue({
    status: statusFilter || undefined,
    page: queryState.page,
    pageSize: PAGE_SIZE,
    cursor: cursorState.cursor,
  })
  const tasks = queueRequest.queue?.items ?? []
  const selected = tasks.find((task) => task.id === selectedId) ?? null
  const detailRequest = useDeploymentTask(selected)

  useEffect(() => {
    if (!queueRequest.queue) return
    setCancelPendingIds((current) => {
      const next = new Set(
        [...current].filter((id) => {
          const task = queueRequest.queue?.items.find((item) => item.id === id)
          return !task || activeDeploymentStatuses.has(task.statusKey.toLowerCase())
        })
      )
      if (next.size === current.size && [...next].every((id) => current.has(id))) return current
      return next
    })
  }, [queueRequest.queue])

  const keyword = query.trim().toLowerCase()
  const visible = tasks.filter(
    (task) =>
      !keyword ||
      [
        task.id,
        task.requestLabel,
        task.ownerLabel,
        task.gameLabel,
        task.challengeLabel,
        task.image,
        task.targetNodeLabel,
      ].some((value) => value?.toLowerCase().includes(keyword))
  )

  const columns: DataColumn<DeploymentTask>[] = [
    {
      id: 'request',
      header: '部署任务',
      cellClassName: table.name,
      render: (task) => (
        <TableIdentity
          title={task.requestLabel}
          detail={[task.ownerLabel, task.typeLabel].filter(Boolean).join(' · ')}
        />
      ),
    },
    {
      id: 'node',
      header: '目标节点',
      visibility: 'desktop',
      cellClassName: table.detail,
      render: (task) => <TableText value={task.targetNodeLabel} />,
    },
    {
      id: 'progress',
      header: '当前进度 / 结果',
      visibility: 'tablet',
      render: (task) => <TableText value={deploymentProgress(task)} />,
    },
    {
      id: 'duration',
      header: '耗时',
      visibility: 'desktop',
      render: (task) => formatDeploymentDuration(task) ?? '—',
    },
    {
      id: 'status',
      header: '状态',
      width: 'compact',
      render: (task) => {
        const meta = deploymentStatusMeta(task.statusKey)
        const cancelling = cancelPendingIds.has(task.id) && meta.active
        return (
          <StatusBadge pulse={meta.active} tone={cancelling ? 'warning' : meta.tone}>
            {cancelling ? '取消确认中' : meta.label}
          </StatusBadge>
        )
      },
    },
  ]

  const cancel = async () => {
    if (!cancelTarget) return false
    setFailure(null)
    setCancelPendingIds((current) => new Set(current).add(cancelTarget.id))
    try {
      await deploymentQueueAdminApi.cancel(cancelTarget.id)
      await queueRequest.mutate()
      return true
    } catch (error) {
      setCancelPendingIds((current) => {
        const next = new Set(current)
        next.delete(cancelTarget.id)
        return next
      })
      setFailure(error instanceof Error ? error.message : '部署任务取消失败。')
      return false
    }
  }

  const numberPageCount = Math.max(1, Math.ceil((queueRequest.queue?.total ?? 0) / PAGE_SIZE))
  const numberPage = Math.min(queryState.page, numberPageCount)

  return (
    <PageShell>
      <AdminPageHeader
        actions={
          <RefreshButton label="刷新状态" onRefresh={() => queueRequest.mutate()} />
        }
        title="部署队列"
      />

      <FilterBar layout="search">
        <SearchInput
          shape="rounded"
          label="搜索当前页部署任务"
          placeholder="搜索当前页任务、所有者、节点或镜像"
          value={query}
          onValueChange={(q) => queryState.update({ q }, { replace: true, resetPage: false })}
        />
        <PopoverSelect
          shape="rounded"
          label="部署状态"
          options={statusOptions}
          value={statusFilter}
          onChange={(status) => {
            cursorState.reset()
            queryState.update({ status })
          }}
        />
      </FilterBar>

      {failure ? <InlineFeedback tone="danger">{failure}</InlineFeedback> : null}

      {queueRequest.isLoading ? (
        <DataState description="正在读取部署请求和节点调度状态。" loading title="部署队列加载中" />
      ) : queueRequest.error ? (
        <DataState
          error={queueRequest.error}
          title="部署队列加载失败"
          action={<ActionButton onClick={() => queueRequest.mutate()}>重试</ActionButton>}
        />
      ) : (
        <>
          <DataTable
            caption="部署任务列表"
            columns={columns}
            emptyDescription="调整状态筛选或当前页关键词后重试。"
            emptyTitle="没有符合条件的部署任务"
            onRowClick={(task) => setSelectedId(task.id)}
            rowKey={(task) => task.id}
            rows={visible}
          />
          {queueRequest.queue?.contract === 'deployment-targets' ? (
            <PaginationBar
              onPageChange={queryState.setPage}
              page={numberPage}
              pageCount={numberPageCount}
              total={queueRequest.queue.total ?? 0}
            />
          ) : queueRequest.queue ? (
            <CursorPaginationBar
              hasNext={Boolean(queueRequest.queue.nextCursor)}
              onNext={() => queueRequest.queue?.nextCursor && cursorState.next(queueRequest.queue.nextCursor)}
              onPrevious={cursorState.previous}
              page={cursorState.page}
            />
          ) : null}
        </>
      )}

      {selected && (
        <DeploymentTaskDrawer
          key={selected.id}
          cancelPending={cancelPendingIds.has(selected.id)}
          detail={detailRequest.task}
          detailError={detailRequest.error}
          detailLoading={detailRequest.isLoading}
          onCancel={() => setCancelTarget(selected)}
          onClose={() => setSelectedId(null)}
          task={selected}
        />
      )}

      <VNextConfirmDialog
        confirmLabel="取消任务"
        description="取消请求将由调度服务确认"
        message={`任务会保留在队列中，直到服务端返回已取消或其他终态。目标节点：${cancelTarget?.targetNodeLabel || '尚未分配'}。`}
        onClose={() => setCancelTarget(null)}
        onConfirm={cancel}
        open={Boolean(cancelTarget)}
        title={`取消 ${cancelTarget?.requestLabel ?? '部署任务'}？`}
      />
    </PageShell>
  )
}
