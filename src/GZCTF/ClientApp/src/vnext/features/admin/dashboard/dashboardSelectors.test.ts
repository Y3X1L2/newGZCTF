import { describe, expect, it } from 'vitest'
import { ImageStatus, NodeStatus } from '@Api'
import type {
  DeploymentTask,
  GlobalInstanceInventory,
  GlobalInstanceItem,
  ImageTemplateSummary,
  NodeSummary,
} from '../api'
import { instanceNeedsAttention } from '../instances/instancePresentation'
import { activeDistribution, comparisonRows, dashboardAlerts } from './dashboardSelectors'

const now = 100000
const instance = (status: string, expectedStopAt: number | null, isActive = true) =>
  ({ kind: 'container', name: '示例', status, expectedStopAt, isActive }) as GlobalInstanceItem

describe('概览展示口径', () => {
  it('只按活跃实例分组，标记部分读取和旧版数据', () => {
    const inventory = {
      source: 'node-resources',
      items: [
        instance('Running', null),
        instance('Stopped', null, false),
        { ...instance('Running', null), kind: 'vm' },
      ],
      loadedNodeIds: ['one'],
      totalNodes: 2,
    } as GlobalInstanceInventory
    expect(activeDistribution(inventory)).toEqual({
      total: 2,
      parts: [
        { kind: 'container', value: 1 },
        { kind: 'vm', value: 1 },
      ],
      coverage: '已读取 1 / 2 个节点',
    })
    expect(activeDistribution({ ...inventory, source: 'legacy-containers' }).coverage).toBe('仅统计传统容器')
    expect(activeDistribution({ ...inventory, items: [], totalNodes: 1 })).toEqual({
      total: 0,
      parts: [],
      coverage: null,
    })
  })
  it('先选出异常及缺少有效读数的节点，再截取六行', () => {
    const nodes = Array.from(
      { length: 9 },
      (_, i) =>
        ({
          id: String(i),
          status: NodeStatus.Online,
          cpuLoad: 0.21,
          memoryLoad: 0.42,
          lastHeartbeat: now,
        }) as NodeSummary
    )
    nodes[7].lastHeartbeat = null
    nodes[8].status = NodeStatus.Offline
    expect(comparisonRows(nodes, now).map((item) => item.node.id)).toEqual(['8', '7', '0', '1', '2', '3'])
    expect(nodes[0].id).toBe('0')
  })
  it('只提示异常或到期后仍在运行的实例', () => {
    expect(instanceNeedsAttention(instance('Failed', null), now)).toBe(true)
    expect(instanceNeedsAttention(instance('Running', now - 1), now)).toBe(true)
    expect(instanceNeedsAttention(instance('Running', now + 1), now)).toBe(false)
    expect(instanceNeedsAttention(instance('Destroying', now - 1), now)).toBe(false)
    expect(instanceNeedsAttention(instance('Failed', now - 1, false), now)).toBe(false)
  })
  it('分组异常有明确落点，正常排队、暂停和已取消任务均不算故障', () => {
    const nodes = [{ status: NodeStatus.Busy }, { status: NodeStatus.Online, isSchedulable: false }] as NodeSummary[]
    const tasks = [
      { statusKey: 'pending', queuePosition: 1 },
      { statusKey: 'cancelled', blockedReasonCode: 'test' },
    ] as DeploymentTask[]
    expect(dashboardAlerts(nodes, [], undefined, tasks)).toEqual([])
    const images = [{ status: ImageStatus.Error, id: 7 }] as ImageTemplateSummary[]
    const recent = [
      ...tasks,
      { statusKey: 'running', blockedReasonCode: 'capacity' },
      { statusKey: 'failed' },
    ] as DeploymentTask[]
    expect(dashboardAlerts(nodes, images, undefined, recent).map((a) => a.to)).toEqual([
      '/admin/images?status=2&template=7',
      '/admin/queue',
      '/admin/queue?status=failed',
    ])
  })
})
