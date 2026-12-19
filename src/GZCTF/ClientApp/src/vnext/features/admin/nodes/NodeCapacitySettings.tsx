import { Save } from 'lucide-react'
import { type FormEvent, useEffect, useState } from 'react'
import { NodeCapability } from '@Api'
import { EditorSection, NumericField, ToggleField, ToolbarGroup, StatusBadge } from '../../../shared'
import { ActionButton, InlineFeedback } from '../../../shared/Interaction'
import { errorMessage } from '../../../shared/errors'
import type { NodeSummary } from '../api'
import { useUnsavedChangesWarning } from '../shared/useUnsavedChangesWarning'
import layout from '../shared/EditorLayout.module.css'
import { hasNodeCapability } from './useAdminNodes'

export interface NodeCapacitySettingsValue {
  isSchedulable: boolean
  automaticCapacity: boolean
  maxContainers: number
  maxVms: number
}

interface CapacityValidationResult {
  value: NodeCapacitySettingsValue | null
  containerError: string | null
  vmError: string | null
}

function capacityError(value: string, allocated: number, maximum: number, label: string) {
  if (!value.trim()) return `${label}必须是整数。`
  const parsed = Number(value)
  if (!Number.isInteger(parsed)) return `${label}必须是整数。`
  if (parsed < allocated) return `${label}不能低于当前已分配数量 ${allocated}。`
  if (parsed > maximum) return `${label}不能超过 ${maximum}。`
  return null
}

export function validateNodeCapacitySettings(
  maxContainers: string,
  maxVms: string,
  isSchedulable: boolean,
  automaticCapacity: boolean,
  allocatedContainers: number,
  allocatedVms: number
): CapacityValidationResult {
  const containerError = automaticCapacity ? null : capacityError(maxContainers, allocatedContainers, 10000, '容器上限')
  const vmError = automaticCapacity ? null : capacityError(maxVms, allocatedVms, 1000, 'VM 上限')
  return {
    containerError,
    vmError,
    value:
      containerError || vmError
        ? null
        : {
            isSchedulable,
            automaticCapacity,
            maxContainers: Number(maxContainers),
            maxVms: Number(maxVms),
          },
  }
}

export function NodeCapacitySettings({
  node,
  disabled = false,
  onSave,
}: {
  node: NodeSummary
  disabled?: boolean
  onSave: (value: NodeCapacitySettingsValue) => Promise<void>
}) {
  const [maxContainers, setMaxContainers] = useState(String(node.maxContainers))
  const [maxVms, setMaxVms] = useState(String(node.maxVms))
  const [isSchedulable, setIsSchedulable] = useState(node.isSchedulable)
  const [automaticCapacity, setAutomaticCapacity] = useState(node.automaticCapacity)
  const [saving, setSaving] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'danger' | 'success'; message: string } | null>(null)

  useEffect(() => {
    setMaxContainers(String(node.maxContainers))
    setMaxVms(String(node.maxVms))
    setIsSchedulable(node.isSchedulable)
    setAutomaticCapacity(node.automaticCapacity)
    setSubmitted(false)
    setFeedback(null)
  }, [node.id, node.isSchedulable, node.automaticCapacity, node.maxContainers, node.maxVms])

  const validation = validateNodeCapacitySettings(
    maxContainers,
    maxVms,
    isSchedulable,
    automaticCapacity,
    node.allocatedContainers,
    node.allocatedVms
  )
  const unchanged =
    validation.value?.maxContainers === node.maxContainers &&
    validation.value.maxVms === node.maxVms &&
    validation.value.isSchedulable === node.isSchedulable &&
    validation.value.automaticCapacity === node.automaticCapacity

  useUnsavedChangesWarning(!unchanged)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    setFeedback(null)
    if (!validation.value || saving) return

    setSaving(true)
    try {
      await onSave(validation.value)
      setSubmitted(false)
      setFeedback({ tone: 'success', message: '节点调度容量已更新。' })
    } catch (reason) {
      setFeedback({ tone: 'danger', message: errorMessage(reason, '节点容量保存失败。') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)}>
      <EditorSection
        title="调度容量配置"
        actions={
          <ToolbarGroup>
            <StatusBadge tone={hasNodeCapability(node.capabilities, NodeCapability.Docker) ? 'success' : 'neutral'}>
              {hasNodeCapability(node.capabilities, NodeCapability.Docker) ? '支持 Docker' : '无 Docker'}
            </StatusBadge>
            <StatusBadge tone={hasNodeCapability(node.capabilities, NodeCapability.Kvm) ? 'success' : 'neutral'}>
              {hasNodeCapability(node.capabilities, NodeCapability.Kvm) ? '支持 KVM' : '无 KVM'}
            </StatusBadge>
          </ToolbarGroup>
        }
      >
        <ToggleField
          checked={isSchedulable}
          description="关闭后节点不再接收任何新任务，现有任务不受影响。"
          disabled={disabled || saving}
          label="参与平台调度"
          onChange={setIsSchedulable}
        />

        <ToggleField
          checked={automaticCapacity}
          description="开启后按节点可用资源调度，无需填写实例数量上限。"
          disabled={disabled || saving}
          label="自动规划容量"
          onChange={setAutomaticCapacity}
        />

        <div className={layout.pair}>
          <NumericField
            disabled={disabled || saving || automaticCapacity}
            error={submitted ? validation.containerError : null}
            hint={`已分配 ${node.allocatedContainers} · 其中预留 ${node.reservedContainers}`}
            label="容器开启上限"
            onValueChange={setMaxContainers}
            value={maxContainers}
          />
          <NumericField
            disabled={disabled || saving || automaticCapacity}
            error={submitted ? validation.vmError : null}
            hint={`已分配 ${node.allocatedVms} · 其中预留 ${node.reservedVms}`}
            label="虚拟机开启上限"
            onValueChange={setMaxVms}
            value={maxVms}
          />
        </div>

        <ToolbarGroup align="end">
          <ActionButton
            loading={saving}
            disabled={disabled || saving || unchanged}
            icon={<Save aria-hidden="true" size={16} />}
            tone="primary"
          >
            {saving ? '正在保存' : '保存容量配置'}
          </ActionButton>
        </ToolbarGroup>
        {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      </EditorSection>
    </form>
  )
}
