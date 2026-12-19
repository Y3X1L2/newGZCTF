import { describe, expect, it } from 'vitest'
import { NodeCapability, NodeStatus } from '@Api'
import type { NodeSummary } from '../api'
import { liveTelemetryNodes, telemetrySample, slotUsage, slotDetail } from './nodeTelemetry'

const now = 1_000_000
const node = (changes: Partial<NodeSummary> = {}) =>
  ({
    id: 'node-1',
    status: NodeStatus.Online,
    cpuLoad: 0.2,
    memoryLoad: 0.6,
    lastHeartbeat: now,
    ...changes,
  }) as NodeSummary

describe('node telemetry facts', () => {
  it('excludes stale, offline, missing and invalid readings rather than recording zero', () => {
    const nodes = [
      node(),
      node({ id: 'stale', lastHeartbeat: now - 60_001 }),
      node({ id: 'offline', status: NodeStatus.Offline }),
      node({ id: 'missing', lastHeartbeat: null }),
      node({ id: 'invalid', cpuLoad: NaN }),
    ]
    expect(liveTelemetryNodes(nodes, now).map((item) => item.id)).toEqual(['node-1'])
    expect(telemetrySample(nodes, now)).toMatchObject({ cpu: 20, memory: 60, time: now })
    expect(telemetrySample(nodes.slice(1), now)).toBeNull()
  })

  it('预留已包含在占用中，自动容量不能用保存的配置推断实时上限', () => {
    const manual = node({
      capabilities: NodeCapability.Docker,
      allocatedContainers: 4,
      reservedContainers: 2,
      maxContainers: 10,
    })
    const automatic = { ...manual, automaticCapacity: true }
    expect(slotUsage([manual])).toEqual({ docker: { value: 4, reserved: 2, max: 10 }, vm: null })
    const { docker } = slotUsage([manual, automatic])
    expect(docker).toEqual({ value: 8, reserved: 4, max: null })
    expect(slotDetail(docker!)).toBe('8 · 自动容量（含预留 4）')
  })
})
