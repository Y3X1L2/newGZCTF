import { ChallengeCategory, ChallengeType, EnvironmentType, ImageStatus, ImageType, OSType } from '@Api'
import type { ImageTemplateSummary } from '../api'

export function challengeTypeLabel(type?: string) {
  if (type === ChallengeType.DynamicContainer) return '动态容器'
  if (type === ChallengeType.StaticContainer) return '静态容器'
  if (type === ChallengeType.DynamicAttachment) return '动态附件'
  return type === ChallengeType.StaticAttachment ? '静态附件' : type || '—'
}

export function challengeCategoryLabel(category?: ChallengeCategory) {
  return category ?? ChallengeCategory.Misc
}

export function challengeEnvironmentLabel(environment?: EnvironmentType | null) {
  if (environment === EnvironmentType.Docker) return 'Docker'
  if (environment === EnvironmentType.WindowsVM) return 'Windows VM'
  return '无环境'
}

export const challengeCategoryOptions = Object.values(ChallengeCategory).map(value => ({ value, label: challengeCategoryLabel(value) }))
export const challengeTypeOptions = Object.values(ChallengeType).map(value => ({ value, label: challengeTypeLabel(value) }))

export function isContainerChallenge(type?: ChallengeType) {
  return type === ChallengeType.DynamicContainer || type === ChallengeType.StaticContainer
}

export function templateAvailableForEnvironment(template: ImageTemplateSummary, environment: EnvironmentType) {
  if (template.status !== ImageStatus.Ready) return false
  if (environment === EnvironmentType.Docker) return template.imageType === ImageType.Docker
  if (environment === EnvironmentType.WindowsVM) {
    return template.imageType !== ImageType.Docker && template.osType === OSType.Windows
  }
  return false
}
