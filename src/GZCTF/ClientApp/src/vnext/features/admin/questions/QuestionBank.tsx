import { FilterX } from 'lucide-react'
import { useState, type ReactNode, type Ref } from 'react'
import {
  ActionButton, CatalogPagination, DataState, DataTable, FilterBar, IconButton, InlineFeedback,
  KnowledgeSearch, type KnowledgePoint, PageShell, PopoverSelect, RefreshButton, ToolbarGroup, VNextConfirmDialog, type DataColumn,
} from '../../../shared'
import { errorMessage } from '../../../shared/errors'
import { EditDeleteActions } from '../shared/TableActions'
import { AdminPageHeader } from '../shared/AdminWorkbench'
import type { useAdminQueryState } from '../shared/useAdminQueryState'
import styles from './QuestionBank.module.css'

type Query = ReturnType<typeof useAdminQueryState>
type Question = { id?: number; title: string }
type Filter = { key: string; label: string; options: { value: string; label: string }[] }

export function QuestionBank({
  embedded = false, title, actions, query, searchLabel, placeholder, points, filters, error, ready, refreshing, refresh, children,
}: {
  embedded?: boolean
  title: string
  actions: ReactNode
  query: Query
  searchLabel: string
  placeholder: string
  points: KnowledgePoint[]
  filters: Filter[]
  error?: unknown
  ready: boolean
  refreshing: boolean
  refresh: () => Promise<unknown>
  children: ReactNode
}) {
  const { params, update } = query
  const keyword = params.get('q') ?? ''
  const tag = params.get('tag') ?? ''
  const active = keyword || tag || filters.some(({ key }) => params.get(key))
  const toolbar = (
    <ToolbarGroup>
      <IconButton disabled={!active} label="重置筛选" tone="ghost" onClick={() =>
        update(Object.fromEntries(['q', 'tag', ...filters.map(f => f.key)].map(key => [key, null])))
      }><FilterX size={16} /></IconButton>
      <RefreshButton iconOnly disabled={refreshing} onRefresh={refresh} />
      {actions}
    </ToolbarGroup>
  )
  const Wrapper = embedded ? 'div' : PageShell
  return (
    <Wrapper className={embedded ? styles.embedded : styles.page}>
      {embedded ? toolbar : <AdminPageHeader title={title} actions={toolbar} />}
      <FilterBar layout="search">
        <KnowledgeSearch
          shape="rounded"
          label={searchLabel}
          placeholder={placeholder}
          query={keyword}
          selected={tag}
          options={points}
          loading={refreshing}
          onSearch={q => update({ q }, { replace: true })}
          onSelect={name => update({ tag: name, q: null })}
          onClear={() => update({ tag: null })}
        />
        {filters.map(({ key, label, options }) => {
          const value = params.get(key) ?? ''
          return (
            <PopoverSelect key={key} label={'筛选' + label} shape="rounded" value={value}
              onChange={next => update({ [key]: next })}
              triggerLabel={value && !options.some(item => item.value === value) ? value : undefined}
              options={[{ value: '', label }, ...options]} />
          )
        })}
      </FilterBar>
      {ready ? (
        <>
          {Boolean(error) && <InlineFeedback tone="danger">{errorMessage(error, '刷新失败，当前显示上次读取的题目。')}</InlineFeedback>}
          {children}
        </>
      ) : error ? (
        <DataState title={title + '加载失败'} description={errorMessage(error, '请稍后重试。')}
          action={<ActionButton onClick={() => refresh()}>重新加载</ActionButton>} />
      ) : <DataState loading title={title + '加载中'} description="正在读取题目。" />}
    </Wrapper>
  )
}

export function QuestionTable<T extends Question>({
  rows, columns, caption, rowRef, edit, remove, deletionNote, confirmTitle, page, total, query,
}: {
  rows: T[]
  rowRef?: (row: T) => Ref<HTMLTableRowElement> | undefined
  columns: DataColumn<T>[]
  caption: string
  edit: (item: T) => void
  remove: (id: number) => Promise<void>
  deletionNote: string
  confirmTitle?: boolean
  page: number
  total: number
  query: Query
}) {
  const [deleting, setDeleting] = useState<T | null>(null)
  const [failure, setFailure] = useState('')
  const { update, pageSize } = query

  const actions: DataColumn<T> = {
    id: 'actions', header: '操作', width: 'compact', align: 'right',
    render: item => (
      <EditDeleteActions name={item.title} onEdit={() => edit(item)} deleteDisabled={!item.id}
        onDelete={() => { setFailure(''); setDeleting(item) }} />
    ),
  }

  return (
    <div>
      <DataTable rowRef={rowRef} caption={caption} columns={[...columns, actions]} rows={rows} rowKey={item => item.id ?? item.title}
        onRowClick={edit} emptyTitle="没有匹配题目" emptyDescription="试试其他关键词或筛选条件。" />
      <CatalogPagination page={page} pageSize={pageSize} total={total} onPageChange={query.setPage}
        onPageSizeChange={size => update({ pageSize: size })} />
      <VNextConfirmDialog title="删除题目" open={Boolean(deleting)} onClose={() => setDeleting(null)}
        confirmationText={confirmTitle ? deleting?.title : undefined} confirmLabel="删除题目"
        message={'确认删除“' + deleting?.title + '”？'} description={failure || deletionNote}
        onConfirm={async () => {
          if (!deleting?.id) return false
          try {
            await remove(deleting.id)
            return true
          } catch (err) {
            setFailure(errorMessage(err, '删除失败，请重试。'))
            return false
          }
        }} />
    </div>
  )
}
