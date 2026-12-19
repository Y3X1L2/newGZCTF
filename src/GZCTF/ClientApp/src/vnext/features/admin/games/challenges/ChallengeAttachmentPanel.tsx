import { Download, Link2, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'
import { ChallengeEditDetailModel, ChallengeType, FileType } from '@Api'
import { ToolbarGroup } from '../../../../shared'
import { FileField, TextField } from '../../../../shared/FormControls'
import { ActionButton, InlineFeedback, VNextConfirmDialog } from '../../../../shared/Interaction'
import { isHttpUrl, safeResourceHref } from '../../../../shared/urls'
import { gameAdminApi } from '../../api'
import { useUnsavedChangesWarning } from '../../shared/useUnsavedChangesWarning'
import layout from '../../shared/EditorLayout.module.css'
import { formatBytes } from '../../shared/adminFormat'
import styles from './ChallengeEditorPanels.module.css'
import type { ChallengeEditorFeedback } from './challengeEditorModel'

function attachmentName(url?: string | null) {
  if (!url) return '题目附件'
  try {
    return decodeURIComponent(
      new URL(url, window.location.origin).pathname.split('/').filter(Boolean).at(-1) || '题目附件'
    )
  } catch {
    return '题目附件'
  }
}

export function ChallengeAttachmentPanel({
  challenge,
  gameId,
  onChanged,
  onFeedback,
}: {
  challenge: ChallengeEditDetailModel
  gameId: number
  onChanged: () => Promise<unknown>
  onFeedback: ChallengeEditorFeedback
}) {
  const [file, setFile] = useState<File | null>(null)
  const [remoteUrl, setRemoteUrl] = useState('')
  const [pending, setPending] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  useUnsavedChangesWarning(Boolean(file || remoteUrl.trim()))

  if (challenge.type === ChallengeType.DynamicAttachment) {
    return (
      <InlineFeedback>
        <strong>动态附件由 Flag 管理</strong>
        <div>每条 Flag 绑定一份本地文件或外部链接，平台按队伍分配对应附件。请在下方 Flag 管理中添加。</div>
      </InlineFeedback>
    )
  }

  const bindLocal = async () => {
    if (!file || !challenge.id) return
    setPending(true)
    try {
      const uploaded = await gameAdminApi.uploadAsset(file)
      await gameAdminApi.updateAttachment(gameId, challenge.id, {
        attachmentType: FileType.Local,
        fileHash: uploaded.hash,
      })
      await onChanged()
      setFile(null)
      onFeedback('success', `${file.name} 已上传并绑定。`)
    } catch (requestError) {
      onFeedback('danger', requestError instanceof Error ? requestError.message : '本地附件绑定失败。')
    } finally {
      setPending(false)
    }
  }

  const bindRemote = async () => {
    const value = remoteUrl.trim()
    if (!challenge.id) return
    if (!isHttpUrl(value)) {
      onFeedback('danger', '请输入有效的 HTTP 或 HTTPS 附件地址。')
      return
    }
    setPending(true)
    try {
      await gameAdminApi.updateAttachment(gameId, challenge.id, {
        attachmentType: FileType.Remote,
        remoteUrl: value,
      })
      await onChanged()
      setRemoteUrl('')
      onFeedback('success', '外部附件已绑定。')
    } catch (requestError) {
      onFeedback('danger', requestError instanceof Error ? requestError.message : '外部附件绑定失败。')
    } finally {
      setPending(false)
    }
  }

  const clear = async () => {
    if (!challenge.id) return false
    setPending(true)
    try {
      await gameAdminApi.updateAttachment(gameId, challenge.id, { attachmentType: FileType.None })
      await onChanged()
      onFeedback('success', '题目附件已清除。')
      return true
    } catch (requestError) {
      onFeedback('danger', requestError instanceof Error ? requestError.message : '附件清除失败。')
      return false
    } finally {
      setPending(false)
    }
  }

  const attachment = challenge.attachment
  const downloadUrl = safeResourceHref(attachment?.url)

  return (
    <div className={layout.stack}>
      {attachment?.url ? (
        <div className={styles.attachmentSummary}>
          <div className={styles.identity}>
            <span className={layout.note}>{attachment.type === FileType.Remote ? '外部附件' : '本地附件'}</span>
            <strong className={styles.name}>{attachmentName(attachment.url)}</strong>
            <small className={layout.note}>{attachment.fileSize ? formatBytes(attachment.fileSize) : '大小未知'}</small>
          </div>
          <ToolbarGroup>
            <ActionButton
              icon={<Download size={16} />}
              disabled={!downloadUrl}
              onClick={() => downloadUrl && window.open(downloadUrl, '_blank', 'noopener,noreferrer')}
              type="button"
            >
              检查下载
            </ActionButton>
            <ActionButton
              disabled={pending}
              icon={<Trash2 size={16} />}
              onClick={() => setClearOpen(true)}
              tone="danger"
              type="button"
            >
              清除
            </ActionButton>
          </ToolbarGroup>
        </div>
      ) : (
        <InlineFeedback>尚未绑定附件。</InlineFeedback>
      )}

      <div className={styles.attachmentControls}>
        <div className={styles.bindingBlock}>
          <FileField file={file} label="本地附件" onChange={setFile} />
          <ActionButton
            disabled={!file || pending}
            icon={<Upload size={16} />}
            onClick={() => bindLocal()}
            type="button"
          >
            上传并绑定
          </ActionButton>
        </div>
        <div className={styles.bindingBlock}>
          <TextField
            label="外部附件 URL"
            onValueChange={setRemoteUrl}
            placeholder="https://..."
            type="url"
            value={remoteUrl}
          />
          <ActionButton
            disabled={!remoteUrl.trim() || pending}
            icon={<Link2 size={16} />}
            onClick={() => bindRemote()}
            type="button"
          >
            绑定链接
          </ActionButton>
        </div>
      </div>
      <VNextConfirmDialog
        description="附件记录与本地文件引用会解除绑定。"
        message="清除后选手将无法继续下载当前附件。"
        onClose={() => setClearOpen(false)}
        onConfirm={clear}
        open={clearOpen}
        title="确认清除附件"
      />
    </div>
  )
}
