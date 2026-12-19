import { ImageStatus, NodeStatus } from '@Api'
import type { DeploymentTask, GlobalInstanceInventory, ImageTemplateSummary, NodeSummary } from '../api'
import { instanceNeedsAttention } from '../instances/instancePresentation'
import { liveTelemetryNodes, slotUsage } from '../nodes/nodeTelemetry'
import { deploymentStatusMeta } from '../queue/deploymentQueuePresentation'

function nodeUnavailable(node: NodeSummary) {
  return node.status === NodeStatus.Error || node.status === NodeStatus.Offline
}

export function comparisonRows(nodes: NodeSummary[], now = Date.now()) {
  const live = new Set(liveTelemetryNodes(nodes, now))
  return nodes
    .map((node) => ({
      node,
      fresh: live.has(node),
      priority: nodeUnavailable(node) ? 0 : !live.has(node) ? 1 : 2,
      ...slotUsage([node]),
    }))
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 6)
}

export function activeDistribution(inventory: GlobalInstanceInventory) {
  const counts = new Map<string, number>()
  let total = 0
  for (const item of inventory.items) {
    if (!item.isActive) continue
    counts.set(item.kind, (counts.get(item.kind) ?? 0) + 1)
    total++
  }
  const parts = Array.from(counts, ([kind, value]) => ({ kind, value })).sort((a, b) => b.value - a.value)
  const loaded = inventory.loadedNodeIds.length
  const coverage =
    inventory.source === 'legacy-containers'
      ? '仅统计传统容器'
      : loaded < inventory.totalNodes
        ? '已读取 ' + loaded + ' / ' + inventory.totalNodes + ' 个节点'
        : null
  return { parts, total, coverage }
}

export function dashboardAlerts(
  nodes: NodeSummary[],
  images: ImageTemplateSummary[],
  inventory: GlobalInstanceInventory | undefined,
  recent: DeploymentTask[]
) {
  const unavailable = nodes.filter(nodeUnavailable)
  const failedImages = images.filter((image) => image.status === ImageStatus.Error)
  const instances = inventory?.items.filter((item) => instanceNeedsAttention(item)) ?? []
  const blocked = recent.filter((task) => deploymentStatusMeta(task.statusKey).active && task.blockedReasonCode?.trim())
  const failed = recent.filter((task) => task.statusKey.toLowerCase() === 'failed')
  return [
    {
      label: '节点离线或异常',
      count: unavailable.length,
      detail: unavailable
        .map((node) => node.name)
        .slice(0, 2)
        .join('、'),
      to: unavailable.length === 1 ? '/admin/nodes/' + encodeURIComponent(unavailable[0].id) : '/admin/nodes',
    },
    {
      label: '镜像异常',
      count: failedImages.length,
      detail: failedImages[0]?.name,
      to:
        '/admin/images?status=' +
        ImageStatus.Error +
        (failedImages.length === 1 ? '&template=' + failedImages[0].id : ''),
    },
    {
      label: '运行实例需核实',
      count: instances.length,
      detail: instances[0]?.name,
      to: '/admin/instances?attention=1',
    },
    { label: '近期部署阻塞', count: blocked.length, detail: blocked[0]?.requestLabel, to: '/admin/queue' },
    { label: '近期部署失败', count: failed.length, detail: failed[0]?.requestLabel, to: '/admin/queue?status=failed' },
  ].filter((item) => item.count > 0)
}
