import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  ActionButton,
  DetailDrawer,
  EditorSection,
  InlineFeedback,
  StatusBadge,
  VNextConfirmDialog,
} from '../../../shared'
import type { GlobalInstanceItem } from '../api'
import { AdminFact } from '../shared/AdminFact'
import layout from '../shared/EditorLayout.module.css'
import { NodeResourceEntry } from '../shared/NodeResourceEntry'
import { formatAdminDate } from '../shared/adminFormat'
import {
  canDestroyInstance,
  instanceContextLabel,
  instanceKindLabel,
  instanceOwnerLabel,
  instanceStatusMeta,
} from './instancePresentation'

export function InstanceStatus({ instance, pending }: { instance: GlobalInstanceItem; pending: boolean }) {
  const meta = instanceStatusMeta(instance)
  return (
    <StatusBadge pulse={instance.isActive} tone={pending ? 'warning' : meta.tone}>
      {pending ? '销毁确认中' : meta.label}
    </StatusBadge>
  )
}

export function InstanceDetailDrawer({
  instance,
  destroyPending,
  onClose,
  onDestroy,
}: {
  instance: GlobalInstanceItem
  destroyPending: boolean
  onClose: () => void
  onDestroy?: () => Promise<false | void>
}) {
  const [confirming, setConfirming] = useState(false)
  const canRemove = onDestroy && canDestroyInstance(instance)
  return (
    <>
      <DetailDrawer
        open
        title={instance.name}
        description={'实例 #' + instance.id}
        onClose={onClose}
        footer={
          canRemove && (
            <ActionButton
              disabled={destroyPending}
              icon={<Trash2 size={16} />}
              onClick={() => setConfirming(true)}
              tone="danger"
            >
              {destroyPending ? '销毁确认中' : '销毁实例'}
            </ActionButton>
          )
        }
      >
        {destroyPending && <InlineFeedback>销毁请求已提交，正在等待节点确认。</InlineFeedback>}
        <EditorSection title="运行信息" actions={<InstanceStatus instance={instance} pending={destroyPending} />}>
          <dl className={layout.facts}>
            <AdminFact label="实例类型" value={instanceKindLabel(instance.kind)} />
            <AdminFact label="所属节点" value={instance.nodeName} />
            <AdminFact label="所有者" value={instanceOwnerLabel(instance)} />
            <AdminFact label="关联内容" value={instanceContextLabel(instance)} />
            <AdminFact label="开始时间" value={formatAdminDate(instance.startedAt)} />
            <AdminFact
              label={instance.isActive ? '到期时间' : '停止时间'}
              value={formatAdminDate(instance.isActive ? instance.expectedStopAt : instance.stoppedAt)}
            />
            <AdminFact label="持续时间" value={instance.duration} />
            {instance.status !== 'Running' && instance.status !== 'Stopped' && (
              <AdminFact label="节点状态值" value={instance.status} />
            )}
          </dl>
        </EditorSection>
        <EditorSection title="资源信息">
          <dl className={layout.facts}>
            {instance.isActive && instance.entry && (
              <AdminFact label="公开入口" value={<NodeResourceEntry resource={instance} />} wide />
            )}
            <AdminFact label="内部地址" value={instance.ip} />
            <AdminFact label="端口" value={instance.port} />
            <AdminFact label="镜像" value={instance.image} wide />
            <AdminFact label="运行标识" value={instance.runtimeId || instance.id} wide />
            <AdminFact label="提供方" value={instance.providerName} />
            <AdminFact label="操作系统" value={instance.osType} />
          </dl>
        </EditorSection>
      </DetailDrawer>
      <VNextConfirmDialog
        open={confirming && !!canRemove}
        confirmLabel="销毁实例"
        confirmationText={instance.name}
        title={'销毁 ' + instance.name + '？'}
        message={'将终止该实例，释放节点「' + instance.nodeName + '」上的运行容量。实例会保留到节点确认终态。'}
        onClose={() => setConfirming(false)}
        onConfirm={() => (canRemove ? onDestroy() : false)}
      />
    </>
  )
}
