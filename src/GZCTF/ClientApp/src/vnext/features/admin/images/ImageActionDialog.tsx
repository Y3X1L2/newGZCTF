import { useEffect, useRef, useState, type FormEvent } from 'react'
import { OSType } from '@Api'
import {
  ActionButton,
  FileField,
  InlineFeedback,
  PopoverField,
  ResourceMeter,
  TextField,
  VNextDialog,
} from '../../../shared'
import { imageTemplateAdminApi } from '../api'
import layout from '../shared/EditorLayout.module.css'
import { formatBytes } from '../shared/adminFormat'
import { imageOsOptions } from '../shared/imageDisplay'
import { useAdminSubmission } from '../shared/useAdminSubmission'
import { useDockerRegistry } from './useAdminImages'

const methods = [
  { value: 'docker-register', label: '注册 Docker 镜像', action: '注册模板' },
  { value: 'docker-upload', label: '上传 Docker 归档包', action: '上传模板' },
  { value: 'vm-upload', label: '上传 VM 镜像', action: '上传模板' },
  { value: 'local-import', label: '从服务器导入', action: '导入模板' },
] as const

const vmTypes = [
  { value: 'archive', label: 'VM 压缩包', accept: '.zip,.tar.gz,.tgz,.tar.xz,.txz' },
  { value: 'disk', label: '原始磁盘镜像', accept: '.qcow2,.ova,.vmdk' },
]

export function ImageActionDialog({
  onClose,
  onCompleted,
}: {
  onClose: () => void
  onCompleted: () => Promise<unknown>
}) {
  const [method, setMethod] = useState<(typeof methods)[number]>(methods[0])
  const mode = method.value
  const docker = mode === 'docker-register' || mode === 'docker-upload'
  const upload = mode === 'docker-upload' || mode === 'vm-upload'
  const { registry, error } = useDockerRegistry(docker)
  const [name, setName] = useState('')
  const [reference, setReference] = useState('')
  const [osType, setOsType] = useState(OSType.Linux)
  const [vmType, setVmType] = useState(vmTypes[0])
  const [file, setFile] = useState<File | null>(null)
  const { saving, failure, submit, clearFailure } = useAdminSubmission()
  const [progress, setProgress] = useState<number | null>(null)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const valid = (!docker || !!name.trim()) && (upload ? !!file : !!reference.trim())

  function close() {
    controller.current?.abort()
    onClose()
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!valid || saving) return
    void submit(async () => {
      const displayName = name.trim()
      const source = reference.trim()
      if (mode === 'docker-register') {
        await imageTemplateAdminApi.registerDocker({ name: displayName, registryUrl: source, osType })
      } else if (mode === 'local-import') {
        await imageTemplateAdminApi.importLocal({ localPath: source, displayName: displayName || null })
      } else {
        if (!file) return
        setProgress(null)
        const abort = new AbortController()
        controller.current = abort
        const options = { signal: abort.signal, onProgress: setProgress }
        try {
          if (mode === 'docker-upload') {
            await imageTemplateAdminApi.uploadDockerArchive(
              { file, name: displayName, sourceImage: source || undefined, osType },
              options
            )
          } else if (vmType.value === 'archive') {
            await imageTemplateAdminApi.uploadVmArchive(file, options)
          } else {
            await imageTemplateAdminApi.uploadVm(file, options)
          }
        } finally {
          controller.current = null
        }
        if (abort.signal.aborted) return
      }
      onClose()
      await onCompleted()
    }, '添加模板失败。')
  }

  return (
    <VNextDialog
      open
      title="添加模板"
      onClose={close}
      closeDisabled={saving && !upload}
      footer={
        <>
          <ActionButton onClick={close} disabled={saving && !upload}>
            {saving && upload ? '取消上传' : '取消'}
          </ActionButton>
          <ActionButton loading={saving} disabled={!valid} tone="primary" type="submit" form="image-action-form">
            {method.action}
          </ActionButton>
        </>
      }
    >
      <form className={layout.stack} id="image-action-form" onSubmit={handleSubmit}>
        <PopoverField
          label="添加方式"
          disabled={saving}
          options={methods}
          value={mode}
          onChange={(value) => {
            setMethod(methods.find((item) => item.value === value) ?? methods[0])
            setReference('')
            setFile(null)
            clearFailure()
          }}
        />
        {docker && (
          <>
            <div className={layout.pair}>
              <TextField label="模板名称" onValueChange={setName} required value={name} disabled={saving} />
              <PopoverField
                label="操作系统"
                options={imageOsOptions}
                value={String(osType)}
                onChange={(value) => setOsType(Number(value))}
                disabled={saving}
              />
            </div>
            <TextField
              label={upload ? '源镜像名称' : '镜像引用'}
              required={!upload}
              disabled={saving}
              placeholder={upload ? '可选，用于区分包内的多个镜像' : 'registry.example.com/team/image:tag'}
              value={reference}
              onValueChange={setReference}
            />
            {error ? (
              <InlineFeedback tone="danger">镜像仓库信息加载失败。</InlineFeedback>
            ) : (
              registry && (
                <span className={layout.note}>
                  {registry.enabled ? '镜像仓库 ' + registry.address : '镜像仓库未启用'}
                </span>
              )
            )}
          </>
        )}
        {mode === 'vm-upload' && (
          <PopoverField
            label="上传类型"
            options={vmTypes}
            value={vmType.value}
            disabled={saving}
            onChange={(value) => {
              setVmType(vmTypes.find((item) => item.value === value) ?? vmTypes[0])
              setFile(null)
              clearFailure()
            }}
          />
        )}
        {upload && (
          <FileField
            file={file}
            key={mode + vmType.value}
            label={docker ? 'Docker 归档包' : vmType.label}
            accept={docker ? '.tar,.tar.gz,.tgz' : vmType.accept}
            disabled={saving}
            hint={
              file
                ? formatBytes(file.size)
                : docker && registry?.maxUploadSizeGb
                  ? '单次上限 ' + registry.maxUploadSizeGb + ' GB'
                  : undefined
            }
            onChange={setFile}
          />
        )}
        {mode === 'local-import' && (
          <>
            <TextField
              label="服务器文件路径"
              hint="选择允许导入目录下的 VM 镜像文件。"
              value={reference}
              required
              disabled={saving}
              onValueChange={setReference}
            />
            <TextField label="显示名称" value={name} disabled={saving} onValueChange={setName} />
          </>
        )}
        {saving &&
          upload &&
          (progress === null ? (
            <InlineFeedback>正在准备上传…</InlineFeedback>
          ) : (
            <ResourceMeter
              tone="ink"
              label="上传进度"
              max={1}
              value={progress}
              detail={Math.round(progress * 100) + '%'}
            />
          ))}
        {failure && <InlineFeedback tone="danger">{failure}</InlineFeedback>}
      </form>
    </VNextDialog>
  )
}
