import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { StudentGroupBriefModel } from '@Api'
import {
  ActionButton,
  DataTable,
  FilterBar,
  InlineFeedback,
  PageShell,
  SearchInput,
  StatusBadge,
  VNextConfirmDialog,
  type DataColumn,
} from '../../../shared'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { commonAdminApi } from '../api'
import { AdminSections } from '../shared/AdminSections'
import { AdminListState, AdminPageHeader } from '../shared/AdminWorkbench'
import styles from '../shared/AdminTable.module.css'
import { TableDate } from '../shared/TableCells'
import { TableIdentity } from '../shared/TableIdentity'
import { useAdminLocalPage, useAdminQueryState, useAdminSearch } from '../shared/useAdminQueryState'
import { StudentGroupCreateDialog, StudentGroupDetailDrawer } from './StudentGroupEditors'
import { useAdminStudentGroups } from './useAdminStudentGroups'

const sections = [
  { id: 'all', label: '全部' },
  { id: 'active', label: '使用中' },
  { id: 'archived', label: '已归档' },
] as const
const columns: DataColumn<StudentGroupBriefModel>[] = [
  {
    id: 'group',
    header: '学员组',
    cellClassName: styles.name,
    render: (group) => (
      <TableIdentity
        title={group.name || '未命名学员组'}
        detail={['#' + group.id, group.description].filter(Boolean).join(' · ')}
      />
    ),
  },
  { id: 'members', header: '学员', cellClassName: styles.compact, render: (group) => (group.memberCount ?? 0) + ' 人' },
  { id: 'managers', header: '负责教师', visibility: 'tablet', render: (group) => (group.managerCount ?? 0) + ' 人' },
  {
    id: 'updated',
    header: '更新时间',
    visibility: 'desktop',
    render: (group) => <TableDate value={group.updatedAt} />,
  },
  {
    id: 'status',
    header: '状态',
    width: 'compact',
    render: (group) => (
      <StatusBadge tone={group.isArchived ? 'neutral' : 'success'}>
        {group.isArchived ? '已归档' : '使用中'}
      </StatusBadge>
    ),
  },
]

export function AdminStudentGroupsPage() {
  useVNextPageTitle('学员组管理')
  const query = useAdminQueryState()
  const { keyword, searchProps } = useAdminSearch(query)
  const archived = query.params.get('archived')
  const section = archived === '1' ? 'all' : archived === 'only' ? 'archived' : 'active'
  const groups = useAdminStudentGroups(keyword, section !== 'active')
  const page = useAdminLocalPage(
    groups.data?.filter((g) => section === 'all' || Boolean(g.isArchived) === (section === 'archived')),
    query,
    20
  )
  const [selected, setSelected] = useState<StudentGroupBriefModel | null>(null)
  const [creating, setCreating] = useState(false)
  const [archiving, setArchiving] = useState(false)
  const [feedback, setFeedback] = useState('')
  function completed(message: string) {
    setFeedback(message)
    void groups.mutate()
  }
  return (
    <PageShell>
      <AdminPageHeader
        title="学员组管理"
        actions={
          <ActionButton icon={<Plus size={16} />} onClick={() => setCreating(true)} tone="primary">
            新建学员组
          </ActionButton>
        }
      />
      <FilterBar>
        <SearchInput {...searchProps} label="搜索学员组" shape="rounded" placeholder="搜索学员组名称或用途" />
        <AdminSections
          label="学员组状态"
          sections={sections}
          section={section}
          onChange={(v) => query.update({ archived: v === 'all' ? '1' : v === 'archived' ? 'only' : null })}
        />
      </FilterBar>
      {feedback && <InlineFeedback tone="success">{feedback}</InlineFeedback>}
      <AdminListState
        name="学员组"
        request={groups}
        pagination={{ page: page.page, pageCount: page.pageCount, onPageChange: query.setPage }}
      >
        <DataTable
          caption="培训学员组管理列表"
          columns={columns}
          rows={page.rows}
          rowKey={(group) => group.id ?? group.name ?? 'unknown'}
          onRowClick={setSelected}
          emptyTitle="没有符合条件的学员组"
        />
      </AdminListState>
      {creating && (
        <StudentGroupCreateDialog
          onClose={() => setCreating(false)}
          onCreated={(group) => {
            if (archived || keyword) query.update({ archived: null, q: null })
            completed('学员组“' + group.name + '”已创建。')
          }}
        />
      )}
      {selected && (
        <StudentGroupDetailDrawer
          group={selected}
          onClose={() => setSelected(null)}
          onRequestArchive={() => setArchiving(true)}
          onUpdated={() => groups.mutate()}
        />
      )}
      <VNextConfirmDialog
        open={archiving}
        title="归档学员组"
        confirmLabel="归档学员组"
        description="归档后仅可查看，历史成员与课程关系仍会保留。归档无法撤销。"
        message={
          <>
            确认归档学员组 <strong>{selected?.name}</strong>？
          </>
        }
        onClose={() => setArchiving(false)}
        onConfirm={async () => {
          if (!selected?.id || selected.isArchived) return false
          await commonAdminApi.archiveStudentGroup(selected.id)
          setSelected(null)
          completed('学员组“' + selected.name + '”已归档。')
        }}
      />
    </PageShell>
  )
}
