import { Plus, ChevronUp, ChevronDown } from 'lucide-react'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { GameType } from '@Api'
import { NumericField, PopoverField, TextAreaField, TextField, ToggleField } from '../../../shared/FormControls'
import { ActionButton, InlineFeedback, VNextDialog } from '../../../shared/Interaction'
import { errorMessage } from '../../../shared/errors'
import { gameAdminApi } from '../api'
import { ToolbarGroup } from '../shared/AdminWorkbench'
import layout from '../shared/EditorLayout.module.css'
import { emptyGameCreateDraft, gameCreatePayload, gameTypeOptions, validateGameCreateDraft } from './gamePresentation'

export function GameCreateDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (gameId: number) => void
}) {
  const formId = useId()
  const [draft, setDraft] = useState(emptyGameCreateDraft)
  const [advanced, setAdvanced] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setDraft(emptyGameCreateDraft())
    setAdvanced(false)
    setFailure(null)
  }, [open])

  const update = <Key extends keyof typeof draft>(field: Key, value: (typeof draft)[Key]) => {
    setDraft((current) => ({ ...current, [field]: value }))
    setFailure(null)
  }

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const issues = validateGameCreateDraft(draft)
    if (issues.length) {
      setFailure(issues[0])
      return
    }
    setSaving(true)
    setFailure(null)
    try {
      const game = await gameAdminApi.create(gameCreatePayload(draft))
      if (!game.id) throw new Error('服务器未返回比赛编号，请先核对赛事列表。')
      onCreated(game.id)
    } catch (requestError) {
      setFailure(errorMessage(requestError, '比赛创建失败。'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <VNextDialog
      closeDisabled={saving}
      description={
        draft.hidden ? '新比赛默认隐藏。配置完成后可在比赛设置中公开。' : '创建后，选手可在赛事目录中看到这场比赛。'
      }
      footer={
        <>
          <ActionButton disabled={saving} onClick={onClose} type="button">
            取消
          </ActionButton>
          <ActionButton
            form={formId}
            icon={<Plus aria-hidden size={16} />}
            loading={saving}
            loadingLabel="正在创建"
            tone="primary"
            type="submit"
          >
            {draft.hidden ? '创建比赛' : '创建并公开'}
          </ActionButton>
        </>
      }
      onClose={onClose}
      open={open}
      title="新建比赛"
    >
      {open && (
        <form className={layout.stack} id={formId} onSubmit={create}>
          <fieldset className={layout.fieldset} disabled={saving}>
            <TextField
              autoFocus
              label="比赛名称"
              maxLength={128}
              onValueChange={(value) => update('title', value)}
              required
              value={draft.title}
            />
            <PopoverField
              label="比赛赛制"
              options={gameTypeOptions}
              onChange={(value) => update('gameType', value as GameType)}
              required
              value={draft.gameType}
            />
            <div className={layout.pair}>
              <TextField
                label="开始时间"
                onValueChange={(value) => update('start', value)}
                required
                type="datetime-local"
                value={draft.start}
              />
              <TextField
                label="结束时间"
                min={draft.start}
                onValueChange={(value) => update('end', value)}
                required
                type="datetime-local"
                value={draft.end}
              />
            </div>
            <ToolbarGroup>
              <ActionButton
                type="button"
                tone="ghost"
                size="sm"
                aria-expanded={advanced}
                aria-controls={formId + '-advanced'}
                onClick={() => setAdvanced(!advanced)}
                icon={advanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              >
                高级选项
              </ActionButton>
            </ToolbarGroup>
            <div id={formId + '-advanced'} hidden={!advanced}>
              <div className={layout.stack}>
                <TextAreaField
                  label="比赛摘要"
                  maxLength={512}
                  onValueChange={(value) => update('summary', value)}
                  rows={3}
                  value={draft.summary}
                />
                <div className={layout.pair}>
                  <NumericField
                    hint="0 表示不限制。"
                    label="队伍人数上限"
                    onValueChange={(value) => update('teamMemberCountLimit', Number(value))}
                    placeholder="不限"
                    value={draft.teamMemberCountLimit || ''}
                  />
                  <NumericField
                    hint="每支队伍同时运行的题目实例数量。"
                    label="实例数量上限"
                    onValueChange={(value) => update('containerCountLimit', Number(value))}
                    placeholder="不限"
                    value={draft.containerCountLimit || ''}
                  />
                </div>
                <TextField
                  hint="留空表示不要求邀请码。"
                  label="比赛邀请码"
                  maxLength={32}
                  onValueChange={(value) => update('inviteCode', value)}
                  value={draft.inviteCode}
                />
                <ToggleField
                  checked={draft.acceptWithoutReview}
                  description="关闭时，管理员需要审核报名申请。"
                  label="报名自动通过"
                  onChange={(checked) => update('acceptWithoutReview', checked)}
                />
                <ToggleField
                  checked={draft.practiceMode}
                  description="比赛结束后仍允许已报名选手访问。"
                  label="练习模式"
                  onChange={(checked) => update('practiceMode', checked)}
                />
                <ToggleField
                  checked={draft.isTest}
                  label="测试比赛"
                  onChange={(checked) => update('isTest', checked)}
                />
                <ToggleField
                  checked={draft.hidden}
                  description="隐藏比赛不会出现在选手赛事目录中。"
                  label="创建后保持隐藏"
                  onChange={(checked) => update('hidden', checked)}
                />
              </div>
            </div>
          </fieldset>
          {failure && <InlineFeedback tone="danger">{failure}</InlineFeedback>}
        </form>
      )}
    </VNextDialog>
  )
}
