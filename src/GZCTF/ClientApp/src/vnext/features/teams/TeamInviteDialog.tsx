import { Check, Clipboard, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { ActionButton, InlineFeedback, VNextConfirmDialog, VNextDialog } from '../../shared'
import styles from './TeamInviteDialog.module.css'
import type { useTeamWorkspaceController } from './useTeamWorkspaceController'

export function TeamInviteDialog({
  controller: c,
  onClose,
}: {
  controller: ReturnType<typeof useTeamWorkspaceController>
  onClose: () => void
}) {
  const [refreshOpen, setRefreshOpen] = useState(false)
  const [copy, setCopy] = useState<'copied' | 'failed' | null>(null)
  async function copyCode() {
    if (!c.inviteCode) return
    try {
      await navigator.clipboard.writeText(c.inviteCode)
      setCopy('copied')
    } catch {
      setCopy('failed')
    }
  }

  return (
    <>
      <VNextDialog open title="邀请队员" description="将邀请码发给队友，即可加入当前战队。" onClose={onClose}>
        {c.inviteError ? (
          <div className={styles.invite}>
            <InlineFeedback tone="danger">邀请码读取失败。</InlineFeedback>
            <ActionButton onClick={() => c.retryInvite()} tone="ghost">
              重试
            </ActionButton>
          </div>
        ) : c.inviteCode ? (
          <div className={styles.invite}>
            <input
              aria-label="邀请码"
              className={styles.code}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
              value={c.inviteCode}
            />
            <div className={styles.actions}>
              <ActionButton
                disabled={c.submitting}
                icon={copy === 'copied' ? <Check size={15} /> : <Clipboard size={15} />}
                onClick={copyCode}
                shape="pill"
                tone="primary"
              >
                {copy === 'copied' ? '已复制' : '复制邀请码'}
              </ActionButton>
              <ActionButton
                disabled={c.submitting}
                icon={<RefreshCw size={15} />}
                onClick={() => setRefreshOpen(true)}
                shape="pill"
                tone="ghost"
              >
                刷新邀请码
              </ActionButton>
            </div>
            {copy === 'failed' && <InlineFeedback tone="danger">复制失败，可选中上方邀请码手动复制。</InlineFeedback>}
          </div>
        ) : (
          <p className={styles.note} role="status">
            正在读取邀请码…
          </p>
        )}
        {c.feedback?.tone === 'danger' && !refreshOpen && (
          <InlineFeedback tone="danger">{c.feedback.message}</InlineFeedback>
        )}
      </VNextDialog>
      <VNextConfirmDialog
        open={refreshOpen}
        title="刷新邀请码？"
        confirmLabel="确认刷新"
        tone="primary"
        message={
          <>
            刷新后，之前分享的邀请码会立即失效。
            {c.feedback?.tone === 'danger' && (
              <span className={styles.error} role="alert">
                {c.feedback.message}
              </span>
            )}
          </>
        }
        onClose={() => setRefreshOpen(false)}
        onConfirm={async () => {
          setCopy(null)
          return c.refreshInviteCode()
        }}
      />
    </>
  )
}
