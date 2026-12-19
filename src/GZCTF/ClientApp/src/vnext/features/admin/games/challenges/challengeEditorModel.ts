import {
  ChallengeCategory,
  ChallengeEditDetailModel,
  ChallengeType,
  ChallengeUpdateModel,
  EnvironmentType,
} from '@Api'
import { fromLocalDateTimeInput, toLocalDateTimeInput } from '../gamePresentation'
import { type EnvironmentDraft, type ChallengeSection, environmentDraft, integerInRange, validateEnvironment } from '../../questions/challengeModel'
import { isContainerChallenge } from '../../questions/challengeOptions'

export interface EditorFeedback {
  tone: 'success' | 'danger' | 'neutral'
  message: string
}

export type ChallengeEditorFeedback = (tone: EditorFeedback['tone'], message: string) => void

export interface ChallengeEditorDraft extends EnvironmentDraft {
  title: string
  content: string
  category: ChallengeCategory
  hintsText: string
  isEnabled: boolean
  fileName: string
  deadline: string
  submissionLimit: string
  enableTrafficCapture: boolean
  disableBloodBonus: boolean
  originalScore: string
  minScoreRate: string
  difficulty: string
}

export function challengeEditorDraft(challenge: ChallengeEditDetailModel): ChallengeEditorDraft {
  return {
    ...environmentDraft(challenge, isContainerChallenge(challenge.type) ? EnvironmentType.Docker : EnvironmentType.None),
    title: challenge.title,
    content: challenge.content ?? '',
    category: challenge.category,
    hintsText: (challenge.hints ?? []).join('\n'),
    isEnabled: challenge.isEnabled,
    fileName: challenge.fileName ?? '',
    deadline: challenge.deadlineUtc ? toLocalDateTimeInput(challenge.deadlineUtc) : '',
    submissionLimit: challenge.submissionLimit ? String(challenge.submissionLimit) : '',
    enableTrafficCapture: challenge.enableTrafficCapture ?? false,
    disableBloodBonus: challenge.disableBloodBonus ?? false,
    originalScore: String(challenge.originalScore ?? 1000),
    minScoreRate: String(challenge.minScoreRate ?? 0.25),
    difficulty: String(challenge.difficulty ?? 5),
  }
}

export function validateChallengeEditorDraft(draft: ChallengeEditorDraft, type: ChallengeType):
  { section: ChallengeSection; message: string } | null {
  if (!draft.title.trim()) return { section: 'basic', message: '请输入题目名称。' }
  if (!integerInRange(draft.originalScore, 1))
    return { section: 'scoring', message: '初始分值必须为正整数。' }
  const rate = Number(draft.minScoreRate)
  if (!draft.minScoreRate || !Number.isFinite(rate) || rate < 0 || rate > 1)
    return { section: 'scoring', message: '最低得分率必须在 0 到 1 之间。' }
  if (!Number.isFinite(Number(draft.difficulty)) || Number(draft.difficulty) <= 0)
    return { section: 'scoring', message: '难度系数必须大于 0。' }
  if (draft.submissionLimit && !integerInRange(draft.submissionLimit, 0))
    return { section: 'scoring', message: '提交次数限制必须为非负整数。' }
  return validateEnvironment(draft, type)
}

export function challengeUpdatePayload(draft: ChallengeEditorDraft, type: ChallengeType): ChallengeUpdateModel {
  const container = isContainerChallenge(type)
  const environment = container ? draft.environment : EnvironmentType.None
  return {
    title: draft.title.trim(),
    content: draft.content,
    category: draft.category,
    hints: draft.hintsText.split('\n').map((hint) => hint.trim()).filter(Boolean),
    flagTemplate: type === ChallengeType.DynamicContainer ? draft.flagTemplate.trim() || null : null,
    isEnabled: draft.isEnabled,
    fileName: type === ChallengeType.DynamicAttachment ? draft.fileName.trim() || null : null,
    deadlineUtc: draft.deadline ? fromLocalDateTimeInput(draft.deadline) : null,
    submissionLimit: Number(draft.submissionLimit),
    containerImage: environment === EnvironmentType.Docker ? draft.containerImage.trim() : null,
    memoryLimit: container ? Number(draft.memoryLimit) : null,
    cpuCount: container ? Number(draft.cpuCount) : null,
    storageLimit: container ? Number(draft.storageLimit) : null,
    exposePort: environment === EnvironmentType.Docker ? Number(draft.exposePort) : null,
    networkMode: container ? draft.networkMode : null,
    enableTrafficCapture: container ? draft.enableTrafficCapture : false,
    disableBloodBonus: draft.disableBloodBonus,
    originalScore: Number(draft.originalScore),
    minScoreRate: Number(draft.minScoreRate),
    difficulty: Number(draft.difficulty),
    environment,
    imageTemplateId: environment === EnvironmentType.WindowsVM ? draft.imageTemplateId : null,
  }
}
