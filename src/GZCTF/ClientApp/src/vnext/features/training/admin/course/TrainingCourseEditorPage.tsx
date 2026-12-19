import { ToolbarGroup } from '../../../../shared'
import { Archive, Save, Send, Trash2, Undo2 } from 'lucide-react'
import { FormEvent, useMemo, useState } from 'react'
import { useLocation, useOutletContext, useNavigate, useParams } from 'react-router'
import { TrainingCourseEditModel, TrainingCourseEnrollmentPolicy, TrainingCourseStatus } from '@Api'
import { FileField, PopoverField, TextAreaField, TextField } from '../../../../shared/FormControls'
import { ActionButton, InlineFeedback, VNextConfirmDialog } from '../../../../shared/Interaction'
import { EditorActionBar, EditorSection } from '../../../../shared/Layout'
import { MarkdownEditor } from '../../../../shared/MarkdownEditor'
import { DataState, PosterImage } from '../../../../shared/Primitives'
import { errorMessage } from '../../../../shared/errors'
import { useVNextPageTitle } from '../../../../shared/useVNextPageTitle'
import { useAdminListBack } from '../../../admin/shared/useAdminListNavigation'
import { useUnsavedChangesWarning } from '../../../admin/shared/useUnsavedChangesWarning'
import { useCurrentAccount } from '../../../account/useCurrentAccount'
import { AdminDangerRow } from '../../../admin/shared/AdminWorkbench'
import { AdminSections, useAdminSection } from '../../../admin/shared/AdminSections'
import layout from '../../../admin/shared/EditorLayout.module.css'
import { trainingAdminApi, uploadTrainingAsset } from '../../api/trainingAdminApi'
import { courseRoot, type CourseContext } from '../../course/courseRoutes'
import { TrainingEditorShell } from '../TrainingEditorShell'
import styles from './TrainingCourseEditorPage.module.css'

const emptyDraft = (): TrainingCourseEditModel => ({
  title: '',
  slug: '',
  summary: '',
  description: '',
  coverFileHash: null,
  tags: [],
  enrollmentPolicy: TrainingCourseEnrollmentPolicy.TeacherApproval,
})

const sections = [
  { id: 'basic', label: '基本信息' },
  { id: 'publish', label: '发布与归档' },
] as const

export function TrainingCourseEditorPage() {
  const { courseId } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { section, select } = useAdminSection(sections, 'basic')
  const account = useCurrentAccount()
  const id = Number(courseId)
  const editing = Number.isInteger(id) && id > 0
  const context = useOutletContext<CourseContext | null>()
  const course = context?.course
  const [draft, setDraft] = useState<TrainingCourseEditModel>(() =>
    course
      ? {
          title: course.title ?? '',
          slug: course.slug ?? '',
          summary: course.summary ?? '',
          description: course.description ?? '',
          coverFileHash: course.coverFileHash ?? null,
          tags: course.tags ?? [],
          enrollmentPolicy: course.enrollmentPolicy ?? TrainingCourseEnrollmentPolicy.TeacherApproval,
        }
      : emptyDraft()
  )
  const [tagsText, setTagsText] = useState(() => draft.tags?.join('、') ?? '')
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [changingStatus, setChangingStatus] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)

  useVNextPageTitle(editing ? `编辑 ${course?.title || '课程'}` : '创建课程')

  const parsedTags = useMemo(
    () =>
      tagsText
        .split(/[，,、]/)
        .map((tag) => tag.trim())
        .filter((tag, index, list) => Boolean(tag) && list.indexOf(tag) === index),
    [tagsText]
  )

  const { back } = useAdminListBack('/admin/courses')
  const [baseline, setBaseline] = useState(draft)
  const dirty = Boolean(coverFile) || JSON.stringify({ ...draft, tags: parsedTags }) !== JSON.stringify(baseline)
  const release = useUnsavedChangesWarning(dirty)

  const updateDraftField = <Key extends keyof TrainingCourseEditModel>(
    field: Key,
    value: TrainingCourseEditModel[Key]
  ) => {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  const save = async (event?: FormEvent) => {
    event?.preventDefault()
    const title = draft.title.trim()
    if (!title) {
      setValidationError('请输入课程名称。')
      return
    }

    setSaving(true)
    setFeedback(null)
    setValidationError(null)
    try {
      const coverFileHash = coverFile ? await uploadTrainingAsset(coverFile) : draft.coverFileHash
      const payload: TrainingCourseEditModel = {
        ...draft,
        title,
        slug: draft.slug?.trim() || '',
        summary: draft.summary?.trim() || '',
        description: draft.description || '',
        coverFileHash,
        tags: parsedTags,
      }

      if (editing) {
        await trainingAdminApi.updateCourse(id, payload)
        await context?.refresh()
        setDraft(payload)
        setBaseline(payload)
        setCoverFile(null)
        setFeedback({ tone: 'success', message: '课程信息已保存。' })
      } else {
        const created = await trainingAdminApi.createCourse(payload)
        if (!created?.id) throw new Error('课程已创建，但服务器没有返回课程编号。')
        release()
        navigate(courseRoot(created.id) + '/chapters', { replace: true, state })
      }
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '课程保存失败。') })
    } finally {
      setSaving(false)
    }
  }

  const changeStatus = async (status: TrainingCourseStatus) => {
    if (!course?.id || changingStatus) return
    setChangingStatus(true)
    setFeedback(null)
    try {
      if (status === TrainingCourseStatus.Published) await trainingAdminApi.publishCourse(course.id)
      else if (status === TrainingCourseStatus.Archived) await trainingAdminApi.archiveCourse(course.id)
      else await trainingAdminApi.moveCourseToDraft(course.id)
      await context?.refresh()
      setFeedback({ tone: 'success', message: '课程状态已更新。' })
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '课程状态更新失败。') })
    } finally {
      setChangingStatus(false)
    }
  }

  const deleteCourse = async () => {
    if (!context || !course?.id || !course.canDelete || changingStatus) return
    setChangingStatus(true)
    setFeedback(null)
    try {
      await trainingAdminApi.deleteCourse(course.id)
      release()
      context.returnToList()
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '课程删除失败。') })
      setChangingStatus(false)
    }
  }

  const backNav = editing ? undefined : { ...back, disabled: saving, label: '返回课程列表' }
  if (!editing && !account.isTeacher && !account.error) {
    return (
      <TrainingEditorShell back={backNav}>
        <DataState description="只有教师、管理员和超级管理员可以创建课程。" title="没有课程创建权限" />
      </TrainingEditorShell>
    )
  }
  if (editing && (!course || !course.canEdit)) {
    return <DataState description="课程不存在，或当前账户没有编辑该课程的权限。" title="无法编辑课程" />
  }

  return (
    <TrainingEditorShell
      actions={
        editing && <AdminSections label="课程设置分区" section={section} sections={sections} onChange={select} />
      }
      back={backNav}
      title={editing ? '课程设置' : '创建课程'}
    >
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      {course && section === 'publish' ? (
        <>
          <ToolbarGroup>
            {course.status !== TrainingCourseStatus.Draft ? (
              <ActionButton
                disabled={changingStatus}
                icon={<Undo2 size={16} />}
                onClick={() => changeStatus(TrainingCourseStatus.Draft)}
                type="button"
              >
                转为草稿
              </ActionButton>
            ) : null}
            {course.status !== TrainingCourseStatus.Published ? (
              <ActionButton
                disabled={changingStatus}
                icon={<Send size={16} />}
                onClick={() => changeStatus(TrainingCourseStatus.Published)}
                tone="primary"
                type="button"
              >
                发布课程
              </ActionButton>
            ) : null}
          </ToolbarGroup>
          <EditorSection description="归档后将停止接受新报名。" title="生命周期">
            <AdminDangerRow title="归档或删除课程" description="归档保留全部教学数据，删除不可撤销，并可能受到已有学习记录限制。">
                {course.status !== TrainingCourseStatus.Archived ? (
                  <ActionButton
                    disabled={changingStatus}
                    icon={<Archive size={16} />}
                    onClick={() => changeStatus(TrainingCourseStatus.Archived)}
                    type="button"
                  >
                    归档课程
                  </ActionButton>
                ) : null}
                {course.canDelete ? (
                  <ActionButton
                    icon={<Trash2 size={16} />}
                    onClick={() => setDeleteOpen(true)}
                    tone="danger"
                    type="button"
                  >
                    删除课程
                  </ActionButton>
                ) : null}
            </AdminDangerRow>
          </EditorSection>
        </>
      ) : (
        <form className={layout.stack} onSubmit={(event) => void save(event)}>
          <EditorSection title="课程身份">
            <div className={layout.pair}>
              <TextField
                error={validationError}
                label="课程名称"
                maxLength={128}
                onValueChange={(value) => updateDraftField('title', value)}
                placeholder="例如：Web 安全基础"
                required
                value={draft.title}
              />
              <TextField
                hint="可留空。"
                label="课程标识"
                maxLength={128}
                onValueChange={(value) => updateDraftField('slug', value)}
                placeholder="web-security-basics"
                value={draft.slug}
              />
              <TextField
                hint="使用逗号或顿号分隔。"
                label="课程标签"
                onValueChange={setTagsText}
                placeholder="CTF、Web、入门"
                value={tagsText}
              />
              <PopoverField
                hint="教师审核适合正式培训；自动通过适合公开自学课程。"
                label="报名策略"
                onChange={(value) => updateDraftField('enrollmentPolicy', value as TrainingCourseEnrollmentPolicy)}
                value={String(draft.enrollmentPolicy ?? '')}
                options={[
                  { value: TrainingCourseEnrollmentPolicy.TeacherApproval, label: '教师审核' },
                  { value: TrainingCourseEnrollmentPolicy.AutoApprove, label: '自动通过' },
                ]}
              />
            </div>
          </EditorSection>

          <EditorSection description="摘要用于卡片，详细介绍支持 Markdown。" title="课程说明">
            <div className={layout.stack}>
              <TextAreaField
                label="课程摘要"
                maxLength={512}
                onValueChange={(value) => updateDraftField('summary', value)}
                placeholder="用两到三句话说明课程目标和适合人群。"
                rows={4}
                value={draft.summary}
              />
              <MarkdownEditor
                label="课程介绍 Markdown"
                onValueChange={(value) => updateDraftField('description', value)}
                placeholder="## 课程目标"
                rows={18}
                value={draft.description}
                emptyPreview="暂无课程介绍。"
              />
            </div>
          </EditorSection>

          <EditorSection description="课程海报统一使用 16:9，建议上传 WebP、PNG 或 JPEG。" title="课程海报">
            <div className={styles.coverGrid}>
              <div className={styles.coverPreview}>
                <PosterImage
                  alt="课程海报预览"
                  seed={course?.id}
                  src={course?.coverUrl}
                  tags={course?.tags}
                  title={course?.title}
                />
              </div>
              <div className={layout.stack}>
                <FileField
                  accept="image/png,image/jpeg,image/webp"
                  file={coverFile}
                  hint={coverFile ? undefined : course?.coverFileHash ? '已使用当前课程海报。' : '未上传时使用平台几何占位图。'}
                  label="选择海报文件"
                  onChange={setCoverFile}
                />
                {coverFile ? <InlineFeedback>新海报会在保存课程时上传并生效。</InlineFeedback> : null}
              </div>
            </div>
          </EditorSection>

          <EditorActionBar
            status={feedback?.message || (editing ? '保存后保留在当前编辑页面。' : '新课程将以草稿状态创建。')}
          >
            <ActionButton loading={saving} disabled={saving} icon={<Save size={17} />} tone="primary" type="submit">
              {saving ? '正在保存' : editing ? '保存课程' : '创建课程'}
            </ActionButton>
          </EditorActionBar>
        </form>
      )}

      <VNextConfirmDialog
        description="课程及其章节、资源、题目和学习配置将被删除。已有学习记录时可能无法删除。"
        onClose={() => setDeleteOpen(false)}
        open={deleteOpen}
        title={`删除课程“${course?.title ?? ''}”`}
        confirmLabel="确认删除"
        message="该操作不可撤销。归档通常是更适合保留历史教学数据的选择。"
        onConfirm={deleteCourse}
      />
    </TrainingEditorShell>
  )
}
