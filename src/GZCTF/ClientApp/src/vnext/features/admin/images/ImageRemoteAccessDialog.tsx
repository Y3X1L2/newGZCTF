import { useState } from 'react'
import useSWR from 'swr'
import { ImageType, OSType } from '@Api'
import {
  ActionButton,
  DataState,
  InlineFeedback,
  NumericField,
  PasswordField,
  TextField,
  ToggleField,
  VNextDialog,
} from '../../../shared'
import { imageTemplateAdminApi, type ImageTemplateSummary } from '../api'
import layout from '../shared/EditorLayout.module.css'
import { useAdminSubmission } from '../shared/useAdminSubmission'

export function ImageRemoteAccessDialog({
  template,
  onClose,
}: {
  template: ImageTemplateSummary
  onClose: () => void
}) {
  const request = useSWR(['image-remote-access', template.id], () => imageTemplateAdminApi.remoteAccess(template.id), {
    revalidateOnFocus: false,
  })
  const { saving, failure, submit } = useAdminSubmission()
  const [enabledDraft, setEnabled] = useState<boolean>()
  const [usernameDraft, setUsername] = useState<string>()
  const [portDraft, setPort] = useState<string>()
  const [credential, setCredential] = useState('')
  const [clearCredential, setClearCredential] = useState(false)
  const current = request.data
  const windows = template.osType === OSType.Windows
  const terminal = template.imageType === ImageType.Docker
  const enabled = enabledDraft ?? current?.enabled ?? false
  const username = usernameDraft ?? current?.username ?? ''
  const port =
    portDraft ?? String(windows && !current?.enabled && !current?.hasCredential ? 3389 : (current?.port ?? ''))
  const validPort = Number.isInteger(Number(port)) && Number(port) >= 1 && Number(port) <= 65535
  const canSave =
    current &&
    !request.error &&
    (terminal || !enabled || (validPort && username.trim() && (current.hasCredential || credential.trim())))

  function save() {
    if (!canSave || !current) return
    return submit(async () => {
      const updated = await imageTemplateAdminApi.updateRemoteAccess(template.id, {
        enabled,
        protocol: terminal ? 'containerTerminal' : windows ? 'rdp' : 'ssh',
        port: terminal ? 1 : validPort ? Number(port) : current.port,
        username: terminal ? null : username,
        credential: credential || null,
        clearCredential,
      })
      await request.mutate(updated, false)
      onClose()
    }, '保存失败。')
  }

  return (
    <VNextDialog
      open
      title={'配置 ' + template.name + ' 的远程访问'}
      onClose={onClose}
      closeDisabled={saving}
      footer={
        <>
          <ActionButton disabled={saving} onClick={onClose}>
            取消
          </ActionButton>
          <ActionButton disabled={!canSave} loading={saving} onClick={save} tone="primary">
            保存
          </ActionButton>
        </>
      }
    >
      {request.error ? (
        <DataState
          error={request.error}
          title="无法读取运维配置"
          action={<ActionButton onClick={() => request.mutate()}>重试</ActionButton>}
        />
      ) : !current ? (
        <DataState loading title="正在读取运维配置" />
      ) : (
        <div className={layout.stack}>
          <ToggleField
            checked={enabled}
            label="启用远程访问"
            disabled={saving}
            onChange={setEnabled}
            description={
              terminal
                ? '容器使用平台网页终端，无需保存镜像账号。'
                : '设置可能影响已有环境。虚拟机内的账号和密码需单独修改。'
            }
          />
          {enabled && !terminal && (
            <>
              <div className={layout.pair}>
                <NumericField
                  label="端口"
                  required
                  disabled={saving}
                  onValueChange={setPort}
                  value={port}
                  error={validPort ? undefined : '请输入 1 至 65535 的整数。'}
                />
                <TextField label="用户名" required disabled={saving} onValueChange={setUsername} value={username} />
              </div>
              <PasswordField
                label={windows ? '密码' : '密码或私钥'}
                autoComplete="new-password"
                disabled={saving || clearCredential}
                onValueChange={setCredential}
                placeholder={current.hasCredential ? '留空保持现有凭据' : '首次启用必须填写'}
                value={credential}
              />
              {current.hasCredential && (
                <ToggleField
                  label="清除已保存凭据"
                  disabled={saving}
                  checked={clearCredential}
                  onChange={(clear) => {
                    setClearCredential(clear)
                    if (clear) setCredential('')
                  }}
                />
              )}
            </>
          )}
          {failure && <InlineFeedback tone="danger">{failure}</InlineFeedback>}
        </div>
      )}
    </VNextDialog>
  )
}
