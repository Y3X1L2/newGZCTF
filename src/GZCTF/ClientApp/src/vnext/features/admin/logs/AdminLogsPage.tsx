import { Eye, ListPlus, RotateCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActionButton,
  RefreshButton,
  CursorPaginationBar,
  DataState,
  DataTable,
  FilterBar,
  IconButton,
  InlineFeedback,
  PageShell,
  PopoverSelect,
  SearchInput,
  StatusBadge,
  TextField,
  type DataColumn,
} from '../../../shared'
import type { AdminLogEntry } from '../api'
import table from '../shared/AdminTable.module.css'
import { AdminPageHeader } from '../shared/AdminWorkbench'
import layout from '../shared/EditorLayout.module.css'
import { TableDate, TableText } from '../shared/TableCells'
import { TableIdentity } from '../shared/TableIdentity'
import { formatAdminDate } from '../shared/adminFormat'
import { useAdminCursorState } from '../shared/useAdminCursorState'
import { useAdminQueryState } from '../shared/useAdminQueryState'
import { AdminLogDrawer } from './AdminLogDrawer'
import styles from './AdminLogsPage.module.css'
import {
  adminLogKey,
  adminLogOutcomes,
  adminLogActor,
  adminLogMatches,
  adminLogObject,
  adminLogNode,
  adminLogResult,
  adminLogHasDiagnostics,
  adminLogTitle,
  mergeAdminLogs,
} from './adminLogPresentation'
import { useAdminLogStream } from './useAdminLogStream'
import { useAdminLogs } from './useAdminLogs'

const PAGE_SIZE = 50
const levels = ['Information', 'Warning', 'Error']

export function AdminLogsPage() {
  const { t } = useTranslation('admin')
  const text = (key: string) => t(`logs.${key}`)
  const queryState = useAdminQueryState(PAGE_SIZE)
  const level = queryState.params.get('level') ?? 'All'
  const statusFilter = queryState.params.get('status') ?? ''
  const correlationId = queryState.params.get('correlationId') || undefined
  const workerNodeId = queryState.params.get('workerNodeId') || undefined
  const deploymentTicketId = queryState.params.get('deploymentTicketId') || undefined
  const eventCode = queryState.params.get('eventCode') || undefined
  const resourceType = queryState.params.get('resourceType') || undefined
  const resourceId = queryState.params.get('resourceId') || undefined
  const scopeKey = [level, correlationId, workerNodeId, deploymentTicketId, eventCode, resourceType, resourceId].join(
    '|'
  )
  const cursorState = useAdminCursorState(scopeKey)
  const logsRequest = useAdminLogs({
    level,
    count: PAGE_SIZE,
    offset: (queryState.page - 1) * PAGE_SIZE,
    cursor: cursorState.cursor,
    correlationId,
    workerNodeId,
    deploymentTicketId,
    eventCode,
    resourceType,
    resourceId,
  })
  const stream = useAdminLogStream()
  const [query, setQuery] = useState('')
  const [identity, setIdentity] = useState('')
  const [merged, setMerged] = useState<AdminLogEntry[]>([])
  const [selected, setSelected] = useState<AdminLogEntry | null>(null)
  const connection = {
    label: text(`connection.${stream.connectionState}`),
    tone:
      stream.connectionState === 'connected'
        ? ('success' as const)
        : stream.connectionState === 'disconnected'
          ? ('danger' as const)
          : ('info' as const),
  }

  useEffect(() => {
    setMerged([])
  }, [scopeKey])

  const matchesCurrentFilters = (log: AdminLogEntry) => {
    if (level !== 'All' && log.level !== level) return false
    if (correlationId && log.correlationId !== correlationId) return false
    if (workerNodeId && log.workerNodeId !== workerNodeId) return false
    if (deploymentTicketId && log.deploymentTicketId !== deploymentTicketId) return false
    if (eventCode && log.eventCode !== eventCode) return false
    if (resourceType && log.resourceType !== resourceType) return false
    if (resourceId && log.resourceId !== resourceId) return false
    if (statusFilter && adminLogResult(log, text).key !== statusFilter.toLowerCase()) return false
    return adminLogMatches(log, query, identity, text)
  }

  const isCursorPage = logsRequest.logs?.contract === 'cursor'
  const activePage = isCursorPage ? cursorState.page : queryState.page
  const isFirstPage = activePage === 1
  const history = logsRequest.logs?.items ?? []
  const rows = (isFirstPage ? mergeAdminLogs(merged, history) : history).filter(matchesCurrentFilters)
  const buffered = stream.buffered.filter(matchesCurrentFilters)
  const metrics = {
    visible: rows.length,
    errors: rows.filter(adminLogHasDiagnostics).length,
    warnings: rows.filter((log) => ['warning', 'warn'].includes(log.level?.toLowerCase() ?? '')).length,
  }

  const columns: DataColumn<AdminLogEntry>[] = [
    {
      id: 'time',
      header: text('time'),
      width: 'compact',
      visibility: 'desktop',
      render: (log) => <TableDate value={log.time} includeSeconds />,
    },
    {
      id: 'actor',
      header: text('actor_label'),
      cellClassName: table.detail,
      visibility: 'desktop',
      render: (log) => <TableText value={adminLogActor(log, text)} />,
    },
    {
      id: 'event',
      header: text('event_label'),
      render: (log) => (
        <>
          <TableIdentity title={adminLogTitle(log, text)} detail={adminLogObject(log, text) ?? adminLogNode(log, text)} />
          <span className={styles.mobileContext}>
            {formatAdminDate(log.time)} · {adminLogActor(log, text)}
          </span>
        </>
      ),
    },
    {
      id: 'result',
      header: text('result_label'),
      width: 'compact',
      render: (log) => {
        const result = adminLogResult(log, text)
        return <StatusBadge tone={result.tone}>{result.label}</StatusBadge>
      },
    },
    {
      id: 'action',
      header: text('details_column'),
      width: 'compact',
      align: 'right',
      render: (log) => (
        <IconButton
          label={text('details') + ' ' + adminLogTitle(log, text)}
          shape="rounded"
          size="sm"
          tone="ghost"
          onClick={() => setSelected(log)}
        >
          <Eye size={16} />
        </IconButton>
      ),
    },
  ]

  const mergeBuffered = () => {
    const keys = new Set(buffered.map(adminLogKey))
    setMerged((current) => mergeAdminLogs(buffered, current))
    stream.consume(keys)
    cursorState.reset()
    queryState.setPage(1)
  }

  const clearScope = () => {
    cursorState.reset()
    queryState.update({
      correlationId: null,
      workerNodeId: null,
      deploymentTicketId: null,
      eventCode: null,
      resourceType: null,
      resourceId: null,
    })
  }

  const hasServerScope = Boolean(
    correlationId || workerNodeId || deploymentTicketId || eventCode || resourceType || resourceId
  )

  return (
    <PageShell>
      <AdminPageHeader
        actions={
          <>
            {stream.connectionState === 'disconnected' ? (
              <ActionButton icon={<RotateCw size={16} />} onClick={() => stream.retry()} type="button">
                {text('reconnect')}
              </ActionButton>
            ) : null}
            <RefreshButton label={text('refresh')} onRefresh={() => logsRequest.mutate()} />
          </>
        }
        title={text('title')}
        titleAccessory={<StatusBadge tone={connection.tone}>{connection.label}</StatusBadge>}
      />

      <FilterBar layout="search" className={styles.filters}>
        <SearchInput
          shape="rounded"
          label={text('search')}
          onValueChange={setQuery}
          placeholder={text('search_placeholder')}
          value={query}
        />
        <TextField
          hideLabel
          label={text('identity')}
          onValueChange={setIdentity}
          placeholder={text('identity_placeholder')}
          value={identity}
        />
        <PopoverSelect
          shape="rounded"
          label={text('level_label')}
          value={level}
          options={[
            { value: 'All', label: text('all_levels') },
            ...levels.map((value) => ({ value, label: text('level.' + value.toLowerCase()) })),
          ]}
          onChange={(value) => {
            cursorState.reset()
            queryState.update({ level: value === 'All' ? null : value })
          }}
        />
        <PopoverSelect
          shape="rounded"
          label={text('result_filter')}
          value={statusFilter}
          options={[
            { value: '', label: text('all_results') },
            ...adminLogOutcomes.map((value) => ({ value, label: text('result.' + value.toLowerCase()) })),
          ]}
          onChange={(value) => queryState.update({ status: value || null }, { resetPage: false })}
        />
      </FilterBar>
      <div className={layout.heading}>
        <span className={layout.note}>{text('filter_hint')}</span>
        <span className={layout.note}>
          {t('logs.summary_counts', { count: metrics.visible, errors: metrics.errors, warnings: metrics.warnings })}
        </span>
      </div>

      {hasServerScope && (
        <div className={layout.heading}>
          <span>{text('scope')}</span>
          <ActionButton size="sm" onClick={clearScope}>
            {text('clear_scope')}
          </ActionButton>
        </div>
      )}
      {buffered.length > 0 && (
        <div className={layout.heading}>
          <span>{t('logs.buffer', { count: buffered.length })}</span>
          <ActionButton icon={<ListPlus size={16} />} size="sm" onClick={mergeBuffered} tone="primary">
            {text('merge')}
          </ActionButton>
        </div>
      )}
      {stream.dropped ? (
        <InlineFeedback tone="danger">{t('logs.dropped', { count: stream.dropped })}</InlineFeedback>
      ) : null}
      {stream.connectionState === 'disconnected' ? (
        <InlineFeedback tone="danger">{text('offline')}</InlineFeedback>
      ) : null}

      {logsRequest.isLoading ? (
        <DataState description={text('loading_description')} loading title={text('loading')} />
      ) : logsRequest.error ? (
        <DataState description={text('load_failed_description')} title={text('load_failed')} />
      ) : (
        <>
          <DataTable
            caption={text('list')}
            columns={columns}
            emptyDescription={text('empty_description')}
            emptyTitle={text('empty')}
            onRowClick={setSelected}
            rowKey={adminLogKey}
            rows={rows}
          />
          {isCursorPage ? (
            <CursorPaginationBar
              hasNext={Boolean(logsRequest.logs?.nextCursor)}
              onNext={() => logsRequest.logs?.nextCursor && cursorState.next(logsRequest.logs.nextCursor)}
              onPrevious={cursorState.previous}
              page={cursorState.page}
            />
          ) : logsRequest.logs ? (
            <CursorPaginationBar
              hasNext={logsRequest.logs.items.length === PAGE_SIZE}
              label={text('pagination')}
              onNext={() => queryState.setPage(queryState.page + 1)}
              onPrevious={() => queryState.setPage(Math.max(1, queryState.page - 1))}
              page={queryState.page}
            />
          ) : null}
        </>
      )}

      <AdminLogDrawer log={selected} onClose={() => setSelected(null)} />
    </PageShell>
  )
}
