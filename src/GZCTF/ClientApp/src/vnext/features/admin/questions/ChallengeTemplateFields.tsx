import { EnvironmentType } from '@Api'
import { ActionButton, PopoverField } from '../../../shared'
import type { ImageTemplateSummary } from '../api'
import { useAdminImages } from '../images/useAdminImages'
import { challengeEnvironmentLabel, templateAvailableForEnvironment } from './challengeOptions'

const environments = [EnvironmentType.Docker, EnvironmentType.WindowsVM]
const environmentOptions = environments.map(value => ({ value, label: challengeEnvironmentLabel(value) }))

export function useChallengeTemplates(environment: EnvironmentType, enabled = true) {
  const { images, error, isLoading, mutate } = useAdminImages(enabled && environment !== EnvironmentType.None)
  return {
    available: (images ?? []).filter(image => templateAvailableForEnvironment(image, environment)),
    error,
    isLoading,
    retry: () => void mutate(),
  }
}

interface ChallengeTemplateFieldsProps {
  environment: EnvironmentType
  templateId: number | null
  templates: ReturnType<typeof useChallengeTemplates>
  required: boolean
  onEnvironmentChange: (environment: EnvironmentType) => void
  onTemplateChange: (template?: ImageTemplateSummary) => void
}

export function ChallengeTemplateFields({
  environment, templateId, templates, required, onEnvironmentChange, onTemplateChange,
}: ChallengeTemplateFieldsProps) {
  const { available, error, isLoading, retry } = templates
  const placeholder = isLoading ? '正在读取模板…' : available.length ? '请选择已就绪模板' : '暂无可用模板'

  return (
    <>
      <PopoverField
        label="运行环境"
        onChange={value => onEnvironmentChange(value as EnvironmentType)}
        value={environment}
        triggerLabel={environment === EnvironmentType.None ? '未配置' : undefined}
        options={environmentOptions}
      />
      <PopoverField
        label="环境模板"
        required={required}
        disabled={isLoading || environment === EnvironmentType.None}
        error={error ? '模板读取失败，请重试。' : null}
        onChange={value => onTemplateChange(available.find(item => String(item.id) === value))}
        value={String(templateId ?? '')}
        options={[
          { value: '', label: placeholder },
          ...available.map(item => ({ value: String(item.id), label: `#${item.id} ${item.name}` })),
        ]}
      />
      {error && <div><ActionButton onClick={retry} size="sm" type="button">重新读取模板</ActionButton></div>}
    </>
  )
}
