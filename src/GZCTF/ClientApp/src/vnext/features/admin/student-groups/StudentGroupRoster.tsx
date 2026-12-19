import { UserMinus, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Role, StudentGroupManagerRole, type StudentGroupDetailModel } from '@Api'
import { ActionButton, type DataColumn, DataTable, IconButton, StatusBadge, VNextConfirmDialog } from '../../../shared'
import { MemberAvatar } from '../../teams/TeamAvatar'
import { commonAdminApi } from '../api'
import { MemberPickerDialog } from '../shared/MemberPickerDialog'
import { TableIdentity } from '../shared/TableIdentity'
import { formatAdminDate } from '../shared/adminFormat'

function roster(detail: StudentGroupDetailModel, teacher: boolean) {
  if (teacher)
    return (detail.managers ?? []).map((row) => ({
      id: row.teacherId,
      name: row.userName,
      realName: row.realName,
      avatar: null,
      owner: row.roleInGroup === StudentGroupManagerRole.Owner,
      joinedAt: undefined,
    }))
  return (detail.members ?? []).map((row) => ({
    id: row.studentId,
    name: row.userName,
    realName: [row.realName, row.stdNumber].filter(Boolean).join(' · '),
    avatar: row.avatar,
    owner: false,
    joinedAt: row.joinedAt,
  }))
}

type RosterMember = ReturnType<typeof roster>[number]

type RosterProps = {
  groupId: number
  detail: StudentGroupDetailModel
  teacher: boolean
  refresh: () => Promise<void>
}

export function AddGroupMember({ groupId, detail, teacher, refresh }: RosterProps) {
  const [adding, setAdding] = useState(false)
  const name = teacher ? '教师' : '学员'
  const addLabel = teacher ? '添加协作教师' : '添加学员'

  async function candidates(keyword: string) {
    const existing = new Set(
      teacher ? detail.managers?.map((row) => row.teacherId) : detail.members?.map((row) => row.studentId)
    )
    const { items } = await commonAdminApi.users({ keyword, role: teacher ? Role.Teacher : Role.Student, pageSize: 20 })
    return items.filter((user) => user.id && !existing.has(user.id)).map((user) => ({ ...user, userId: user.id }))
  }

  async function add(id: string) {
    if (teacher)
      await commonAdminApi.addStudentGroupManager(groupId, {
        teacherId: id,
        roleInGroup: StudentGroupManagerRole.Assistant,
      })
    else await commonAdminApi.addStudentGroupMember(groupId, { studentId: id })
    await refresh()
  }

  return (
    <>
      <ActionButton icon={<UserPlus size={16} />} onClick={() => setAdding(true)}>
        {addLabel}
      </ActionButton>
      {adding && (
        <MemberPickerDialog
          title={addLabel}
          name={name}
          description="输入至少两个字符搜索，已在组内的成员会自动排除。"
          minLength={2}
          find={candidates}
          onAdd={add}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  )
}

export function StudentGroupRoster({
  groupId,
  detail,
  teacher,
  readOnly,
  refresh,
}: RosterProps & { readOnly: boolean }) {
  const rows = roster(detail, teacher)
  const [removing, setRemoving] = useState<RosterMember | null>(null)
  const name = teacher ? '教师' : '学员'
  async function remove() {
    if (readOnly || !removing?.id || removing.owner) return false
    if (teacher) await commonAdminApi.removeStudentGroupManager(groupId, removing.id)
    else await commonAdminApi.removeStudentGroupMember(groupId, removing.id)
    await refresh()
  }

  const columns: DataColumn<RosterMember>[] = [
    {
      id: 'member',
      header: name,
      render: (row) => (
        <TableIdentity
          leading={<MemberAvatar name={row.name} src={row.avatar} />}
          title={row.name || '未命名' + name}
          detail={row.realName === row.name ? undefined : row.realName || row.id}
        />
      ),
    },
    {
      id: 'info',
      header: teacher ? '身份' : '加入时间',
      width: 'compact',
      visibility: teacher ? undefined : 'tablet',
      render: (row) =>
        teacher ? (
          <StatusBadge tone={row.owner ? 'info' : 'neutral'}>{row.owner ? '负责人' : '协作教师'}</StatusBadge>
        ) : (
          formatAdminDate(row.joinedAt, false)
        ),
    },
  ]
  if (!readOnly) {
    columns.push({
      id: 'actions',
      header: '操作',
      width: 'compact',
      align: 'right',
      render: (row) => {
        if (row.owner || !row.id) return null
        return (
          <IconButton
            label={'移除' + name + ' ' + row.name}
            size="sm"
            tone="ghost"
            shape="rounded"
            data-danger
            onClick={() => setRemoving(row)}
          >
            <UserMinus size={16} />
          </IconButton>
        )
      },
    })
  }

  return (
    <>
      <DataTable
        caption={teacher ? '负责教师' : '组内学员'}
        rows={rows}
        rowKey={(row) => row.id ?? row.name ?? 'unknown'}
        emptyTitle={'暂无' + name}
        columns={columns}
      />
      <VNextConfirmDialog
        open={!!removing}
        title={'移除' + name}
        message={
          <>
            确认从「{detail.name}」移除 <strong>{removing?.name}</strong>？
          </>
        }
        confirmLabel="移除"
        onClose={() => setRemoving(null)}
        onConfirm={remove}
      />
    </>
  )
}
