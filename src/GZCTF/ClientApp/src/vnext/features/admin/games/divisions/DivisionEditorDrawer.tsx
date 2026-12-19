import { Dices, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ChallengeInfoModel, Division, GameInfoModel } from '@Api'
import { hasGameSection } from '../gameSections'
import {
  ActionButton, ChoiceControl, EditorSection, IconButton, InlineFeedback,
  PopoverField, TextField, VNextDrawer, type DrawerRequestClose,
} from '../../../../shared'
import { errorMessage } from '../../../../shared/errors'
import { gameOperationsAdminApi } from '../../api'
import layout from '../../shared/EditorLayout.module.css'
import styles from './DivisionEditorDrawer.module.css'
import {
  divisionCreatePayload,
  divisionEditorDraft,
  divisionUpdatePayload,
  generateDivisionInviteCode,
  hasGamePermission,
  permissionOptions,
  toggleGamePermission,
  validateDivisionDraft,
} from './divisionModel'

function PermissionGrid({
  mask,
  challengeScoped,
  disabled,
  onChange,
}: {
  mask: number
  challengeScoped: boolean
  disabled: boolean
  onChange: (mask: number) => void
}) {
  const options = permissionOptions.filter((option) => option.challengeScoped === challengeScoped)
  return (
    <div className={styles.permissionGrid}>
      {options.map((option) => (
        <label className={styles.permissionOption} key={option.value}>
          <ChoiceControl
            checked={hasGamePermission(mask, option.value)}
            disabled={disabled}
            onChange={(event) => onChange(toggleGamePermission(mask, option.value, event.currentTarget.checked))}
          />
          <span className={styles.permissionCopy}>
            <strong className={styles.permissionLabel}>{option.label}</strong>
            <small className={styles.permissionDescription}>{option.description}</small>
          </span>
        </label>
      ))}
    </div>
  )
}

export function DivisionEditorDrawer({
  game,
  division,
  challenges,
  open,
  onClose,
  onSaved,
}: {
  game: GameInfoModel
  division: Division | null
  challenges: ChallengeInfoModel[]
  open: boolean
  onClose: () => void
  onSaved: () => Promise<unknown>
}) {
  const [draft, setDraft] = useState(() => divisionEditorDraft(division))
  const [selectedChallengeId, setSelectedChallengeId] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const ctf = hasGameSection(game.gameType, 'challenges')

  useEffect(() => {
    if (!open) return
    setDraft(divisionEditorDraft(division))
    setSelectedChallengeId('')
    setSaving(false)
    setFeedback(null)
  }, [division, open])

  const challengeMap = useMemo(
    () => new Map(challenges.filter((challenge) => challenge.id).map((challenge) => [challenge.id as number, challenge])),
    [challenges]
  )
  const availableChallenges = useMemo(() => {
    const selected = new Set(draft.challengeConfigs.map((config) => config.challengeId))
    return challenges.filter((challenge) => challenge.id && !selected.has(challenge.id))
  }, [challenges, draft.challengeConfigs])

  const addOverride = () => {
    const challengeId = Number(selectedChallengeId)
    if (!Number.isInteger(challengeId) || challengeId <= 0) return
    setDraft((current) => ({
      ...current,
      challengeConfigs: [...current.challengeConfigs, { challengeId, permissions: current.defaultPermissions }],
    }))
    setSelectedChallengeId('')
  }

  const save = async (requestClose: DrawerRequestClose) => {
    const issues = validateDivisionDraft(draft)
    if (issues.length) {
      setFeedback(issues.join(' '))
      return
    }
    setSaving(true)
    setFeedback(null)
    try {
      if (division) await gameOperationsAdminApi.updateDivision(game.id as number, division.id, divisionUpdatePayload(draft))
      else await gameOperationsAdminApi.createDivision(game.id as number, divisionCreatePayload(draft))
      await onSaved()
      requestClose()
    } catch (requestError) {
      setFeedback(errorMessage(requestError, `赛区${division ? '保存' : '创建'}失败。`))
    } finally {
      setSaving(false)
    }
  }

  return (
    <VNextDrawer
      footer={(requestClose) => <><ActionButton disabled={saving} onClick={() => requestClose()} type="button">取消</ActionButton><ActionButton disabled={saving} onClick={() => save(requestClose)} tone="primary" type="button">{saving ? '正在保存' : division ? '保存赛区' : '创建赛区'}</ActionButton></>}
      onClose={onClose}
      open={open}
      size="wide"
      title={division ? `编辑 ${division.name}` : '新建赛区'}
    >
      <div className={layout.stack}>
        {feedback ? <InlineFeedback tone="danger">{feedback}</InlineFeedback> : null}
        <EditorSection title="赛区身份" description="邀请码为空时不要求赛区邀请码。比赛全局邀请码仍在比赛信息页维护。">
          <div className={layout.pair}>
            <TextField label="赛区名称" maxLength={31} onValueChange={(value) => setDraft((current) => ({ ...current, name: value }))} required value={draft.name} />
            <div className={styles.overrideToolbar}>
              <TextField label="赛区邀请码" maxLength={32} onValueChange={(value) => setDraft((current) => ({ ...current, inviteCode: value }))} value={draft.inviteCode} />
              <ActionButton size="field" disabled={saving} icon={<Dices size={16} />} onClick={() => setDraft((current) => ({ ...current, inviteCode: generateDivisionInviteCode() }))} type="button">生成</ActionButton>
            </div>
          </div>
        </EditorSection>

        <EditorSection title="报名与排名权限">
          <PermissionGrid challengeScoped={false} disabled={saving} mask={draft.defaultPermissions} onChange={(defaultPermissions) => setDraft((current) => ({ ...current, defaultPermissions }))} />
        </EditorSection>

        {ctf ? (
          <EditorSection title="CTF 默认权限" description="这些权限适用于没有单独覆盖的所有 CTF 题目。">
            <PermissionGrid challengeScoped disabled={saving} mask={draft.defaultPermissions} onChange={(defaultPermissions) => setDraft((current) => ({ ...current, defaultPermissions }))} />
          </EditorSection>
        ) : null}

        {ctf ? (
          <EditorSection title="题目权限覆盖">
            <div className={styles.overrideToolbar}>
              <PopoverField
                label="选择题目" onChange={setSelectedChallengeId} value={selectedChallengeId} disabled={saving}
                options={[
                  { value: '', label: '请选择题目' },
                  ...availableChallenges.map(item => ({ value: String(item.id), label: `#${item.id} ${item.title}` })),
                ]}
              />
              <ActionButton size="field" disabled={saving || !selectedChallengeId} icon={<Plus size={16} />} onClick={addOverride} type="button">添加覆盖</ActionButton>
            </div>
            {draft.challengeConfigs.length ? (
              <div className={styles.overrideList}>
                {draft.challengeConfigs.map((config) => (
                  <div className={styles.overrideItem} key={config.challengeId}>
                    <div className={styles.overrideHeader}>
                      <strong className={styles.overrideTitle}>{challengeMap.get(config.challengeId)?.title ?? `未知题目 #${config.challengeId}`}</strong>
                      <IconButton label={`移除题目 #${config.challengeId} 权限覆盖`} size="sm" shape="rounded" tone="ghost" data-danger onClick={() => setDraft((current) => ({ ...current, challengeConfigs: current.challengeConfigs.filter((item) => item.challengeId !== config.challengeId) }))}><Trash2 size={16} /></IconButton>
                    </div>
                    <PermissionGrid challengeScoped disabled={saving} mask={config.permissions} onChange={(permissions) => setDraft((current) => ({ ...current, challengeConfigs: current.challengeConfigs.map((item) => item.challengeId === config.challengeId ? { ...item, permissions } : item) }))} />
                  </div>
                ))}
              </div>
            ) : <InlineFeedback>当前赛区全部题目使用默认权限。</InlineFeedback>}
          </EditorSection>
        ) : null}

        {!ctf ? <InlineFeedback>当前赛制支持设置报名和总体排名权限。</InlineFeedback> : null}
      </div>
    </VNextDrawer>
  )
}
