import { Archive, Plus, Save } from 'lucide-react'
import { useState } from 'react'
import type { StudentGroupBriefModel, StudentGroupDetailModel, StudentGroupEditModel } from '@Api'
import {
  ActionButton,
  DataState,
  DetailDrawer,
  InlineFeedback,
  TextAreaField,
  TextField,
  VNextDialog,
} from '../../../shared'
import { commonAdminApi } from '../api'
import { AdminSections } from '../shared/AdminSections'
import layout from '../shared/EditorLayout.module.css'
import { useAdminSubmission } from '../shared/useAdminSubmission'
import { AddGroupMember, StudentGroupRoster } from './StudentGroupRoster'
import { useAdminStudentGroup } from './useAdminStudentGroups'

function GroupFields({
  draft,
  update,
  disabled,
}: {
  draft: StudentGroupEditModel
  update: (draft: StudentGroupEditModel) => void
  disabled: boolean
}) {
  return (
    <div className={layout.stack}>
      <TextField
        label="学员组名称"
        maxLength={128}
        disabled={disabled}
        onValueChange={(name) => update({ ...draft, name })}
        required
        value={draft.name}
      />
      <TextAreaField
        label="用途说明"
        maxLength={512}
        disabled={disabled}
        onValueChange={(description) => update({ ...draft, description })}
        rows={4}
        value={draft.description ?? ''}
      />
    </div>
  )
}

function payload(draft: StudentGroupEditModel) {
  return { name: draft.name.trim(), description: draft.description?.trim() ?? '' }
}

export function StudentGroupCreateDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (group: StudentGroupDetailModel) => void
}) {
  const [draft, update] = useState<StudentGroupEditModel>({ name: '' })
  const { saving, failure, submit } = useAdminSubmission()
  function create() {
    return submit(async () => {
      onCreated(await commonAdminApi.createStudentGroup(payload(draft)))
      onClose()
    }, '学员组创建失败。')
  }
  return (
    <VNextDialog
      open
      title="新建学员组"
      description="创建后，你将成为该组的负责人。"
      onClose={onClose}
      closeDisabled={saving}
      footer={
        <>
          <ActionButton disabled={saving} onClick={onClose}>
            取消
          </ActionButton>
          <ActionButton
            disabled={!draft.name.trim()}
            icon={<Plus size={16} />}
            loading={saving}
            onClick={create}
            tone="primary"
          >
            创建学员组
          </ActionButton>
        </>
      }
    >
      <GroupFields draft={draft} update={update} disabled={saving} />
      {failure && <InlineFeedback tone="danger">{failure}</InlineFeedback>}
    </VNextDialog>
  )
}

const sections = [
  { id: 'students', label: '组内学员' },
  { id: 'teachers', label: '负责教师' },
  { id: 'settings', label: '基本信息' },
] as const

export function StudentGroupDetailDrawer({
  group,
  onClose,
  onUpdated,
  onRequestArchive,
}: {
  group: StudentGroupBriefModel
  onClose: () => void
  onUpdated: () => Promise<unknown>
  onRequestArchive: () => void
}) {
  const [section, select] = useState<(typeof sections)[number]['id']>('students')
  const request = useAdminStudentGroup(group.id)
  const detail = request.data
  const archived = Boolean(detail?.isArchived || group.isArchived)
  const [edited, update] = useState<StudentGroupEditModel | null>(null)
  const { saving, failure, submit } = useAdminSubmission()
  const roster = group.id && detail ? { groupId: group.id, detail, teacher: section === 'teachers', refresh } : null
  const draft = edited ?? { name: detail?.name ?? '', description: detail?.description }
  async function refresh() {
    await Promise.all([request.mutate(), onUpdated()])
  }
  function save() {
    const id = group.id
    if (!id || !detail || archived || !draft.name.trim()) return
    return submit(async () => {
      await commonAdminApi.updateStudentGroup(id, payload(draft))
      await refresh()
      onClose()
    }, '学员组信息保存失败。')
  }
  return (
    <DetailDrawer
      open
      title={detail?.name || group.name || '学员组详情'}
      description={archived ? '已归档 · 仅查看' : undefined}
      onClose={onClose}
      footer={
        section === 'settings' &&
        !archived &&
        detail && (
          <div className={layout.heading}>
            <ActionButton disabled={saving} icon={<Archive size={16} />} onClick={onRequestArchive} tone="danger">
              归档学员组
            </ActionButton>
            <ActionButton
              disabled={!edited || !draft.name.trim()}
              loading={saving}
              icon={<Save size={16} />}
              onClick={save}
              tone="primary"
            >
              保存修改
            </ActionButton>
          </div>
        )
      }
    >
      {!group.id || request.error ? (
        <DataState
          title="学员组详情加载失败"
          error={request.error}
          action={<ActionButton onClick={() => request.mutate()}>重试</ActionButton>}
        />
      ) : !roster ? (
        <DataState loading title="正在读取学员组" />
      ) : (
        <div className={layout.stack}>
          <div className={layout.heading}>
            <AdminSections label="学员组分区" sections={sections} section={section} onChange={select} />
            {!archived && section !== 'settings' && <AddGroupMember {...roster} />}
          </div>
          {section === 'settings' ? (
            <GroupFields draft={draft} update={update} disabled={archived || saving} />
          ) : (
            <StudentGroupRoster {...roster} readOnly={archived} />
          )}
          {failure && <InlineFeedback tone="danger">{failure}</InlineFeedback>}
        </div>
      )}
    </DetailDrawer>
  )
}
