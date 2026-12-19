import { ImageStatus, ImageType, OSType } from '@Api'

export function imageTypeLabel(type?: ImageType) {
  if (type === ImageType.Docker) return 'Docker'
  if (type === ImageType.Qcow2) return 'QCOW2'
  if (type === ImageType.Ova) return 'OVA'
  return type === ImageType.Vmdk ? 'VMDK' : '未知格式'
}

export function imageOsLabel(os?: OSType) {
  if (os === OSType.Windows) return 'Windows'
  return os === OSType.Linux ? 'Linux' : '未知系统'
}

export function imageStatusMeta(status?: ImageStatus) {
  if (status === ImageStatus.Ready) return { label: '可用', tone: 'success' as const, active: false }
  if (status === ImageStatus.Importing) return { label: '处理中', tone: 'info' as const, active: true }
  if (status === ImageStatus.Error) return { label: '异常', tone: 'danger' as const, active: false }
  if (status === ImageStatus.Deleting) return { label: '删除中', tone: 'warning' as const, active: true }
  return { label: '未知', tone: 'neutral' as const, active: false }
}

export const imageTypeOptions = [ImageType.Docker, ImageType.Qcow2, ImageType.Ova, ImageType.Vmdk].map((type) => ({
  value: String(type),
  label: imageTypeLabel(type),
}))
export const imageOsOptions = [OSType.Linux, OSType.Windows].map((os) => ({
  value: String(os),
  label: imageOsLabel(os),
}))
export const imageStatusOptions = [
  ImageStatus.Ready,
  ImageStatus.Importing,
  ImageStatus.Error,
  ImageStatus.Deleting,
].map((status) => ({ value: String(status), label: imageStatusMeta(status).label }))
