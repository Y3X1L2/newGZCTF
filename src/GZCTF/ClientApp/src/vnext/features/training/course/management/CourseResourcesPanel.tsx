import { Download, ExternalLink, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { TrainingCourseResourceEditModel, TrainingCourseResourceModel, TrainingCourseResourceType } from '@Api'
import { DataTable, ToolbarGroup } from '../../../../shared'
import {
  FileField,
  NumericField,
  PopoverField,
  TextAreaField,
  TextField,
  ToggleField,
} from '../../../../shared/FormControls'
import { ActionButton, InlineFeedback, VNextDialog, VNextConfirmDialog } from '../../../../shared/Interaction'
import { errorMessage } from '../../../../shared/errors'
import { safeResourceHref } from '../../../../shared/urls'
import { EditDeleteActions } from '../../../admin/shared/TableActions'
import { TableIdentity } from '../../../admin/shared/TableIdentity'
import { trainingAdminApi, uploadTrainingAsset } from '../../api/trainingAdminApi'
import { formatFileSize, formatTrainingDate } from '../../training'
import type { ManagedCourse } from '../courseRoutes'
import styles from './CourseManagement.module.css'

const emptyDraft = (): TrainingCourseResourceEditModel => ({
  title: '',
  description: '',
  type: TrainingCourseResourceType.File,
  externalUrl: null,
  localFileHash: null,
  order: 1,
  isVisible: true,
})

function resourceTypeLabel(type?: TrainingCourseResourceType) {
  if (type === TrainingCourseResourceType.Link) return '外部链接'
  if (type === TrainingCourseResourceType.Video) return '视频链接'
  return '本地文件'
}

export function CourseResourcesPanel({
  course,
  onCourseChanged,
}: {
  course: ManagedCourse
  onCourseChanged: () => Promise<unknown>
}) {
  const courseId = course.id
  const resources = useMemo(
    () => [...(course.resources ?? [])].sort((left, right) => (left.order ?? 0) - (right.order ?? 0)),
    [course.resources]
  )
  const [editOpen, setEditOpen] = useState(false)
  const [editingResource, setEditingResource] = useState<TrainingCourseResourceModel | null>(null)
  const [draft, setDraft] = useState<TrainingCourseResourceEditModel>(emptyDraft)
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<TrainingCourseResourceModel | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)

  const updateDraftField = <Key extends keyof TrainingCourseResourceEditModel>(
    field: Key,
    value: TrainingCourseResourceEditModel[Key]
  ) => {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  const openCreate = () => {
    setEditingResource(null)
    setDraft({ ...emptyDraft(), order: resources.length + 1 })
    setFile(null)
    setFeedback(null)
    setEditOpen(true)
  }

  const openEdit = (resource: TrainingCourseResourceModel) => {
    setEditingResource(resource)
    setDraft({
      title: resource.title ?? '',
      description: resource.description ?? '',
      type: resource.type ?? TrainingCourseResourceType.File,
      externalUrl: resource.externalUrl ?? null,
      localFileHash: null,
      order: resource.order ?? 1,
      isVisible: resource.isVisible ?? true,
    })
    setFile(null)
    setFeedback(null)
    setEditOpen(true)
  }

  const save = async () => {
    const title = draft.title.trim()
    if (!title || saving) return
    setSaving(true)
    setFeedback(null)
    try {
      const localFileHash =
        draft.type === TrainingCourseResourceType.File && file ? await uploadTrainingAsset(file) : draft.localFileHash
      const payload: TrainingCourseResourceEditModel = {
        ...draft,
        title,
        description: draft.description?.trim() || '',
        externalUrl: draft.type === TrainingCourseResourceType.File ? null : draft.externalUrl?.trim() || null,
        localFileHash: draft.type === TrainingCourseResourceType.File ? (localFileHash ?? null) : null,
        order: Math.max(1, Number(draft.order) || 1),
      }
      if (editingResource?.id) {
        await trainingAdminApi.updateResource(courseId, editingResource.id, payload)
      } else {
        await trainingAdminApi.createResource(courseId, payload)
      }
      await onCourseChanged()
      setEditOpen(false)
      setFeedback({ tone: 'success', message: editingResource ? '课程资源已更新。' : '课程资源已添加。' })
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '课程资源保存失败。') })
    } finally {
      setSaving(false)
    }
  }

  const deleteResource = async () => {
    if (!deleteTarget?.id) return
    try {
      await trainingAdminApi.deleteResource(courseId, deleteTarget.id)
      await onCourseChanged()
      setFeedback({ tone: 'success', message: '课程资源已删除。' })
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '课程资源删除失败。') })
    }
  }

  return (
    <section className={styles.panel}>
      <ToolbarGroup>
        <ActionButton tone="primary" icon={<Plus size={17} />} onClick={openCreate}>
          添加资源
        </ActionButton>
      </ToolbarGroup>
      {!editOpen && feedback && <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback>}
      <DataTable
        caption="课程资源列表"
        rows={resources}
        rowKey={(item) => item.id!}
        emptyTitle="暂无课程资源"
        emptyDescription="可添加本地文件、外部链接或视频。"
        columns={[
          {
            id: 'name',
            header: '资料',
            render: (item) => (
              <TableIdentity
                title={item.title || item.fileName || '未命名资源'}
                detail={item.description || item.fileName || item.externalUrl}
              />
            ),
          },
          { id: 'type', header: '类型', visibility: 'tablet', render: (item) => resourceTypeLabel(item.type) },
          {
            id: 'size',
            header: '大小',
            visibility: 'desktop',
            render: (item) => (item.fileSize ? formatFileSize(item.fileSize) : '—'),
          },
          {
            id: 'created',
            header: '添加时间',
            visibility: 'desktop',
            render: (item) => formatTrainingDate(item.createdAt),
          },
          {
            id: 'status',
            header: '状态',
            width: 'compact',
            render: (item) => (item.isVisible === false ? '隐藏' : '可见'),
          },
          {
            id: 'actions',
            header: '操作',
            align: 'right',
            width: 'compact',
            render: (item) => {
              const href = safeResourceHref(item.downloadUrl || item.externalUrl)
              const external = item.type !== TrainingCourseResourceType.File
              return (
                <EditDeleteActions
                  name={item.title || '资源'}
                  onEdit={() => openEdit(item)}
                  onDelete={() => setDeleteTarget(item)}
                >
                  {href && (
                    <a
                      className={styles.openResource}
                      aria-label={external ? '打开资源' : '下载资源'}
                      href={href}
                      rel="noreferrer noopener"
                      target="_blank"
                    >
                      {external ? <ExternalLink size={16} /> : <Download size={16} />}
                    </a>
                  )}
                </EditDeleteActions>
              )
            },
          },
        ]}
      />

      <VNextDialog
        closeDisabled={saving}
        footer={
          <>
            <ActionButton disabled={saving} onClick={() => setEditOpen(false)} type="button">
              取消
            </ActionButton>
            <ActionButton disabled={saving || !draft.title.trim()} onClick={() => save()} tone="primary" type="button">
              {saving ? '正在保存' : editingResource ? '保存修改' : '添加资源'}
            </ActionButton>
          </>
        }
        onClose={() => setEditOpen(false)}
        open={editOpen}
        title={editingResource ? '编辑课程资源' : '添加课程资源'}
        wide
      >
        {feedback && <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback>}
        <div className={styles.formGrid}>
          <TextField
            label="资源名称"
            maxLength={128}
            onValueChange={(value) => updateDraftField('title', value)}
            required
            value={draft.title}
          />
          <PopoverField
            label="资源类型"
            onChange={(value) => updateDraftField('type', value as TrainingCourseResourceType)}
            value={String(draft.type ?? '')}
            options={[
              { value: TrainingCourseResourceType.File, label: '本地文件' },
              { value: TrainingCourseResourceType.Link, label: '外部链接' },
              { value: TrainingCourseResourceType.Video, label: '视频链接' },
            ]}
          />
          <TextAreaField
            label="资源说明"
            maxLength={512}
            onValueChange={(value) => updateDraftField('description', value)}
            rows={3}
            value={draft.description}
          />
          {draft.type === TrainingCourseResourceType.File ? (
            <FileField
              file={file}
              hint={!file && editingResource?.fileName ? `当前文件：${editingResource.fileName}` : undefined}
              label="资源文件"
              onChange={setFile}
            />
          ) : (
            <TextField
              label="资源地址"
              onValueChange={(value) => updateDraftField('externalUrl', value)}
              placeholder="https://..."
              type="url"
              value={draft.externalUrl ?? ''}
            />
          )}
          <NumericField
            label="排序"
            onValueChange={(value) => updateDraftField('order', value ? Number(value) : undefined)}
            value={draft.order ?? ''}
          />
          <ToggleField
            checked={draft.isVisible ?? true}
            description="隐藏资源仍保留在课程中，但学生无法下载。"
            label="学生可见"
            onChange={(checked) => setDraft((current) => ({ ...current, isVisible: checked }))}
          />
        </div>
      </VNextDialog>

      <VNextConfirmDialog
        description="删除后学生将无法继续打开或下载该资源。"
        onClose={() => setDeleteTarget(null)}
        open={Boolean(deleteTarget)}
        title={`删除资源“${deleteTarget?.title ?? ''}”`}
        confirmLabel="确认删除"
        message="资源绑定会被永久移除，本地上传文件是否清理由平台资源策略决定。"
        onConfirm={deleteResource}
      />
    </section>
  )
}
