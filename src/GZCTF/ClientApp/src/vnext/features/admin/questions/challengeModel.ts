import { type ExerciseCreateModel, ChallengeType, EnvironmentType, NetworkMode } from '@Api'
import { isContainerChallenge } from './challengeOptions'

export interface EnvironmentDraft {
  containerImage: string
  memoryLimit: string
  cpuCount: string
  storageLimit: string
  exposePort: string
  networkMode: NetworkMode
  environment: EnvironmentType
  imageTemplateId: number | null
  flagTemplate: string
}

// 两种题目共用字段初值。具体保存时的模板绑定与清理策略由各自的 API 模型决定。
export function environmentDraft(source: Pick<ExerciseCreateModel, keyof EnvironmentDraft>, fallback: EnvironmentType): EnvironmentDraft {
  return {
    environment: source.environment ?? fallback,
    imageTemplateId: source.imageTemplateId ?? null,
    containerImage: source.containerImage ?? '',
    flagTemplate: source.flagTemplate ?? '',
    memoryLimit: String(source.memoryLimit ?? 128),
    cpuCount: String(source.cpuCount ?? 1),
    storageLimit: String(source.storageLimit ?? 256),
    exposePort: String(source.exposePort ?? 80),
    networkMode: source.networkMode ?? NetworkMode.Open,
  }
}

export const challengeSections = [
  { id: 'basic', label: '基本信息' },
  { id: 'statement', label: '题面与提示' },
  { id: 'scoring', label: '计分与限制' },
  { id: 'resources', label: '附件与 Flag' },
  { id: 'environment', label: '运行环境' },
] as const

export type ChallengeSection = typeof challengeSections[number]['id']

export function integerInRange(value: string, min: number, max = 2147483647) {
  return /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max
}

export function validChallengePort(value: string) {
  return integerInRange(value, 1, 65535)
}

export function validateEnvironment(draft: EnvironmentDraft, type: ChallengeType):
  { section: 'environment'; message: string } | null {
  if (!isContainerChallenge(type)) return null
  if (draft.environment === EnvironmentType.Docker) {
    if (!draft.containerImage.trim()) return { section: 'environment', message: '请选择 Docker 模板或填写完整镜像引用。' }
    if (!integerInRange(draft.memoryLimit, 32) || !integerInRange(draft.cpuCount, 1) || !integerInRange(draft.storageLimit, 0))
      return { section: 'environment', message: '请填写有效的资源上限。内存至少 32 MB，CPU 配额至少 1，存储不能为负数。' }
    if (!validChallengePort(draft.exposePort))
      return { section: 'environment', message: '暴露端口必须在 1 到 65535 之间。' }
  } else if (draft.environment === EnvironmentType.WindowsVM && !draft.imageTemplateId) {
    return { section: 'environment', message: '请选择已就绪的 Windows 镜像模板。' }
  } else if (draft.environment === EnvironmentType.None) {
    return { section: 'environment', message: '容器题必须配置运行环境。' }
  }
  if (type === ChallengeType.DynamicContainer && !draft.flagTemplate.trim())
    return { section: 'environment', message: '动态容器题必须配置 Flag 模板。' }
  return null
}
