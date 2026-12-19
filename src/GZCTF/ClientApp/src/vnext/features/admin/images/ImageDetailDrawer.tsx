import { Trash2, Wrench } from 'lucide-react'
import { useState } from 'react'
import useSWR from 'swr'
import type { ImageStatus } from '@Api'
import { ActionButton, DataState, DetailDrawer, InlineFeedback, StatusBadge, VNextConfirmDialog } from '../../../shared'
import { imageTemplateAdminApi, type ImageTemplateSummary } from '../api'
import { AdminFact } from '../shared/AdminFact'
import layout from '../shared/EditorLayout.module.css'
import { formatAdminDate, formatBytes } from '../shared/adminFormat'
import { imageOsLabel, imageStatusMeta, imageTypeLabel } from '../shared/imageDisplay'
import { ImageRemoteAccessDialog } from './ImageRemoteAccessDialog'

export function ImageStatusBadge({ status }: { status: ImageStatus }) {
  const meta = imageStatusMeta(status)
  return (
    <StatusBadge pulse={meta.active} tone={meta.tone}>
      {meta.label}
    </StatusBadge>
  )
}

export function ImageDetailDrawer({
  image,
  editAccess,
  onEditAccess,
  onClose,
  onDeleted,
}: {
  image: ImageTemplateSummary
  editAccess: boolean
  onEditAccess: (open: boolean) => void
  onClose: () => void
  onDeleted: () => Promise<unknown>
}) {
  const [deleting, setDeleting] = useState(false)
  const request = useSWR(['vnext:admin:image-detail', image.id], () => imageTemplateAdminApi.detail(image.id), {
    revalidateOnFocus: false,
    refreshInterval: (data) => (imageStatusMeta(data?.status).active ? 5000 : 0),
  })
  const detail = request.data
  const denied = image.canManage === false || detail?.canManage === false
  const editable = detail && !request.error && !denied

  return (
    <>
      <DetailDrawer
        open
        title={image.name}
        description={'模板 #' + image.id}
        onClose={onClose}
        footer={
          editable && (
            <div className={layout.heading}>
              <ActionButton tone="danger" icon={<Trash2 size={16} />} onClick={() => setDeleting(true)}>
                删除模板
              </ActionButton>
              <ActionButton icon={<Wrench size={16} />} onClick={() => onEditAccess(true)}>
                配置运维入口
              </ActionButton>
            </div>
          )
        }
      >
        <div className={layout.stack}>
          {editAccess && denied && (
            <InlineFeedback tone="danger">当前账号无权修改该镜像模板的运维入口。</InlineFeedback>
          )}
          {request.error ? (
            <DataState
              title="模板详情加载失败"
              error={request.error}
              action={<ActionButton onClick={() => request.mutate()}>重试</ActionButton>}
            />
          ) : !detail ? (
            <DataState loading title="正在读取模板详情" />
          ) : (
            <>
              {detail.errorMessage && <InlineFeedback tone="danger">{detail.errorMessage}</InlineFeedback>}
              <dl className={layout.facts}>
                <AdminFact label="模板状态" value={<ImageStatusBadge status={detail.status} />} />
                <AdminFact label="镜像类型" value={imageTypeLabel(detail.imageType)} />
                <AdminFact label="操作系统" value={imageOsLabel(detail.osType)} />
                <AdminFact label="文件大小" value={formatBytes(detail.fileSize)} />
                <AdminFact label="登记时间" value={formatAdminDate(detail.uploadedAt, false)} wide />
                <AdminFact label="镜像引用" value={detail.registryUrl} wide />
                <AdminFact label="镜像 Hash" value={detail.imageHash} wide />
                <AdminFact label="说明" value={detail.description} wide />
              </dl>
            </>
          )}
        </div>
      </DetailDrawer>
      {editable && editAccess && <ImageRemoteAccessDialog template={detail} onClose={() => onEditAccess(false)} />}
      <VNextConfirmDialog
        open={deleting && !!editable}
        title={'删除 ' + image.name + '？'}
        confirmLabel="删除模板"
        confirmationText={image.name}
        message="模板文件和登记记录将被删除。仍被题目、课程或运行环境引用的模板无法删除。"
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          if (!editable) return false
          await imageTemplateAdminApi.delete(image.id)
          onClose()
          await onDeleted()
        }}
      />
    </>
  )
}
