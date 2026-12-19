import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ChallengeCategory, ChallengeType, EnvironmentType } from '@Api'
import { NumericField, PopoverField, TextField } from '../../../../shared/FormControls'
import { ActionButton, InlineFeedback, VNextDialog } from '../../../../shared/Interaction'
import { errorMessage } from '../../../../shared/errors'
import { gameAdminApi } from '../../api'
import { ChallengeTemplateFields, useChallengeTemplates } from '../../questions/ChallengeTemplateFields'
import { validChallengePort } from '../../questions/challengeModel'
import { challengeTypeOptions, challengeCategoryOptions, isContainerChallenge } from '../../questions/challengeOptions'
import layout from '../../shared/EditorLayout.module.css'

interface ChallengeCreateDraft {
  title: string
  category: ChallengeCategory
  type: ChallengeType
  environment: EnvironmentType
  templateId: number | null
  exposePort: string
}

const emptyDraft = (): ChallengeCreateDraft => ({
  title: '',
  category: ChallengeCategory.Web,
  type: ChallengeType.StaticAttachment,
  environment: EnvironmentType.None,
  templateId: null,
  exposePort: '80',
})

export function ChallengeCreateDialog({
  gameId,
  open,
  onClose,
  onCreated,
}: {
  gameId: number
  open: boolean
  onClose: () => void
  onCreated: (challengeId: number) => void
}) {
  const [draft, setDraft] = useState<ChallengeCreateDraft>(emptyDraft)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setDraft(emptyDraft())
    setFailure(null)
  }, [open])

  const container = isContainerChallenge(draft.type)
  const templates = useChallengeTemplates(draft.environment, open && container)
  const selectedTemplate = templates.available.find(template => template.id === draft.templateId)

  const setType = (type: ChallengeType) => {
    const nextContainer = isContainerChallenge(type)
    setDraft((current) => ({
      ...current,
      type,
      environment: nextContainer ? EnvironmentType.Docker : EnvironmentType.None,
      templateId: null,
    }))
  }

  const create = async () => {
    if (!draft.title.trim()) {
      setFailure('请输入题目名称。')
      return false
    }
    if (draft.environment === EnvironmentType.Docker && !validChallengePort(draft.exposePort)) {
      setFailure('暴露端口必须在 1 到 65535 之间。')
      return false
    }
    if (container && !selectedTemplate) {
      setFailure('请选择一个已就绪的运行环境模板。')
      return false
    }
    setSaving(true)
    setFailure(null)
    try {
      const challenge = await gameAdminApi.createChallenge(gameId, {
        title: draft.title.trim(),
        category: draft.category,
        type: draft.type,
        environment: container ? draft.environment : EnvironmentType.None,
        imageTemplateId: container ? selectedTemplate?.id : null,
        containerImage: draft.environment === EnvironmentType.Docker ? selectedTemplate?.registryUrl : null,
        exposePort: draft.environment === EnvironmentType.Docker ? Number(draft.exposePort) : null,
        isEnabled: false,
      })
      if (!challenge.id) throw new Error('题目已创建，但服务器没有返回题目编号。')
      onCreated(challenge.id)
      return true
    } catch (requestError) {
      setFailure(errorMessage(requestError, '题目创建失败。'))
      return false
    } finally {
      setSaving(false)
    }
  }

  return (
    <VNextDialog
      closeDisabled={saving}
      description="题型创建后不可更改。"
      footer={
        <>
          <ActionButton disabled={saving} onClick={onClose} type="button">取消</ActionButton>
          <ActionButton disabled={saving} icon={<Plus size={16} />} onClick={() => create()} tone="primary" type="button">{saving ? '正在创建' : '创建并编辑'}</ActionButton>
        </>
      }
      onClose={onClose}
      open={open}
      title="新建 CTF 题目"
      wide
    >
      <div className={layout.stack}>
        {failure ? <InlineFeedback tone="danger">{failure}</InlineFeedback> : null}
        <div className={layout.pair}>
          <TextField autoFocus label="题目名称" maxLength={128} onValueChange={(value) => setDraft((current) => ({ ...current, title: value }))} required value={draft.title} />
          <PopoverField
            label="题目分类" options={challengeCategoryOptions} value={draft.category}
            onChange={value => setDraft(current => ({ ...current, category: value as ChallengeCategory }))}
          />
          <PopoverField
            label="题目类型" options={challengeTypeOptions} value={draft.type}
            onChange={value => setType(value as ChallengeType)}
          />
          {container && (
            <ChallengeTemplateFields
              environment={draft.environment}
              templateId={draft.templateId}
              templates={templates}
              required
              onEnvironmentChange={environment => setDraft(current => ({ ...current, environment, templateId: null }))}
              onTemplateChange={template => setDraft(current => ({ ...current, templateId: template?.id ?? null }))}
            />
          )}
          {draft.environment === EnvironmentType.Docker && (
            <NumericField
              label="暴露端口"
              onValueChange={exposePort => setDraft(current => ({ ...current, exposePort }))}
              placeholder="1–65535"
              value={draft.exposePort}
            />
          )}
        </div>
      </div>
    </VNextDialog>
  )
}
