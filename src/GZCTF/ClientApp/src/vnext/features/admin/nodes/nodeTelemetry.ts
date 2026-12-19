import { NodeCapability, NodeStatus } from '@Api'
import type { NodeSummary } from '../api'

export interface NodeTelemetrySample {
  time: number
  cpu: number
  memory: number
  count: number
}

export function liveTelemetryNodes(nodes: NodeSummary[], now = Date.now()) {
  return nodes.filter(
    (node) =>
      (node.status === NodeStatus.Online || node.status === NodeStatus.Busy) &&
      node.lastHeartbeat !== null &&
      now - node.lastHeartbeat < 60_000 &&
      now >= node.lastHeartbeat - 5_000 &&
      Number.isFinite(node.cpuLoad) &&
      node.cpuLoad >= 0 &&
      node.cpuLoad <= 1 &&
      Number.isFinite(node.memoryLoad) &&
      node.memoryLoad >= 0 &&
      node.memoryLoad <= 1
  )
}

export function telemetrySample(nodes: NodeSummary[], now = Date.now()): NodeTelemetrySample | null {
  const live = liveTelemetryNodes(nodes, now)
  if (!live.length) return null
  return {
    time: Math.max(...live.map((node) => node.lastHeartbeat as number)),
    cpu: (live.reduce((sum, node) => sum + node.cpuLoad, 0) / live.length) * 100,
    memory: (live.reduce((sum, node) => sum + node.memoryLoad, 0) / live.length) * 100,
    count: live.length,
  }
}

export interface SlotUsage {
  value: number
  reserved: number
  max: number | null
}

// 主站 allocated 已含预留。自动容量节点的 max 只是保存的手动配置。
export function slotUsage(nodes: NodeSummary[]) {
  function sum(kind: 'Containers' | 'Vms', capability: NodeCapability): SlotUsage | null {
    const supported = nodes.filter((node) => node.capabilities & capability || node[`allocated${kind}`] > 0)
    if (!supported.length) return null
    return {
      value: supported.reduce((total, node) => total + node[`allocated${kind}`], 0),
      reserved: supported.reduce((total, node) => total + node[`reserved${kind}`], 0),
      max: supported.some((node) => node.automaticCapacity)
        ? null
        : supported.reduce((total, node) => total + node[`max${kind}`], 0),
    }
  }
  return { docker: sum('Containers', NodeCapability.Docker), vm: sum('Vms', NodeCapability.Kvm) }
}

export function slotDetail(slot: SlotUsage) {
  const occupied = slot.max === null ? slot.value + ' · 自动容量' : slot.value + ' / ' + slot.max
  return slot.reserved ? occupied + '（含预留 ' + slot.reserved + '）' : occupied
}

export function formatLoad(percent?: number) {
  return percent == null ? '—' : percent.toFixed(1) + '%'
}
