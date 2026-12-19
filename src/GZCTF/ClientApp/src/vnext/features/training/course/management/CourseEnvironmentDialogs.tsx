import { useState } from 'react'
import {
  ActionButton,
  FileField,
  InlineFeedback,
  PasswordField,
  PopoverField,
  TextField,
  VNextDialog,
} from '../../../../shared'
import { errorMessage } from '../../../../shared/errors'
import { courseEnvironmentApi } from '../../api/courseEnvironmentApi'
import styles from './CourseManagement.module.css'

const actions = {
  register: {
    title: '注册 Docker 镜像',
    submit: '注册并拉取',
    success: 'Docker 镜像已注册，后台正在拉取和同步。',
    description: undefined,
  },
  docker: {
    title: '上传 Docker 镜像包',
    submit: '上传并导入',
    success: 'Docker 镜像包已上传，导入任务已经开始。',
    description: '上传由 docker save 导出的 tar、tar.gz 或 tgz 文件。',
  },
  vm: {
    title: '上传虚拟机模板',
    submit: '上传并导入',
    success: 'VM 镜像已上传，导入任务已经开始。',
    description: '普通模式上传单个虚拟磁盘，归档模式用于包含描述文件和磁盘的模板包。',
  },
  local: {
    title: '从服务器目录导入',
    submit: '导入课程',
    success: '服务器本地镜像已加入当前课程。',
    description: '路径必须位于服务器允许导入的镜像目录中，不接受客户端本机路径。',
  },
}

export type CourseEnvironmentDialog = keyof typeof actions

export function EnvironmentTemplateDialog({
  courseId,
  dialog,
  onSaved,
  onClose,
}: {
  courseId: number
  dialog: CourseEnvironmentDialog
  onSaved: (message: string) => void
  onClose: () => void
}) {
  const action = actions[dialog]
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')
  const [name, setName] = useState('')
  const [registryUrl, setRegistryUrl] = useState('')
  const [registryAuth, setRegistryAuth] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [sourceImage, setSourceImage] = useState('')
  const [vmArchive, setVmArchive] = useState('false')
  const [localPath, setLocalPath] = useState('')

  const ready = {
    register: name.trim() && registryUrl.trim(),
    docker: name.trim() && file,
    vm: file,
    local: localPath.trim(),
  }[dialog]

  async function submit() {
    if (!ready || saving) return
    setSaving(true)
    setFailure('')
    try {
      switch (dialog) {
        case 'register':
          await courseEnvironmentApi.registerDocker(courseId, {
            name: name.trim(),
            registryUrl: registryUrl.trim(),
            registryAuth: registryAuth.trim() || null,
          })
          break
        case 'docker':
          if (!file) return
          await courseEnvironmentApi.uploadDocker(courseId, {
            file,
            name: name.trim(),
            sourceImage: sourceImage.trim(),
          })
          break
        case 'vm':
          if (!file) return
          await courseEnvironmentApi.uploadVm(courseId, file, vmArchive === 'true')
          break
        case 'local':
          await courseEnvironmentApi.importLocal(courseId, {
            localPath: localPath.trim(),
            displayName: name.trim() || null,
          })
          break
      }
      onSaved(action.success)
    } catch (error) {
      setFailure(errorMessage(error, action.title + '失败。'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <VNextDialog
      open
      wide
      title={action.title}
      description={action.description}
      closeDisabled={saving}
      onClose={onClose}
      footer={
        <>
          <ActionButton onClick={onClose} disabled={saving}>
            取消
          </ActionButton>
          <ActionButton tone="primary" loading={saving} disabled={!ready || saving} onClick={submit}>
            {action.submit}
          </ActionButton>
        </>
      }
    >
      {failure && <InlineFeedback tone="danger">{failure}</InlineFeedback>}
      <div className={styles.formGrid}>
        {dialog === 'register' && (
          <>
            <TextField label="显示名称" onValueChange={setName} required value={name} />
            <TextField label="镜像地址" onValueChange={setRegistryUrl} required value={registryUrl} />
            <PasswordField
              autoComplete="off"
              hint="私有仓库认证信息，可留空。"
              label="Registry 认证"
              onValueChange={setRegistryAuth}
              value={registryAuth}
            />
          </>
        )}
        {dialog === 'docker' && (
          <>
            <TextField label="模板名称" onValueChange={setName} required value={name} />
            <TextField
              hint="可选，用于记录镜像包原始标签。"
              label="原始镜像名"
              onValueChange={setSourceImage}
              value={sourceImage}
            />
            <FileField
              accept=".tar,.tgz,.gz,application/x-tar,application/gzip"
              file={file}
              label="Docker 镜像包"
              onChange={setFile}
            />
          </>
        )}
        {dialog === 'vm' && (
          <>
            <PopoverField
              label="上传模式"
              onChange={setVmArchive}
              value={vmArchive}
              options={[
                { value: 'false', label: '单个虚拟磁盘' },
                { value: 'true', label: '虚拟机归档包' },
              ]}
            />
            <FileField file={file} label="模板文件" onChange={setFile} />
          </>
        )}
        {dialog === 'local' && (
          <>
            <TextField label="服务器文件路径" onValueChange={setLocalPath} required value={localPath} />
            <TextField label="显示名称" onValueChange={setName} value={name} />
          </>
        )}
      </div>
    </VNextDialog>
  )
}
