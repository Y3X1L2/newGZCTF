import { Crown, Save, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { TeamInfoModel } from '@Api'
import { ActionButton, EditorSection, TextAreaField, TextField } from '../../shared'
import { PopoverSelect } from '../../shared/PopoverSelect'
import { TeamAvatar } from './TeamAvatar'
import type { TeamConfirmation } from './TeamConfirmationDialog'
import styles from './TeamPanels.module.css'

interface TeamSettingsPanelProps {
  team: TeamInfoModel
  editName: string
  editBio: string
  avatarFile: File | null
  submitting: boolean
  onEditName: (value: string) => void
  onEditBio: (value: string) => void
  onAvatarFile: (file: File | null) => void
  onSave: () => Promise<void>
  onUploadAvatar: () => Promise<void>
  onConfirm: (confirmation: TeamConfirmation) => void
}

export function TeamSettingsPanel({
  team,
  editName,
  editBio,
  avatarFile,
  submitting,
  onEditName,
  onEditBio,
  onAvatarFile,
  onSave,
  onUploadAvatar,
  onConfirm,
}: TeamSettingsPanelProps) {
  const input = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string>()
  const [successorId, setSuccessorId] = useState('')
  const successors = (team.members ?? []).flatMap(({ id, userName, captain }) =>
    id && !captain ? [{ value: id, label: userName || '未命名用户' }] : []
  )
  const successor = successors.find(({ value }) => value === successorId) ?? successors[0]
  useEffect(() => {
    if (!avatarFile) {
      if (input.current) input.current.value = ''
      setPreview(undefined)
      return
    }
    const url = URL.createObjectURL(avatarFile)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [avatarFile])
  return (
    <div className={styles.settings}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (editName.trim() && !submitting) void onSave()
        }}
      >
        <EditorSection className={styles.group} title="战队资料">
          <TextField label="战队名称" maxLength={20} required value={editName} onValueChange={onEditName} />
          <TextAreaField label="战队宣言" maxLength={72} rows={3} value={editBio} onValueChange={onEditBio} />
          <div className={styles.actions}>
            <ActionButton
              icon={<Save size={15} />}
              disabled={submitting || !editName.trim()}
              shape="pill"
              tone="primary"
              type="submit"
            >
              保存资料
            </ActionButton>
          </div>
        </EditorSection>
      </form>
      <EditorSection className={styles.group} title="战队头像">
        <div className={styles.avatarRow}>
          <TeamAvatar large team={{ id: team.id, avatar: preview ?? team.avatar }} />
          <div className={styles.actions}>
            <label className={styles.fileButton}>
              选择图片
              <input
                accept="image/*"
                className={styles.fileInput}
                disabled={submitting}
                onChange={(event) => onAvatarFile(event.currentTarget.files?.[0] ?? null)}
                ref={input}
                type="file"
              />
            </label>
            <ActionButton
              disabled={!avatarFile || submitting}
              icon={<Upload size={15} />}
              onClick={onUploadAvatar}
              shape="pill"
            >
              上传
            </ActionButton>
            {avatarFile && <span className={styles.note}>{avatarFile.name}</span>}
          </div>
        </div>
      </EditorSection>
      {successor && (
        <EditorSection className={styles.group} title="移交队长" description="新队长将接管战队资料、名册和入队审核。">
          <div className={styles.actions}>
            {successors.length === 1 ? (
              <span>{successor.label}</span>
            ) : (
              <PopoverSelect label="新任队长" options={successors} value={successor.value} onChange={setSuccessorId} />
            )}
            <ActionButton
              disabled={submitting}
              icon={<Crown size={14} />}
              onClick={() => onConfirm({ kind: 'transfer', userId: successor.value, memberName: successor.label })}
              shape="pill"
              size="sm"
              tone="ghost"
            >
              移交队长
            </ActionButton>
          </div>
        </EditorSection>
      )}
      <EditorSection className={styles.group} title="解散战队" description="解散后，战队和成员关系将无法恢复。">
        <div className={styles.actions}>
          <ActionButton
            disabled={submitting}
            icon={<Trash2 size={15} />}
            onClick={() => onConfirm({ kind: 'delete' })}
            shape="pill"
            tone="danger"
          >
            解散战队
          </ActionButton>
        </div>
      </EditorSection>
    </div>
  )
}
