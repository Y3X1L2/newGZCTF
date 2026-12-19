import { Save } from 'lucide-react'
import { ActionButton, EditorActionBar } from '../../../shared'

export function SettingsSaveBar({
  dirty,
  disabled,
  saving,
  label,
  onSave,
}: {
  dirty: boolean
  disabled: boolean
  saving: boolean
  label: string
  onSave: () => void
}) {
  return (
    <EditorActionBar sticky={false} status={dirty ? '存在未保存修改' : '配置已同步'}>
      <ActionButton
        type="button"
        tone="primary"
        disabled={!dirty || disabled}
        loading={saving}
        loadingLabel="保存中"
        icon={<Save size={16} />}
        onClick={onSave}
      >
        {label}
      </ActionButton>
    </EditorActionBar>
  )
}
