import { Eye, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ActionButton, IconButton, VNextConfirmDialog } from '../../../shared'
import { EditDeleteActions } from '../shared/TableActions'
import { TableIdentity } from '../shared/TableIdentity'
import { AwdpService } from '../../awdp/awdpDomain'
import { AdminDataColumn, DataTable, FilterToolbar, StatusBadge } from '../shared/AdminWorkbench'
import styles from './AdminAwdp.module.css'
import { AwdpServiceDrawer } from './AwdpServiceDrawer'
import { awdpServiceWarnings } from './awdpServiceForm'

export function AwdpServicePanel({
  services,
  locked, failure,
  operation,
  onSave,
  onDelete,
}: {
  services: AwdpService[]
  locked: boolean
  failure?: string
  operation: string | null
  onSave: Parameters<typeof AwdpServiceDrawer>[0]['onSave']
  onDelete: (serviceId: number, name: string) => Promise<boolean>
}) {
  const [editor, setEditor] = useState<{ open: boolean; service: AwdpService | null }>({ open: false, service: null })
  const [deleteTarget, setDeleteTarget] = useState<AwdpService | null>(null)
  const columns = useMemo<AdminDataColumn<AwdpService>[]>(
    () => [
      {
        id: 'service',
        header: '服务',
        width: 'wide',
        render: (service) => (
          <TableIdentity title={service.name} detail={service.imageName || '未配置镜像'} />
        ),
      },
      {
        id: 'port',
        header: '端口', visibility: 'tablet',
        width: 'compact',
        render: (service) => <span className={styles.mono}>{service.exposePort}</span>,
      },
      {
        id: 'phase',
        header: '轮次', visibility: 'tablet',
        width: 'medium',
        cellClassName: styles.phase,
        render: (service) => (
          <TableIdentity title={service.totalRounds + ' 轮'} detail={service.attackPhaseMinutes + '+' + service.patchPhaseMinutes + ' 分钟'} />
        ),
      },
      {
        id: 'score',
        header: '计分',
        visibility: 'wide',
        width: 'wide',
        render: (service) => (
          <TableIdentity title={'攻击 ' + service.attackPoints + ' / 修补 ' + service.patchPoints} detail={'SLA ' + service.slaPoints + ' · 扣分 ' + service.serviceAbnormalPenalty} />
        ),
      },
      {
        id: 'config',
        header: '配置状态',
        width: 'medium',
        render: (service) => {
          const warnings = awdpServiceWarnings(service)
          return (
            <StatusBadge tone={warnings.length ? 'warning' : 'success'}>
              {warnings.length ? `${warnings.length} 项缺失` : '配置完整'}
            </StatusBadge>
          )
        },
      },
      {
        id: 'actions',
        header: '操作',
        align: 'right',
        width: 'compact',
        render: service => {
          const open = () => setEditor({ open: true, service })
          return locked
            ? <IconButton size="sm" tone="ghost" label={'查看 ' + service.name} onClick={open}><Eye size={16} /></IconButton>
            : <EditDeleteActions name={service.name} onEdit={open} deleteDisabled={!!operation}
                onDelete={() => setDeleteTarget(service)} />
        },
      },
    ],
    [locked, operation]
  )
  const remove = async () => {
    if (!deleteTarget || locked) return false
    const success = await onDelete(deleteTarget.id, deleteTarget.name)
    if (success) setDeleteTarget(null)
    return success
  }
  return (
    <>
      {!locked && <FilterToolbar>
        <ActionButton icon={<Plus size={16} />} disabled={!!operation}
          onClick={() => setEditor({ open: true, service: null })} tone="primary">创建服务</ActionButton>
      </FilterToolbar>}
      <DataTable
        caption="AWDP 服务配置"
        columns={columns}
        emptyDescription="创建至少一个带 Checker 和 Exp 的服务后才能开始完整 AWDP 流程。"
        emptyTitle="尚未配置 AWDP 服务"
        onRowClick={(service) => setEditor({ open: true, service })}
        rowKey={(service) => service.id}
        rows={services}
      />
      <AwdpServiceDrawer
        locked={locked}
        failure={failure}
        onClose={() => setEditor({ open: false, service: null })}
        onSave={onSave}
        open={editor.open}
        saving={operation?.startsWith('service:') ?? false}
        service={editor.service}
      />
      <VNextConfirmDialog
        confirmationText={deleteTarget?.name}
        description="删除服务会移除其 AWDP 配置；运行中的比赛不应执行此操作。"
        message={deleteTarget ? `确认删除服务“${deleteTarget.name}”。` : ''}
        onClose={() => setDeleteTarget(null)}
        onConfirm={remove}
        open={Boolean(deleteTarget)}
        title="删除 AWDP 服务？"
      />
    </>
  )
}
