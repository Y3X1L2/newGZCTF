import { Save, Trash2 } from 'lucide-react'
import { FormEvent, useState } from 'react'
import { useOutletContext, useParams, useSearchParams } from 'react-router'
import {
  TrainingArticleContentType,
  TrainingCourseChapterEditModel,
  type TrainingCourseChapterModel,
  TrainingCourseVideoProvider,
} from '@Api'
import { MarkdownEditor, NumericField } from '../../../../shared'
import { FileField, PopoverField, TextAreaField, TextField, ToggleField } from '../../../../shared/FormControls'
import { ActionButton, InlineFeedback, VNextConfirmDialog } from '../../../../shared/Interaction'
import { EditorActionBar, EditorSection } from '../../../../shared/Layout'
import { DataState, StatusPill } from '../../../../shared/Primitives'
import { errorMessage } from '../../../../shared/errors'
import { useVNextPageTitle } from '../../../../shared/useVNextPageTitle'
import { AdminSections, useAdminSection } from '../../../admin/shared/AdminSections'
import { AdminDangerRow } from '../../../admin/shared/AdminWorkbench'
import layout from '../../../admin/shared/EditorLayout.module.css'
import { useAdminListBack } from '../../../admin/shared/useAdminListNavigation'
import { useUnsavedChangesWarning } from '../../../admin/shared/useUnsavedChangesWarning'
import { trainingAdminApi, uploadTrainingAsset } from '../../api/trainingAdminApi'
import { courseRoot, type CourseContext } from '../../course/courseRoutes'
import { CourseChallengesPanel } from '../../course/management/CourseChallengesPanel'
import { chapterOutline } from '../../training'
import { TrainingEditorShell } from '../TrainingEditorShell'
import { ChapterQuiz } from '../theory/TrainingTheoryPaperEditorPage'
import styles from './TrainingChapterEditorPage.module.css'

function chapterDraft(chapter: TrainingCourseChapterModel | undefined, order: number): TrainingCourseChapterEditModel {
  return {
    parentId: chapter?.parentId ?? null,
    title: chapter?.title ?? '',
    summary: chapter?.summary ?? '',
    content: chapter?.content ?? '',
    contentType: chapter?.contentType ?? TrainingArticleContentType.Markdown,
    completionPolicy: {
      requireContentRead: chapter?.completionPolicy?.requireContentRead ?? true,
      requireAllRequiredChallenges: chapter?.completionPolicy?.requireAllRequiredChallenges ?? true,
      requiredChallengeCount: chapter?.completionPolicy?.requiredChallengeCount ?? 0,
      theoryPassRate: chapter?.completionPolicy?.theoryPassRate ?? 80,
    },
    videoProvider: chapter?.videoProvider ?? TrainingCourseVideoProvider.None,
    videoUrl: chapter?.videoUrl ?? null,
    videoFileHash: null,
    order: chapter?.order ?? order,
    isPublished: chapter?.isPublished ?? true,
  }
}

const tabs = [
  { id: 'text', label: '讲义' },
  { id: 'labs', label: '章节实验' },
  { id: 'quiz', label: '课后测验' },
  { id: 'conditions', label: '完成条件' },
] as const

export function TrainingChapterEditorPage() {
  const { chapterId } = useParams()
  const { course, refresh } = useOutletContext<CourseContext>()
  const courseNumber = course.id
  const chapterNumber = Number(chapterId)
  const editing = Number.isInteger(chapterNumber) && chapterNumber > 0
  const [params] = useSearchParams()
  const sections = editing ? tabs : tabs.filter((tab) => tab.id === 'text' || tab.id === 'conditions')
  const { section, select } = useAdminSection(sections, 'text', 'section')
  const [quizOpened, setQuizOpened] = useState(section === 'quiz')
  // 学员章节接口会记录学习进度，编辑器只读取管理工作台的课程详情。
  const chapter = editing ? course.chapters?.find((item) => item.id === chapterNumber) : undefined
  const hasVideo = chapter?.videoProvider === TrainingCourseVideoProvider.LocalFile && Boolean(chapter.videoFileUrl)
  const [edited, setDraft] = useState<TrainingCourseChapterEditModel | null>(null)
  const draft = edited ?? chapterDraft(chapter, (course.chapters?.length ?? 0) + 1)
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const [titleError, setTitleError] = useState<string | null>(null)

  const updateDraftField = <Key extends keyof TrainingCourseChapterEditModel>(
    field: Key,
    value: TrainingCourseChapterEditModel[Key]
  ) => {
    setDraft({ ...draft, [field]: value })
  }

  useVNextPageTitle(editing ? `编辑 ${chapter?.title || '章节'}` : '添加章节')

  const release = useUnsavedChangesWarning(Boolean(edited || videoFile))

  const { back, returnToList } = useAdminListBack(courseRoot(courseNumber) + '/chapters', params.get('from') === 'quizzes' ? '?tab=quizzes' : '')
  const returnToCourse = () => {
    release()
    returnToList()
  }

  const policy = draft.completionPolicy ?? {}
  function updatePolicy(changes: Partial<typeof policy>) {
    updateDraftField('completionPolicy', { ...policy, ...changes })
  }

  const save = async (event?: FormEvent) => {
    event?.preventDefault()
    const title = draft.title.trim()
    if (!title) {
      select('text')
      setTitleError('请输入章节名称。')
      return
    }

    if (!draft.order || policy.theoryPassRate == null || policy.theoryPassRate > 100) {
      select(!draft.order ? 'text' : 'conditions')
      setFeedback({ tone: 'danger', message: !draft.order ? '排序至少为 1。' : '请填写 0 至 100 之间的通过线。' })
      return
    }
    if (draft.videoProvider === TrainingCourseVideoProvider.LocalFile && !videoFile && !hasVideo) {
      select('text')
      setFeedback({ tone: 'danger', message: '请选择本地视频文件。' })
      return
    }
    setSaving(true)
    setFeedback(null)
    setTitleError(null)
    try {
      const videoFileHash =
        draft.videoProvider === TrainingCourseVideoProvider.LocalFile && videoFile
          ? await uploadTrainingAsset(videoFile)
          : draft.videoFileHash
      const payload: TrainingCourseChapterEditModel = {
        ...draft,
        title,
        summary: draft.summary?.trim() || '',
        content: draft.content || '',
        videoUrl:
          draft.videoProvider === TrainingCourseVideoProvider.ExternalUrl ? draft.videoUrl?.trim() || null : null,
        videoFileHash: draft.videoProvider === TrainingCourseVideoProvider.LocalFile ? (videoFileHash ?? null) : null,
        completionPolicy: { ...policy, requiredChallengeCount: policy.requiredChallengeCount ?? 0 },
      }

      if (editing) await trainingAdminApi.updateChapter(courseNumber, chapterNumber, payload)
      else await trainingAdminApi.createChapter(courseNumber, payload)
      await refresh()
      returnToCourse()
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '章节保存失败。') })
    } finally {
      setSaving(false)
    }
  }

  const deleteChapter = async () => {
    if (!editing || saving) return
    setSaving(true)
    try {
      await trainingAdminApi.deleteChapter(courseNumber, chapterNumber)
      await refresh()
      returnToCourse()
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '章节删除失败。') })
      setSaving(false)
    }
  }

  const backNav = { ...back, disabled: saving, label: '返回章节编排' }
  let unavailable
  if (chapterId !== undefined && !editing) unavailable = <DataState title="编号无效" />
  else if (!course.canEdit) {
    unavailable = <DataState description="只有课程授课教师、课程创建者和管理员可以维护章节。" title="没有章节编辑权限" />
  } else if (editing && !chapter) {
    unavailable = (
      <DataState
        title="无法打开章节编辑器"
        description="当前课程中找不到这个章节。"
        action={<ActionButton onClick={async () => { await refresh() }}>刷新课程</ActionButton>}
      />
    )
  }
  if (unavailable) return <TrainingEditorShell back={backNav}>{unavailable}</TrainingEditorShell>

  const outline = chapterOutline(course)
  const number = outline.find((item) => item.id === chapterNumber)?.number
  const parents = outline.filter((item) => item.id !== chapterNumber && !item.number.startsWith(number + '.'))

  return (
    <TrainingEditorShell
      meta={!draft.isPublished && <StatusPill tone="warning">教师草稿</StatusPill>}
      back={backNav}
      title={editing ? chapter?.title || '编辑章节' : '添加章节'}
      actions={
        <AdminSections
          label="章节分区"
          sections={sections}
          section={section}
          onChange={(key) => {
            if (key === 'quiz') setQuizOpened(true)
            select(key)
          }}
        />
      }
    >
      {section === 'labs' && (
        <CourseChallengesPanel course={course} chapterId={chapterNumber} onCourseChanged={refresh} />
      )}
      {editing && (section === 'quiz' || quizOpened) && (
        <div hidden={section !== 'quiz'}>
          <ChapterQuiz
            courseId={courseNumber}
            chapterId={chapterNumber}
            title={chapter?.title || '本章'}
            refresh={refresh}
          />
        </div>
      )}
      {(section === 'text' || section === 'conditions') && (
        <>
          {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
          <form className={layout.stack} onSubmit={(event) => void save(event)}>
            {section === 'text' && (
              <>
                <EditorSection title="章节信息">
                  <div className={layout.stack}>
                    <TextField
                      error={titleError}
                      label="章节名称"
                      maxLength={128}
                      onValueChange={(value) => updateDraftField('title', value)}
                      placeholder="例如：SSTI 原理与实验"
                      required
                      value={draft.title}
                    />
                    <TextAreaField
                      className={styles.source}
                      label="章节摘要"
                      maxLength={512}
                      onValueChange={(value) => updateDraftField('summary', value)}
                      rows={3}
                      value={draft.summary}
                    />
                    <div className={layout.pair}>
                      <PopoverField
                        label="上级章节"
                        value={String(draft.parentId ?? '')}
                        onChange={(value) => updateDraftField('parentId', value ? Number(value) : null)}
                        options={[
                          { value: '', label: '无上级章节' },
                          ...parents.map((item) => ({
                            value: String(item.id),
                            label: item.title || item.number,
                          })),
                        ]}
                      />
                      <NumericField
                        label="排序"
                        onValueChange={(value) => updateDraftField('order', value ? Number(value) : undefined)}
                        value={draft.order ?? ''}
                      />
                    </div>
                    <ToggleField
                      checked={draft.isPublished ?? true}
                      description="未发布章节仅课程教师和管理员可见。"
                      label="发布章节"
                      onChange={(checked) => updateDraftField('isPublished', checked)}
                    />
                  </div>
                </EditorSection>

                <EditorSection description="支持 Markdown。" title="知识正文">
                  <div className={layout.stack}>
                    <PopoverField
                      label="正文格式"
                      onChange={(value) => updateDraftField('contentType', value as TrainingArticleContentType)}
                      value={String(draft.contentType ?? '')}
                      options={[
                        { value: TrainingArticleContentType.Markdown, label: 'Markdown' },
                        { value: TrainingArticleContentType.Html, label: 'HTML' },
                      ]}
                    />
                    <MarkdownEditor
                      emptyPreview="暂无章节内容。"
                      label="章节内容"
                      onValueChange={(value) => updateDraftField('content', value)}
                      placeholder="# 本章目标"
                      rows={16}
                      value={draft.content}
                    />
                  </div>
                </EditorSection>

                <EditorSection title="教学视频">
                  <div className={layout.stack}>
                    <PopoverField
                      label="视频来源"
                      onChange={(value) => updateDraftField('videoProvider', value as TrainingCourseVideoProvider)}
                      value={String(draft.videoProvider ?? '')}
                      options={[
                        { value: TrainingCourseVideoProvider.None, label: '不配置视频' },
                        { value: TrainingCourseVideoProvider.ExternalUrl, label: '外部视频地址' },
                        { value: TrainingCourseVideoProvider.LocalFile, label: '上传本地视频' },
                      ]}
                    />
                    {draft.videoProvider === TrainingCourseVideoProvider.ExternalUrl ? (
                      <TextField
                        label="视频地址"
                        onValueChange={(value) => updateDraftField('videoUrl', value)}
                        placeholder="https://..."
                        type="url"
                        value={draft.videoUrl ?? ''}
                      />
                    ) : null}
                    {draft.videoProvider === TrainingCourseVideoProvider.LocalFile ? (
                      <FileField
                        accept="video/*"
                        file={videoFile}
                        hint={!videoFile && hasVideo ? '不重新选择则保留现有视频。' : undefined}
                        label="本地视频文件"
                        onChange={setVideoFile}
                      />
                    ) : null}
                  </div>
                </EditorSection>
              </>
            )}
            {section === 'conditions' && (
              <EditorSection title="完成条件">
                <div className={layout.stack}>
                  <ToggleField
                    checked={policy.requireContentRead ?? true}
                    description="要求学生阅读到章节末尾。"
                    label="要求完成正文阅读"
                    onChange={(checked) => updatePolicy({ requireContentRead: checked })}
                  />
                  <ToggleField
                    checked={policy.requireAllRequiredChallenges ?? true}
                    description="标记为必做的实例题必须全部完成。"
                    label="要求完成必做实验"
                    onChange={(checked) => updatePolicy({ requireAllRequiredChallenges: checked })}
                  />
                  <div className={layout.pair}>
                    <NumericField
                      hint="为 0 时只按必做标记判断。"
                      label="最低实验数量"
                      onValueChange={(value) =>
                        updatePolicy({ requiredChallengeCount: value ? Number(value) : undefined })
                      }
                      value={policy.requiredChallengeCount ?? ''}
                    />
                    <NumericField
                      hint="未配置理论试卷时不会阻塞章节完成。"
                      label="理论通过线 (%)"
                      onValueChange={(value) => updatePolicy({ theoryPassRate: value ? Number(value) : undefined })}
                      value={policy.theoryPassRate ?? ''}
                    />
                  </div>
                </div>
              </EditorSection>
            )}

            {editing && section === 'text' ? (
              <EditorSection
                description="删除章节不会自动删除课程题库中的题目，但会解除章节内容关系。"
                title="危险操作"
              >
                <AdminDangerRow title="删除当前章节" description="已有学习记录或关联内容时可能无法删除。">
                  <ActionButton
                    icon={<Trash2 size={16} />}
                    onClick={() => setDeleteOpen(true)}
                    tone="danger"
                    type="button"
                  >
                    删除章节
                  </ActionButton>
                </AdminDangerRow>
              </EditorSection>
            ) : null}

            <EditorActionBar status={null}>
              <ActionButton loading={saving} disabled={saving} icon={<Save size={17} />} tone="primary" type="submit">
                {saving ? '正在保存' : editing ? '保存章节' : '创建章节'}
              </ActionButton>
            </EditorActionBar>
          </form>
        </>
      )}

      <VNextConfirmDialog
        description="该操作不可撤销。建议先将章节设为未发布，确认不再使用后再删除。"
        onClose={() => setDeleteOpen(false)}
        open={deleteOpen}
        title={`删除章节“${chapter?.title ?? ''}”`}
        confirmLabel="确认删除"
        message="章节正文、完成条件和章节关联将被删除。"
        onConfirm={deleteChapter}
      />
    </TrainingEditorShell>
  )
}
