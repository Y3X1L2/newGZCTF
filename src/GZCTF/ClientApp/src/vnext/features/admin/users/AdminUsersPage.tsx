import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Role, type UserInfoModel } from '@Api'
import {
  ActionButton,
  DataTable,
  FilterBar,
  InlineFeedback,
  PageShell,
  PopoverSelect,
  SearchInput,
  StatusBadge,
  VNextConfirmDialog,
  type DataColumn,
} from '../../../shared'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { useCurrentAccount } from '../../account/useCurrentAccount'
import { MemberAvatar } from '../../teams/TeamAvatar'
import { commonAdminApi } from '../api'
import { AdminListState, AdminPageHeader } from '../shared/AdminWorkbench'
import styles from '../shared/AdminTable.module.css'
import { TableDate, TableText } from '../shared/TableCells'
import { TableIdentity } from '../shared/TableIdentity'
import { positiveInteger, useAdminQueryState, useAdminSearch, useAdminServerPage } from '../shared/useAdminQueryState'
import { useAdminStudentGroups } from '../student-groups/useAdminStudentGroups'
import { PasswordResultDialog, UserCreateDialog, UserDetailDrawer } from './UserEditors'
import { useAdminUsers } from './useAdminUsers'
import { adminRoleLabel, adminRoles, groupOptions } from './userPresentation'

const roles = adminRoles.map((value) => ({ value, label: adminRoleLabel(value) }))
const columns: DataColumn<UserInfoModel>[] = [
  {
    id: 'user',
    header: '用户',
    cellClassName: styles.name,
    render: (user) => (
      <TableIdentity
        leading={<MemberAvatar name={user.userName} src={user.avatar} />}
        title={user.userName || '未命名用户'}
        detail={user.email || user.id}
      />
    ),
  },
  {
    id: 'identity',
    header: '姓名与学号',
    visibility: 'desktop',
    cellClassName: styles.detail,
    render: (user) => <TableIdentity title={user.realName || '—'} detail={user.stdNumber} />,
  },
  {
    id: 'role',
    header: '角色',
    cellClassName: styles.compact,
    render: (user) => adminRoleLabel(user.role),
  },
  {
    id: 'groups',
    header: '学员组',
    visibility: 'wide',
    cellClassName: styles.detail,
    render: (user) => <TableText value={user.studentGroups?.map((g) => g.name).join('、')} />,
  },
  {
    id: 'visited',
    header: '最后访问',
    visibility: 'desktop',
    render: (user) => <TableDate value={user.lastVisitedUtc} />,
  },
  {
    id: 'status',
    header: '账号',
    width: 'compact',
    render: (user) => {
      const active = user.emailConfirmed && user.role !== Role.Banned
      return <StatusBadge tone={active ? 'success' : 'danger'}>{active ? '可登录' : '已停用'}</StatusBadge>
    },
  },
]

export function AdminUsersPage() {
  useVNextPageTitle('用户管理')
  const { t } = useTranslation('admin')
  const account = useCurrentAccount()
  const query = useAdminQueryState(30)
  const { keyword, searchProps } = useAdminSearch(query)
  const role = roles.find((option) => option.value === query.params.get('role'))?.value
  const groupId = positiveInteger(query.params.get('groupId'), 0) || undefined
  const users = useAdminUsers({ page: query.page, pageSize: query.pageSize, keyword, role, groupId })
  const pagination = useAdminServerPage(query, users)
  const groups = useAdminStudentGroups()
  const options = groupOptions(groups.data ?? [])
  if (groupId && !options.some((o) => o.value === String(groupId)))
    options.push({ value: String(groupId), label: '学员组 #' + groupId })
  const [selected, setSelected] = useState<UserInfoModel | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [confirm, setConfirm] = useState<'delete' | 'reset' | null>(null)
  const [password, setPassword] = useState<string | null>(null)
  const [feedback, setFeedback] = useState('')

  function completed(message: string) {
    setFeedback(message)
    void users.mutate()
    void groups.mutate()
  }

  return (
    <PageShell>
      <AdminPageHeader
        title="用户管理"
        actions={
          <ActionButton icon={<Plus size={16} />} onClick={() => setCreateOpen(true)} tone="primary">
            新建用户
          </ActionButton>
        }
      />
      <FilterBar layout="search">
        <SearchInput
          {...searchProps}
          shape="rounded"
          label="搜索用户"
          placeholder="搜索用户名、姓名、邮箱、学号或 ID"
        />
        <PopoverSelect
          label="筛选角色"
          shape="rounded"
          onChange={(role) => query.update({ role })}
          value={role ?? ''}
          options={[{ value: '', label: '全部角色' }, ...roles]}
        />
        <PopoverSelect
          label="筛选学员组"
          shape="rounded"
          onChange={(groupId) => query.update({ groupId })}
          value={String(groupId ?? '')}
          options={[{ value: '', label: '全部学员组' }, ...options]}
        />
      </FilterBar>
      {feedback && <InlineFeedback tone="success">{feedback}</InlineFeedback>}
      {groups.error && (
        <InlineFeedback tone="danger">
          学员组选项加载失败。
          <ActionButton size="sm" onClick={() => groups.mutate()}>
            重试
          </ActionButton>
        </InlineFeedback>
      )}
      <AdminListState name="用户" request={users} pagination={pagination}>
        <DataTable
          caption="平台用户管理列表"
          columns={columns}
          onRowClick={setSelected}
          rowKey={(u) => u.id ?? u.userName ?? 'unknown'}
          rows={users.data?.items ?? []}
          emptyTitle="没有符合条件的用户"
        />
      </AdminListState>
      {createOpen && (
        <UserCreateDialog
          actorRole={account.user?.role}
          groups={groups.data ?? []}
          onClose={() => setCreateOpen(false)}
          onCreate={async (payload) => {
            await commonAdminApi.createUser(payload)
            completed('用户“' + payload.userName + '”已创建。')
          }}
        />
      )}
      {selected && (
        <UserDetailDrawer
          actorRole={account.user?.role}
          currentUserId={account.user?.userId}
          groups={groups.data ?? []}
          onClose={() => setSelected(null)}
          onConfirm={setConfirm}
          user={selected}
          onSave={async (id, payload) => {
            await commonAdminApi.updateUser(id, payload)
            completed('用户信息已保存。')
          }}
        />
      )}
      <VNextConfirmDialog
        open={confirm === 'delete'}
        title="删除用户"
        confirmationText={selected?.userName || undefined}
        description={t('content.users.delete_effects')}
        message={
          <>
            确认删除用户 <strong>{selected?.userName}</strong>？
          </>
        }
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          if (!selected?.id || selected.id === account.user?.userId) return false
          await commonAdminApi.deleteUser(selected.id)
          setSelected(null)
          completed('用户“' + selected.userName + '”已删除。')
        }}
      />
      <VNextConfirmDialog
        open={confirm === 'reset'}
        title="重置用户密码"
        confirmLabel="重置密码"
        description="旧密码会立即失效，并生成只展示一次的随机密码。"
        message={
          <>
            确认为 <strong>{selected?.userName}</strong> 重置密码？
          </>
        }
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          if (!selected?.id) return false
          setPassword(await commonAdminApi.resetUserPassword(selected.id))
        }}
      />
      {password && <PasswordResultDialog password={password} onClose={() => setPassword(null)} />}
    </PageShell>
  )
}
