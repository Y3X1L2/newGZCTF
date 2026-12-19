import { AnswerType, ChallengeCategory, ChallengeType, Difficulty, EnvironmentType, FileType, FlagScoreMode } from '@Api'
import { isHttpUrl } from '../../../shared/urls'
import { practiceDifficultyLevels } from '../../practice/usePracticeCatalog'
import { environmentDraft, integerInRange, validateEnvironment, type ChallengeSection, type EnvironmentDraft } from '../questions/challengeModel'
import { normalizeExerciseRuntime, type ExerciseAdminDraft, type ExerciseAdminFlag } from './exerciseAdminApi'

export const difficultyOptions = Object.values(Difficulty).map(value => {
  const level = practiceDifficultyLevels.find(item => item.values.includes(value))
  return { value, label: level ? level.label + ' · ' + value : value }
})

export function difficultyLabel(value: string | null) {
  return difficultyOptions.find(item => item.value === value)?.label ?? value ?? '—'
}

export type Attachment = NonNullable<ExerciseAdminDraft['attachment']> & { file?: File | null }
export type FlagDraft = Omit<ExerciseAdminFlag, 'maxAttempts'> & Attachment & { key: string; maxAttempts: string }
export interface ExerciseDraft extends EnvironmentDraft {
  title: string
  category: ChallengeCategory
  type: ChallengeType
  difficulty: Difficulty
  credit: boolean
  isEnabled: boolean
  submissionLimit: string
  tagsText: string
  content: string
  hintsText: string
  attachment: Attachment
  flags: FlagDraft[]
}

let nextFlagKey = 0

export function newFlag(flag?: ExerciseAdminFlag): FlagDraft {
  return {
    orderIndex: 0, scoreMode: FlagScoreMode.InheritDecay, fixedScore: 0,
    answerType: AnswerType.Flag, attachmentType: FileType.None, ...flag,
    flag: flag?.flag ?? '', maxAttempts: String(flag?.maxAttempts || ''), key: String(++nextFlagKey),
  }
}

export function exerciseDraft(item?: ExerciseAdminDraft): ExerciseDraft {
  return {
    title: item?.title ?? '', category: item?.category ?? ChallengeCategory.Web,
    type: item?.type ?? ChallengeType.StaticAttachment, difficulty: item?.difficulty ?? Difficulty.Baby,
    credit: item?.credit ?? false, isEnabled: item?.isEnabled ?? true,
    submissionLimit: String(item?.submissionLimit || ''), tagsText: (item?.tags ?? []).join('、'),
    content: item?.content ?? '', hintsText: (item?.hints ?? []).join('\n'),
    attachment: item?.attachment ?? { attachmentType: FileType.None },
    flags: item ? (item.flags ?? []).map(newFlag) : [newFlag()],
    ...environmentDraft(item ?? {}, EnvironmentType.Docker),
    environment: item?.environment === EnvironmentType.WindowsVM ? EnvironmentType.WindowsVM : EnvironmentType.Docker,
  }
}

function attachmentError(item: Attachment) {
  if (item.attachmentType === FileType.Local && !item.file && !item.fileHash) return '请选择本地文件。'
  if (item.attachmentType === FileType.Remote && !isHttpUrl(item.remoteUrl?.trim() ?? '')) return '请输入有效的 HTTP 或 HTTPS 附件地址。'
}

export function validateExercise(draft: ExerciseDraft): { section: ChallengeSection; message: string } | null {
  if (!draft.title.trim()) return { section: 'basic', message: '请输入题目名称。' }
  if (draft.submissionLimit && !integerInRange(draft.submissionLimit, 0))
    return { section: 'basic', message: '请输入有效的提交次数限制。' }
  const issue = attachmentError(draft.attachment)
  if (issue) return { section: 'resources', message: issue }
  if (draft.type !== ChallengeType.DynamicContainer) {
    if (!draft.flags.length) return { section: 'resources', message: '请添加至少一条 Flag。' }
    for (const [index, flag] of draft.flags.entries()) {
      const prefix = 'Flag ' + (index + 1) + ' · '
      if (!flag.flag.trim()) return { section: 'resources', message: prefix + '请填写判定值。' }
      if (flag.maxAttempts && !integerInRange(flag.maxAttempts, 0))
        return { section: 'resources', message: prefix + '请输入有效的尝试上限。' }
      if (draft.type === ChallengeType.DynamicAttachment && flag.attachmentType === FileType.None)
        return { section: 'resources', message: prefix + '动态附件题需要为每条 Flag 绑定附件。' }
      const error = attachmentError(flag)
      if (error) return { section: 'resources', message: prefix + error }
    }
  }
  return validateEnvironment(draft, draft.type)
}

export async function exercisePayload(draft: ExerciseDraft, upload: (file: File) => Promise<string>): Promise<ExerciseAdminDraft> {
  async function attachment({ attachmentType, file, fileHash, remoteUrl }: Attachment) {
    return {
      attachmentType,
      fileHash: attachmentType === FileType.Local ? (file ? await upload(file) : fileHash) : null,
      remoteUrl: attachmentType === FileType.Remote ? remoteUrl?.trim() : null,
    }
  }
  const { tagsText, hintsText, flags, ...rest } = draft
  const dynamic = draft.type === ChallengeType.DynamicContainer
  const docker = draft.environment === EnvironmentType.Docker
  return normalizeExerciseRuntime({
    ...rest,
    title: draft.title.trim(),
    tags: [...new Set(tagsText.split(/[，,、]/).map(tag => tag.trim()).filter(Boolean))],
    hints: hintsText.split('\n').map(hint => hint.trim()).filter(Boolean),
    submissionLimit: Number(draft.submissionLimit),
    containerImage: docker ? draft.containerImage.trim() : null,
    memoryLimit: Number(draft.memoryLimit), storageLimit: Number(draft.storageLimit),
    cpuCount: Number(draft.cpuCount), exposePort: docker ? Number(draft.exposePort) : null,
    flagTemplate: dynamic ? draft.flagTemplate.trim() : null,
    attachment: await attachment(draft.attachment),
    flags: dynamic ? [] : await Promise.all(flags.map(async (item, orderIndex) => {
      const { file: _file, key: _key, ...flag } = item
      return { ...flag, ...await attachment(item), flag: item.flag.trim(), orderIndex, maxAttempts: Number(item.maxAttempts) }
    })),
  })
}
