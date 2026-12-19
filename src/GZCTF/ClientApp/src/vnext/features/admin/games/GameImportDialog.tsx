import { Upload } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { FileField } from '../../../shared/FormControls'
import { ActionButton, InlineFeedback, VNextDialog } from '../../../shared/Interaction'
import { errorMessage } from '../../../shared/errors'
import { gameAdminApi } from '../api'
import { AdminFact } from '../shared/AdminFact'
import layout from '../shared/EditorLayout.module.css'
import { formatBytes } from '../shared/adminFormat'
import { validateGameImportFile } from './gamePresentation'

export function GameImportDialog({
  open,
  onClose,
  onImported,
}: {
  open: boolean
  onClose: () => void
  onImported: (gameId: number) => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [progress, setProgress] = useState(0)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const issues = useMemo(() => (file ? validateGameImportFile(file) : []), [file])

  useEffect(() => {
    if (!open) return
    setFile(null)
    setProgress(0)
    setFailure(null)
  }, [open])

  const submit = async () => {
    if (!file) {
      setFailure('请选择比赛 ZIP 包。')
      return false
    }
    const validation = validateGameImportFile(file)
    if (validation.length) {
      setFailure(validation[0])
      return false
    }
    setSaving(true)
    setFailure(null)
    try {
      const gameId = await gameAdminApi.importGame(file, ({ loaded, total }) => {
        setProgress(total ? Math.round((loaded / total) * 100) : 0)
      })
      onImported(gameId)
      return true
    } catch (requestError) {
      setFailure(errorMessage(requestError, '比赛导入失败。'))
      return false
    } finally {
      setSaving(false)
    }
  }

  return (
    <VNextDialog
      closeDisabled={saving}
      description="导入会立即生效，请确认比赛包来源可信。"
      footer={
        <>
          <ActionButton disabled={saving} onClick={onClose} type="button">
            取消
          </ActionButton>
          <ActionButton
            disabled={saving || !file || issues.length > 0}
            icon={<Upload size={16} />}
            onClick={() => submit()}
            tone="primary"
            type="button"
          >
            {saving ? `正在导入${progress ? ` ${progress}%` : ''}` : '确认导入'}
          </ActionButton>
        </>
      }
      onClose={onClose}
      open={open}
      title="导入比赛"
    >
      <div className={layout.stack}>
        {failure ? <InlineFeedback tone="danger">{failure}</InlineFeedback> : null}
        <FileField
          file={file}
          disabled={saving}
          accept=".zip,application/zip,application/x-zip-compressed"
          label="比赛 ZIP 包"
          onChange={setFile}
        />
        {file ? (
          <dl className={layout.facts}>
            <AdminFact label="大小" value={formatBytes(file.size)} />
            <AdminFact label="类型" value={file.type || '未知'} />
          </dl>
        ) : null}
        {issues.length ? <InlineFeedback tone="danger">{issues[0]}</InlineFeedback> : null}
      </div>
    </VNextDialog>
  )
}
