import { useEffect, useMemo, useState } from 'react'
import { Division, ParticipationEditModel, ParticipationInfoModel, ParticipationStatus } from '@Api'
import {
  ActionButton, EditorSection, InlineFeedback, PopoverField, StatusBadge, VNextDrawer, type DrawerRequestClose,
} from '../../../../shared'
import { TableIdentity } from '../../shared/TableIdentity'
import layout from '../../shared/EditorLayout.module.css'
import styles from './ParticipationDetailDrawer.module.css'
import { divisionOptions, participationOptions, participationStatusMeta } from '../gameOperationsPresentation'

export function ParticipationDetailDrawer({
  participation,
  divisions,
  open,
  onClose,
  onSave,
}: {
  participation: ParticipationInfoModel | null
  divisions: Division[]
  open: boolean
  onClose: () => void
  onSave: (participationId: number, payload: ParticipationEditModel) => Promise<boolean>
}) {
  const [status, setStatus] = useState<ParticipationStatus>(ParticipationStatus.Pending)
  const [divisionId, setDivisionId] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !participation) return
    setStatus(participation.status)
    setDivisionId(participation.divisionId?.toString() ?? '')
    setSaving(false)
    setFeedback(null)
  }, [open, participation])

  const registered = useMemo(() => new Set(participation?.registeredMembers ?? []), [participation])
  const current = participation && participationStatusMeta(participation.status)
  const dirty = Boolean(participation && (status !== participation.status || divisionId !== (participation.divisionId?.toString() ?? '')))

  const save = async (requestClose: DrawerRequestClose) => {
    if (!participation || !dirty) return
    setSaving(true)
    setFeedback(null)
    const payload: ParticipationEditModel = {
      status,
      divisionId: status === ParticipationStatus.Rejected || !divisionId ? null : Number(divisionId),
    }
    try {
      if (await onSave(participation.id, payload)) requestClose()
    } catch {
      setFeedback('报名信息更新失败。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <VNextDrawer
      footer={(requestClose) => <><ActionButton disabled={saving} onClick={() => requestClose()} type="button">关闭</ActionButton><ActionButton disabled={saving || !dirty} onClick={() => save(requestClose)} tone="primary" type="button">{saving ? '正在保存' : '保存审核结果'}</ActionButton></>}
      onClose={onClose}
      open={open}
      size="wide"
      title={participation?.team.name ?? '报名详情'}
    >
      {participation && current ? (
        <div className={layout.stack}>
          {feedback ? <InlineFeedback tone="danger">{feedback}</InlineFeedback> : null}
          <EditorSection title="报名信息">
            <div className={styles.facts}>
              <div className={styles.fact}><span className={styles.factLabel}>报名编号</span><strong className={styles.factValue}>#{participation.id}</strong></div>
              <div className={styles.fact}><span className={styles.factLabel}>当前状态</span><StatusBadge tone={current.tone}>{current.label}</StatusBadge></div>
              <div className={styles.fact}><span className={styles.factLabel}>战队成员</span><strong className={styles.factValue}>{participation.team.members?.length ?? 0} 人</strong></div>
              <div className={styles.fact}><span className={styles.factLabel}>报名成员</span><strong className={styles.factValue}>{participation.registeredMembers.length} 人</strong></div>
            </div>
          </EditorSection>
          <EditorSection title="审核决策">
            <div className={layout.pair}>
              <PopoverField
                label="报名状态" options={participationOptions} value={status} disabled={saving}
                onChange={value => {
                  setStatus(value as ParticipationStatus)
                  if (value === ParticipationStatus.Rejected) setDivisionId('')
                }}
              />
              <PopoverField
                label="所属赛区" disabled={saving || status === ParticipationStatus.Rejected}
                options={[{ value: '', label: '未分配赛区' }, ...divisionOptions(divisions)]}
                onChange={setDivisionId} value={status === ParticipationStatus.Rejected ? '' : divisionId}
              />
            </div>
            {status === ParticipationStatus.Accepted && participation.status !== status && (
              <InlineFeedback>保存后将锁定战队，并可能立即创建比赛实例。</InlineFeedback>
            )}
          </EditorSection>
          <EditorSection title="战队成员">
            <div className={styles.memberList}>
              {(participation.team.members ?? []).map((member) => {
                const memberId = member.userId ?? ''
                const isCaptain = participation.team.captainId === memberId
                const isRegistered = registered.has(memberId)
                return (
                  <div className={styles.memberRow} key={memberId || member.userName}>
                    <span className={styles.memberAvatar}>{member.avatar ? <img className={styles.avatarImage} alt="" src={member.avatar} /> : (member.userName?.slice(0, 1) ?? 'U')}</span>
                    <TableIdentity title={(member.userName ?? '未命名用户') + (isCaptain ? ' · 队长' : '')}
                      detail={member.realName || member.email || memberId || '无补充信息'} />
                    <StatusBadge tone={isRegistered ? 'success' : 'neutral'}>{isRegistered ? '参加比赛' : '未报名'}</StatusBadge>
                  </div>
                )
              })}
            </div>
          </EditorSection>
        </div>
      ) : null}
    </VNextDrawer>
  )
}
