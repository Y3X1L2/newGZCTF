import { ResourceMeter } from '../../../shared'
import type { NodeSummary } from '../api'
import { MonitoringPanel } from '../shared/MonitoringPanel'
import styles from './NodeResourceUsage.module.css'
import { telemetrySample, slotUsage, slotDetail, type SlotUsage } from './nodeTelemetry'
import { formatCpuUnits, formatMemoryMiB } from './useAdminNodes'

function SlotMeter({ label, slot }: { label: string; slot: SlotUsage }) {
  if (!slot.max) {
    return (
      <div className={styles.line}>
        <strong>{label}</strong>
        <span>{slotDetail(slot)}</span>
      </div>
    )
  }
  return <ResourceMeter label={label} value={slot.value} max={slot.max} detail={slotDetail(slot)} />
}

export function SlotMeters({ slots: { docker, vm } }: { slots: ReturnType<typeof slotUsage> }) {
  if (!docker && !vm) return null
  return (
    <>
      {docker && <SlotMeter label="Docker 槽位" slot={docker} />}
      {vm && <SlotMeter label="VM 槽位" slot={vm} />}
    </>
  )
}

export function NodeResourceUsage({ node, failed }: { node: NodeSummary; failed: boolean }) {
  const live = !failed && telemetrySample([node])
  const cpu = live && node.totalCpuUnits > 0
  const memory = live && node.totalMemoryMiB > 0
  const slots = slotUsage([node])
  return (
    <MonitoringPanel title="资源使用">
      <div className={styles.usage}>
        {cpu && (
          <ResourceMeter
            detail={formatCpuUnits(node.usedCpuUnits) + ' / ' + formatCpuUnits(node.totalCpuUnits)}
            label="CPU"
            tone="sky"
            max={node.totalCpuUnits}
            value={node.usedCpuUnits}
          />
        )}
        {memory && (
          <ResourceMeter
            detail={formatMemoryMiB(node.usedMemoryMiB) + ' / ' + formatMemoryMiB(node.totalMemoryMiB)}
            label="内存"
            tone="clay"
            max={node.totalMemoryMiB}
            value={node.usedMemoryMiB}
          />
        )}
        <SlotMeters slots={slots} />
        {!cpu && !memory && !slots.docker && !slots.vm && <span className={styles.line}>暂无资源读数</span>}
      </div>
    </MonitoringPanel>
  )
}
