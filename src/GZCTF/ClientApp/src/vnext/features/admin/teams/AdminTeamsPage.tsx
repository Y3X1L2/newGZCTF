import { Save, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { type AdminTeamModel, type TeamInfoModel } from '@Api'
import {
  ActionButton,
  DataTable,
  DetailDrawer,
  EditorSection,
  FilterBar,
  InlineFeedback,
  PageShell,
  SearchInput,
  StatusBadge,
  TextAreaField,
  TextField,
  ToggleField,
  VNextConfirmDialog,
  type DataColumn,
} from '../../../shared'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { MemberAvatar, TeamAvatar } from '../../teams/TeamAvatar'
import { commonAdminApi } from '../api'
import { AdminListState, AdminPageHeader } from '../shared/AdminWorkbench'
import layout from '../shared/EditorLayout.module.css'
import styles from '../shared/AdminTable.module.css'
import { TableText } from '../shared/TableCells'
import { TableIdentity } from '../shared/TableIdentity'
import { useAdminQueryState, useAdminSearch, useAdminServerPage } from '../shared/useAdminQueryState'
import { useAdminSubmission } from '../shared/useAdminSubmission'
import { useAdminTeams } from './useAdminTeams'

const columns: DataColumn<TeamInfoModel>[] = [
  {
    id: 'team',
    header: '战队',
    cellClassName: styles.name,
    render: (team) => (
      <TableIdentity leading={<TeamAvatar team={team} />} title={team.name || '未命名战队'} detail={'#' + team.id} />
    ),
  },
  {
    id: 'captain',
    header: '队长',
    visibility: 'tablet',
    cellClassName: styles.detail,
    render: (team) => <TableIdentity title={team.members?.find((member) => member.captain)?.userName || '—'} />,
  },
  {
    id: 'members',
    header: '成员',
    cellClassName: styles.compact,
    render: (team) => (team.members?.length ?? 0) + ' 人',
  },
  {
    id: 'bio',
    header: '简介',
    visibility: 'desktop',
    cellClassName: styles.name,
    render: (team) => <TableText value={team.bio} />,
  },
  {
    id: 'status',
    header: '状态',
    width: 'compact',
    render: (team) => (
      <StatusBadge tone={team.locked ? 'warning' : 'success'}>{team.locked ? '已锁定' : '开放'}</StatusBadge>
    ),
  },
]

function TeamDetailDrawer({
  team,
  onClose,
  onSave,
  onDelete,
}: {
  team: TeamInfoModel
  onClose: () => void
  onSave: (teamId: number, payload: AdminTeamModel) => Promise<void>
  onDelete: () => void
}) {
  const [name, setName] = useState(team.name ?? '')
  const [bio, setBio] = useState(team.bio ?? '')
  const [locked, setLocked] = useState(team.locked ?? false)
  const { saving, failure, submit } = useAdminSubmission()
  const members = [...(team.members ?? [])].sort((a, b) => Number(!!b.captain) - Number(!!a.captain))
  function save() {
    const id = team.id
    if (!id || !name.trim()) return
    return submit(async () => {
      await onSave(id, { name: name.trim(), bio: bio.trim(), locked })
      onClose()
    }, '战队信息保存失败。')
  }
  return (
    <DetailDrawer
      open
      title={team.name || '战队详情'}
      description={'战队 #' + team.id}
      onClose={onClose}
      footer={
        <div className={layout.heading}>
          <ActionButton disabled={saving || !team.id} icon={<Trash2 size={16} />} onClick={onDelete} tone="danger">
            删除战队
          </ActionButton>
          <ActionButton
            disabled={!name.trim() || !team.id}
            loading={saving}
            icon={<Save size={16} />}
            onClick={save}
            tone="primary"
          >
            保存修改
          </ActionButton>
        </div>
      }
    >
      <div className={layout.stack}>
        <TextField label="战队名称" maxLength={20} onValueChange={setName} required value={name} />
        <TextAreaField label="战队简介" maxLength={72} onValueChange={setBio} rows={3} value={bio} />
        <ToggleField
          checked={locked}
          description="锁定后战队不能继续进行常规成员操作。"
          label="锁定战队"
          onChange={setLocked}
        />
        {failure && <InlineFeedback tone="danger">{failure}</InlineFeedback>}
        <EditorSection title="战队成员">
          <DataTable
            caption="战队成员"
            rows={members}
            rowKey={(member) => member.id ?? member.userName ?? 'unknown'}
            emptyTitle="暂无成员"
            columns={[
              {
                id: 'member',
                header: '用户名',
                render: (member) => (
                  <TableIdentity
                    leading={<MemberAvatar name={member.userName} src={member.avatar} />}
                    title={member.userName || '未命名成员'}
                  />
                ),
              },
              {
                id: 'role',
                header: '身份',
                width: 'compact',
                render: (member) => (member.captain ? <StatusBadge tone="info">队长</StatusBadge> : '成员'),
              },
            ]}
          />
        </EditorSection>
      </div>
    </DetailDrawer>
  )
}

export function AdminTeamsPage() {
  useVNextPageTitle('战队管理')
  const query = useAdminQueryState(30)
  const { keyword, searchProps } = useAdminSearch(query)
  const teams = useAdminTeams({ page: query.page, pageSize: query.pageSize, keyword })
  const pagination = useAdminServerPage(query, teams)
  const [selected, setSelected] = useState<TeamInfoModel | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [feedback, setFeedback] = useState('')
  function completed(message: string) {
    setFeedback(message)
    void teams.mutate()
  }
  return (
    <PageShell>
      <AdminPageHeader title="战队管理" />
      <FilterBar layout="search">
        <SearchInput {...searchProps} label="搜索战队" shape="rounded" placeholder="搜索战队名称" />
      </FilterBar>
      {feedback && <InlineFeedback tone="success">{feedback}</InlineFeedback>}
      <AdminListState name="战队" request={teams} pagination={pagination}>
        <DataTable
          caption="平台战队管理列表"
          columns={columns}
          onRowClick={setSelected}
          rowKey={(team) => team.id ?? team.name ?? 'unknown'}
          rows={teams.data?.items ?? []}
          emptyTitle="没有符合条件的战队"
        />
      </AdminListState>
      {selected && (
        <TeamDetailDrawer
          team={selected}
          onClose={() => setSelected(null)}
          onDelete={() => setDeleting(true)}
          onSave={async (id, payload) => {
            await commonAdminApi.updateTeam(id, payload)
            completed('战队信息已保存。')
          }}
        />
      )}
      <VNextConfirmDialog
        open={deleting}
        title="删除战队"
        confirmationText={selected?.name || undefined}
        description={'该战队当前包含 ' + (selected?.members?.length ?? 0) + ' 名成员，删除操作不能撤销。'}
        message={
          <>
            确认永久删除战队 <strong>{selected?.name}</strong>？
          </>
        }
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          if (!selected?.id) return false
          await commonAdminApi.deleteTeam(selected.id)
          setSelected(null)
          completed('战队“' + selected.name + '”已删除。')
        }}
      />
    </PageShell>
  )
}
