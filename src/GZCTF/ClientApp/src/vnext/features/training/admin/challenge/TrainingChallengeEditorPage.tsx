import { Save } from 'lucide-react'
import { FormEvent, useMemo, useState } from 'react'
import { useOutletContext, useParams, useSearchParams } from 'react-router'
import {
  ChallengeCategory,
  ChallengeType,
  EnvironmentType,
  FileType,
  NetworkMode,
  TrainingCourseChallengeCreateModel,
} from '@Api'
import { FileField, NumericField, PopoverField, TextField, ToggleField } from '../../../../shared/FormControls'
import { ActionButton, InlineFeedback } from '../../../../shared/Interaction'
import { EditorActionBar, EditorSection } from '../../../../shared/Layout'
import { MarkdownEditor } from '../../../../shared/MarkdownEditor'
import { DataState, StatusPill } from '../../../../shared/Primitives'
import { errorMessage } from '../../../../shared/errors'
import { useVNextPageTitle } from '../../../../shared/useVNextPageTitle'
import layout from '../../../admin/shared/EditorLayout.module.css'
import { useAdminListBack } from '../../../admin/shared/useAdminListNavigation'
import { useUnsavedChangesWarning } from '../../../admin/shared/useUnsavedChangesWarning'
import { runtimeTemplateAvailable } from '../../../challenge-runtime/imageTemplateCapabilities'
import {
  trainingAdminApi,
  uploadTrainingAsset,
  useTrainingAdminChallenge,
  useTrainingAdminImageTemplates,
} from '../../api/trainingAdminApi'
import { courseRoot, type CourseContext } from '../../course/courseRoutes'
import { TrainingEditorShell } from '../TrainingEditorShell'

const emptyDraft = (): TrainingCourseChallengeCreateModel => ({
  title: '',
  content: '',
  category: ChallengeCategory.Web,
  type: ChallengeType.StaticAttachment,
  environment: EnvironmentType.None,
  imageTemplateId: null,
  containerImage: '',
  memoryLimit: 128,
  cpuCount: 1,
  storageLimit: 256,
  exposePort: 80,
  networkMode: NetworkMode.Open,
  flagTemplate: 'flag{[TEAM_HASH]}',
  staticFlag: '',
  submissionLimit: 0,
  chapterId: null,
  order: 1,
  isRequired: true,
  displayTitle: null,
  attachmentType: FileType.None,
  attachmentFileHash: null,
  attachmentRemoteUrl: null,
})

export function TrainingChallengeEditorPage() {
  const { challengeId } = useParams()
  const { course, refresh } = useOutletContext<CourseContext>()
  const courseNumber = course.id
  const challengeNumber = Number(challengeId)
  const editing = Number.isInteger(challengeNumber) && challengeNumber > 0
  const detailRequest = useTrainingAdminChallenge(courseNumber, challengeNumber, editing)
  const detail = detailRequest.data
  const [params] = useSearchParams()
  const bound = course?.chapters?.find((ch) => ch.id === Number(params.get('chapter')))?.id
  const { back, returnToList } = useAdminListBack(courseRoot(courseNumber) + (bound ? '/chapters/' + bound : '/bank'), bound ? '?section=labs' : '')
  const [edited, setDraft] = useState<TrainingCourseChallengeCreateModel | null>(null)
  const draft = edited ?? {
    ...emptyDraft(),
    order: (course.challenges?.length ?? 0) + 1,
    chapterId: bound ?? null,
    ...detail,
  }
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const [titleError, setTitleError] = useState<string | null>(null)

  useVNextPageTitle(editing ? `编辑 ${detail?.title || '课程题目'}` : '创建课程题目')

  const release = useUnsavedChangesWarning(Boolean(edited || attachmentFile))

  const templatesRequest = useTrainingAdminImageTemplates(
    courseNumber,
    !!draft.environment && draft.environment !== EnvironmentType.None
  )
  const availableTemplates = useMemo(
    () => (templatesRequest.data ?? []).filter((template) => runtimeTemplateAvailable(template, draft.environment)),
    [draft.environment, templatesRequest.data]
  )
  const dynamicFlag = draft.type === ChallengeType.DynamicContainer || draft.type === ChallengeType.DynamicAttachment

  const updateDraftField = <Key extends keyof TrainingCourseChallengeCreateModel>(
    field: Key,
    value: TrainingCourseChallengeCreateModel[Key]
  ) => {
    setDraft({ ...draft, [field]: value })
  }

  const setEnvironment = (environment: EnvironmentType) => {
    setDraft({
      ...draft,
      environment,
      imageTemplateId: null,
      containerImage: environment === EnvironmentType.None ? null : draft.containerImage,
    })
  }

  const save = async (event?: FormEvent) => {
    event?.preventDefault()
    const title = draft.title.trim()
    if (!title) {
      setTitleError('请输入题目名称。')
      return
    }
    if (
      !draft.order ||
      (draft.environment === EnvironmentType.Docker &&
        ((draft.memoryLimit ?? 0) < 32 ||
          !draft.cpuCount ||
          (draft.storageLimit ?? 0) < 64 ||
          !draft.exposePort ||
          draft.exposePort > 65535))
    ) {
      setFeedback({
        tone: 'danger',
        message: '请检查排序和资源限制，内存至少 32 MB，存储至少 64 MB，端口为 1 至 65535。',
      })
      return
    }
    setSaving(true)
    setFeedback(null)
    setTitleError(null)
    try {
      const attachmentFileHash =
        draft.attachmentType === FileType.Local && attachmentFile
          ? await uploadTrainingAsset(attachmentFile)
          : draft.attachmentFileHash
      const payload: TrainingCourseChallengeCreateModel = {
        ...draft,
        title,
        displayTitle: draft.displayTitle?.trim() || null,
        content: draft.content || '',
        containerImage: draft.environment === EnvironmentType.Docker ? draft.containerImage?.trim() || null : null,
        attachmentType: draft.attachmentType ?? FileType.None,
        attachmentFileHash: draft.attachmentType === FileType.Local ? (attachmentFileHash ?? null) : null,
        attachmentRemoteUrl:
          draft.attachmentType === FileType.Remote ? draft.attachmentRemoteUrl?.trim() || null : null,
        flagTemplate: dynamicFlag ? draft.flagTemplate?.trim() || null : null,
        staticFlag: dynamicFlag ? null : draft.staticFlag?.trim() || null,
        order: Math.max(1, Number(draft.order) || 1),
        submissionLimit: Math.max(0, Number(draft.submissionLimit) || 0),
      }
      if (editing) {
        await trainingAdminApi.updateChallenge(courseNumber, challengeNumber, payload)
      } else {
        await trainingAdminApi.createChallenge(courseNumber, payload)
      }
      await refresh()
      release()
      returnToList()
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '课程题目保存失败。') })
    } finally {
      setSaving(false)
    }
  }

  const backNav = { ...back, disabled: saving, label: bound ? '返回章节实验' : '返回课程题库' }
  let unavailable
  if (challengeId !== undefined && !editing) unavailable = <DataState title="编号无效" />
  else if (editing && !detail) {
    unavailable = detailRequest.error
      ? <DataState description="课程或题目不存在，或当前账户没有访问权限。" title="无法打开题目编辑器" />
      : <DataState loading title="题目编辑器加载中" />
  } else if (!course.canEdit) {
    unavailable = <DataState description="只有课程教师和管理员可以维护课程题目。" title="没有题目编辑权限" />
  }
  if (unavailable) return <TrainingEditorShell back={backNav}>{unavailable}</TrainingEditorShell>

  return (
    <TrainingEditorShell
      back={backNav}
      meta={detail?.hasSubmittedAnswers ? <StatusPill tone="warning">已有学员提交记录</StatusPill> : null}
      title={editing ? '编辑课程题目' : '创建课程题目'}
    >
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      <form className={layout.stack} onSubmit={(event) => void save(event)}>
        <EditorSection title="题目身份">
          <div className={layout.pair}>
            <TextField
              error={titleError}
              label="内部名称"
              maxLength={128}
              onValueChange={(value) => updateDraftField('title', value)}
              required
              value={draft.title}
            />
            <TextField
              hint="留空时使用内部名称。"
              label="学生展示名称"
              maxLength={128}
              onValueChange={(value) => updateDraftField('displayTitle', value)}
              value={draft.displayTitle ?? ''}
            />
            <PopoverField
              label="题目分类"
              onChange={(value) => updateDraftField('category', value as ChallengeCategory)}
              value={String(draft.category ?? '')}
              options={Object.values(ChallengeCategory).map((value) => ({ value, label: value }))}
            />
            <PopoverField
              label="绑定章节"
              onChange={(value) => updateDraftField('chapterId', value ? Number(value) : null)}
              value={String(draft.chapterId ?? '')}
              options={[
                { value: '', label: '暂不绑定章节' },
                ...(course.chapters ?? []).map((ch) => ({ value: String(ch.id), label: ch.title || '#' + ch.id })),
              ]}
            />
            <NumericField
              label="排序"
              onValueChange={(value) => updateDraftField('order', value ? Number(value) : undefined)}
              value={draft.order ?? ''}
            />
            <ToggleField
              checked={draft.isRequired ?? true}
              description="必做题会参与章节完成条件。"
              label="必做题"
              onChange={(checked) => updateDraftField('isRequired', checked)}
            />
          </div>
        </EditorSection>

        <EditorSection description="支持 Markdown。" title="题目内容">
          <MarkdownEditor
            label="题目说明 Markdown"
            onValueChange={(value) => updateDraftField('content', value)}
            rows={22}
            value={draft.content}
            emptyPreview="暂无题目说明。"
          />
        </EditorSection>

        <EditorSection description="选择一个本地附件或外部链接。" title="题目附件">
          <div className={layout.pair}>
            <PopoverField
              label="附件类型"
              onChange={(value) => updateDraftField('attachmentType', value as FileType)}
              value={String(draft.attachmentType ?? '')}
              options={[
                { value: FileType.None, label: '无附件' },
                { value: FileType.Local, label: '本地上传' },
                { value: FileType.Remote, label: '外部链接' },
              ]}
            />
            {draft.attachmentType === FileType.Local ? (
              <FileField
                file={attachmentFile}
                hint={attachmentFile ? undefined : detail?.attachmentFileName || undefined}
                label="附件文件"
                onChange={setAttachmentFile}
              />
            ) : null}
            {draft.attachmentType === FileType.Remote ? (
              <TextField
                label="附件外链"
                onValueChange={(value) => updateDraftField('attachmentRemoteUrl', value)}
                placeholder="https://..."
                type="url"
                value={draft.attachmentRemoteUrl ?? ''}
              />
            ) : null}
          </div>
        </EditorSection>

        <EditorSection description="只有当前课程已就绪的模板会出现在选择列表中。" title="运行环境">
          <div className={layout.stack}>
            <div className={layout.pair}>
              <PopoverField
                label="题目类型"
                onChange={(value) => updateDraftField('type', value as ChallengeType)}
                value={String(draft.type ?? '')}
                options={Object.values(ChallengeType).map((value) => ({ value, label: value }))}
              />
              <PopoverField
                label="运行环境"
                onChange={(value) => setEnvironment(value as EnvironmentType)}
                value={String(draft.environment ?? '')}
                options={[
                  { value: EnvironmentType.None, label: '无运行环境' },
                  { value: EnvironmentType.Docker, label: 'Docker' },
                  { value: EnvironmentType.WindowsVM, label: 'Windows VM' },
                ]}
              />
              {draft.environment !== EnvironmentType.None ? (
                <PopoverField
                  label="课程环境模板"
                  disabled={templatesRequest.isLoading || Boolean(templatesRequest.error)}
                  hint={
                    templatesRequest.error
                      ? '课程模板读取失败，请刷新重试。'
                      : templatesRequest.isLoading
                        ? '正在读取模板'
                        : !availableTemplates.length
                          ? '暂无可用模板'
                          : undefined
                  }
                  onChange={(value) => {
                    const template = availableTemplates.find((item) => item.id === Number(value))
                    setDraft({
                      ...draft,
                      imageTemplateId: template?.id ?? null,
                      containerImage: template?.registryUrl ?? draft.containerImage,
                    })
                  }}
                  value={String(draft.imageTemplateId ?? '')}
                  options={[
                    { value: '', label: '请选择已就绪模板' },
                    ...availableTemplates.map((t) => ({ value: String(t.id), label: '#' + t.id + ' ' + t.name })),
                  ]}
                />
              ) : null}
              {draft.environment === EnvironmentType.Docker ? (
                <TextField
                  hint="选择课程模板后会自动填充，必要时可覆盖。"
                  label="容器镜像地址"
                  onValueChange={(value) => updateDraftField('containerImage', value)}
                  value={draft.containerImage ?? ''}
                />
              ) : null}
            </div>
            {draft.environment === EnvironmentType.Docker ? (
              <div className={layout.resources}>
                <NumericField
                  label="内存 MB"
                  onValueChange={(value) => updateDraftField('memoryLimit', value ? Number(value) : undefined)}
                  value={draft.memoryLimit ?? ''}
                />
                <NumericField
                  label="CPU"
                  onValueChange={(value) => updateDraftField('cpuCount', value ? Number(value) : undefined)}
                  value={draft.cpuCount ?? ''}
                />
                <NumericField
                  label="存储 MB"
                  onValueChange={(value) => updateDraftField('storageLimit', value ? Number(value) : undefined)}
                  value={draft.storageLimit ?? ''}
                />
                <NumericField
                  label="暴露端口"
                  onValueChange={(value) => updateDraftField('exposePort', value ? Number(value) : undefined)}
                  value={draft.exposePort ?? ''}
                />
              </div>
            ) : null}
          </div>
        </EditorSection>

        <EditorSection description="动态 Flag 必须保留团队哈希占位符；所有题型均不支持多 Flag。" title="判题规则">
          <div className={layout.pair}>
            <PopoverField
              label="网络模式"
              onChange={(value) => updateDraftField('networkMode', value as NetworkMode)}
              value={String(draft.networkMode ?? NetworkMode.Open ?? '')}
              options={[
                { value: NetworkMode.Open, label: '开放网络' },
                { value: NetworkMode.Isolated, label: '隔离网络' },
                { value: NetworkMode.Custom, label: '自定义网络' },
              ]}
            />
            <NumericField
              hint="0 表示不限制。"
              label="提交次数限制"
              onValueChange={(value) => updateDraftField('submissionLimit', value ? Number(value) : undefined)}
              value={draft.submissionLimit ?? ''}
            />
            {dynamicFlag ? (
              <TextField
                label="动态 Flag 模板"
                maxLength={120}
                onValueChange={(value) => updateDraftField('flagTemplate', value)}
                placeholder="flag{[TEAM_HASH]}"
                value={draft.flagTemplate ?? ''}
              />
            ) : (
              <TextField
                label="静态 Flag"
                maxLength={127}
                onValueChange={(value) => updateDraftField('staticFlag', value)}
                value={draft.staticFlag ?? ''}
              />
            )}
          </div>
        </EditorSection>

        <EditorActionBar status={feedback?.message || '保存后返回课程题目管理。'}>
          <ActionButton loading={saving} disabled={saving} icon={<Save size={17} />} tone="primary" type="submit">
            {saving ? '正在保存' : editing ? '保存题目' : '创建题目'}
          </ActionButton>
        </EditorActionBar>
      </form>
    </TrainingEditorShell>
  )
}
