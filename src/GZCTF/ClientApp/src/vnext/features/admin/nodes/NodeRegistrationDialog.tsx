import { useEffect, useState } from 'react'
import {
  ActionButton,
  DataState,
  EditorSection,
  InlineFeedback,
  PasswordField,
  TextField,
  VNextDialog,
} from '../../../shared'
import { errorMessage } from '../../../shared/errors'
import { nodeAdminApi, type NodeDeployResult } from '../api'
import { AdminFact } from '../shared/AdminFact'
import layout from '../shared/EditorLayout.module.css'

const steps = ['连接信息', '检测说明', '配置预览', '部署确认', '注册结果']

export function NodeRegistrationDialog({
  open,
  onClose,
  onCompleted,
}: {
  open: boolean
  onClose: () => void
  onCompleted: () => void | Promise<void>
}) {
  const [step, setStep] = useState(0)
  const [hostAddress, setHostAddress] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [nodeName, setNodeName] = useState('')
  const [deploying, setDeploying] = useState(false)
  const [result, setResult] = useState<NodeDeployResult | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    if (open) return
    setStep(0)
    setHostAddress('')
    setUsername('')
    setPassword('')
    setNodeName('')
    setDeploying(false)
    setResult(null)
    setFailure(null)
  }, [open])

  const deploy = async () => {
    setStep(4)
    setDeploying(true)
    setFailure(null)
    setResult(null)
    try {
      const response = await nodeAdminApi.register({
        hostAddress: hostAddress.trim(),
        username: username.trim(),
        password,
        nodeName: nodeName.trim() || null,
      })
      if (!response.success) {
        setFailure(response.message || '节点部署未完成。')
        return
      }
      setResult(response)
    } catch (deployError) {
      setFailure(errorMessage(deployError, '节点部署失败。'))
      return
    } finally {
      setDeploying(false)
    }
    try {
      await onCompleted()
    } catch {
      setFailure('节点列表刷新失败，请在列表页刷新。')
    }
  }

  const next = () => {
    if (step === 3) void deploy()
    else setStep((current) => Math.min(4, current + 1))
  }

  const canContinue = step > 0 || Boolean(hostAddress.trim() && username.trim() && password)

  return (
    <VNextDialog
      footer={
        <>
          {step > 0 && step < 4 ? (
            <ActionButton onClick={() => setStep((current) => current - 1)} type="button">
              上一步
            </ActionButton>
          ) : null}
          <ActionButton disabled={deploying} onClick={onClose} type="button">
            {result ? '关闭' : '取消'}
          </ActionButton>
          {step < 4 ? (
            <ActionButton disabled={!canContinue || deploying} onClick={next} tone="primary" type="button">
              {step === 3 ? '开始部署' : '下一步'}
            </ActionButton>
          ) : null}
        </>
      }
      onClose={() => {
        if (!deploying) onClose()
      }}
      open={open}
      title="添加运行节点"
      wide
    >
      <EditorSection
        title={steps[step]}
        actions={
          <span className={layout.note}>
            {step + 1} / {steps.length}
          </span>
        }
      >
        {step === 0 ? (
          <div className={layout.pair}>
            <TextField label="服务器地址" onValueChange={setHostAddress} required value={hostAddress} />
            <TextField
              autoComplete="username"
              label="SSH 用户名"
              onValueChange={setUsername}
              required
              value={username}
            />
            <PasswordField
              autoComplete="current-password"
              label="SSH 密码"
              onValueChange={setPassword}
              required
              value={password}
            />
            <TextField hint="留空时使用服务器主机名。" label="节点名称" onValueChange={setNodeName} value={nodeName} />
          </div>
        ) : null}

        {step === 1 && (
          <InlineFeedback>
            提交部署后，服务端将检查 SSH 连接和 sudo 权限、Docker 和 KVM 运行条件、软件源、Agent
            端口、镜像仓库连通性及公网端口池。
          </InlineFeedback>
        )}
        {step === 2 && (
          <dl className={layout.facts}>
            <AdminFact label="目标服务器" value={hostAddress.trim()} />
            <AdminFact label="登录用户" value={username.trim()} />
            <AdminFact label="节点名称" value={nodeName.trim() || '由服务器主机名确定'} />
          </dl>
        )}
        {step === 3 && (
          <InlineFeedback>将在 {hostAddress.trim()} 安装或更新节点依赖、启动 Agent 并等待节点注册。</InlineFeedback>
        )}
        {deploying && (
          <DataState loading title="节点部署进行中" description="连接、检测、安装和首次心跳可能需要数分钟。" />
        )}
        {result && (
          <InlineFeedback tone="success">
            {result.nodeName || hostAddress.trim()} 已注册。{result.message || '节点标识 ' + result.nodeId}
          </InlineFeedback>
        )}
        {failure && <InlineFeedback tone="danger">{failure}</InlineFeedback>}
      </EditorSection>
    </VNextDialog>
  )
}
