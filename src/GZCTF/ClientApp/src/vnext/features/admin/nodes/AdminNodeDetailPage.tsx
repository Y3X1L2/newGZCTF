import { RefreshCw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { useSWRConfig } from 'swr'
import { EditorSection, PageBackNav, PageShell, RefreshButton, ToolbarGroup } from '../../../shared'
import { ActionButton, InlineFeedback, VNextConfirmDialog } from '../../../shared/Interaction'
import { DataState } from '../../../shared/Primitives'
import { errorMessage } from '../../../shared/errors'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { nodeAdminApi } from '../api'
import { AdminFact } from '../shared/AdminFact'
import { AdminSections } from '../shared/AdminSections'
import { AdminPageHeader, ResourceMeter, StatusBadge } from '../shared/AdminWorkbench'
import layout from '../shared/EditorLayout.module.css'
import { MonitoringRow } from '../shared/MonitoringPanel'
import { useAdminListBack } from '../shared/useAdminListNavigation'
import { useAdminQueryState } from '../shared/useAdminQueryState'
import { NodeCapacitySettings, type NodeCapacitySettingsValue } from './NodeCapacitySettings'
import { NodeResourceTab } from './NodeResourceTab'
import { NodeResourceUsage } from './NodeResourceUsage'
import { NodeTelemetryPanel } from './NodeTelemetryPanel'
import { formatHeartbeat, nodeStatusMeta, useAdminNode } from './useAdminNodes'
import { useNodeMetricHistory } from './useNodeMetricHistory'

const tabs = [
  { id: 'resources', label: '运行资源' },
  { id: 'capacity', label: '容量配置' },
  { id: 'network', label: '网络配置' },
  { id: 'agent', label: '节点信息' },
] as const

function actionMessage(value: Record<string, unknown>) {
  if (typeof value.message === 'string') return value.message
  if (typeof value.success === 'boolean') return value.success ? '操作已完成。' : '操作未完成。'
  return '操作请求已提交。'
}

export function AdminNodeDetailPage() {
  const { back, returnToList } = useAdminListBack('/admin/nodes')
  return (
    <>
      <PageBackNav {...back} label="返回节点列表" />
      <NodeDetail onRemoved={returnToList} />
    </>
  )
}

function NodeDetail({ onRemoved }: { onRemoved: () => void }) {
  const { nodeId } = useParams()
  const query = useAdminQueryState()
  const history = useNodeMetricHistory(nodeId)
  const swr = useSWRConfig()
  const { node, error, isLoading, isRefreshing, mutate } = useAdminNode(nodeId)
  const [working, setWorking] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'danger' | 'success'; message: string } | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const activeTab = tabs.find((tab) => tab.id === query.params.get('tab'))?.id ?? 'resources'
  useVNextPageTitle(node ? `${node.name} · 节点管理` : '节点详情')

  const refresh = async () => {
    await Promise.all([mutate(), history.mutate(), swr.mutate('vnext:admin:nodes')])
  }

  const toggleScheduling = async () => {
    if (!node || working) return
    setWorking('schedule')
    setFeedback(null)
    try {
      await nodeAdminApi.update(node.id, { isSchedulable: !node.isSchedulable })
      await refresh()
      setFeedback({ tone: 'success', message: node.isSchedulable ? '节点已暂停调度。' : '节点已恢复调度。' })
    } catch (updateError) {
      setFeedback({ tone: 'danger', message: errorMessage(updateError, '节点调度状态更新失败。') })
    } finally {
      setWorking(null)
    }
  }

  const saveCapacity = async (value: NodeCapacitySettingsValue) => {
    if (!node) return
    await nodeAdminApi.update(node.id, value)
    await refresh()
  }

  const syncAgent = async () => {
    if (!node || working) return
    setWorking('agent')
    setFeedback(null)
    try {
      const result = await nodeAdminApi.syncAgent(node.id)
      setFeedback({ tone: 'success', message: actionMessage(result) })
      await refresh()
    } catch (syncError) {
      setFeedback({ tone: 'danger', message: errorMessage(syncError, 'Agent 同步失败。') })
    } finally {
      setWorking(null)
    }
  }

  const deregister = async () => {
    if (!node) return false
    setWorking('delete')
    setFeedback(null)
    try {
      await nodeAdminApi.deregister(node.id)
      await swr.mutate('vnext:admin:nodes')
      onRemoved()
      return true
    } catch (deleteError) {
      setFeedback({ tone: 'danger', message: errorMessage(deleteError, '节点注销失败。') })
      return false
    } finally {
      setWorking(null)
    }
  }

  if (!nodeId) return <DataState description="节点标识缺失。" title="无法打开节点" />
  if (isLoading) return <DataState description="正在读取节点状态、容量和 Agent 心跳。" loading title="节点详情加载中" />
  if (!node) return <DataState description="节点不存在或当前账户没有管理权限。" title="节点详情加载失败" />

  const status = nodeStatusMeta(node.status)

  return (
    <PageShell gap="none">
      <AdminPageHeader
        actions={
          <>
            <RefreshButton label="刷新节点" disabled={isRefreshing} onRefresh={refresh} />
            <ActionButton
              loading={working === 'schedule'}
              disabled={Boolean(working)}
              onClick={toggleScheduling}
              type="button"
            >
              {working === 'schedule' ? '正在更新' : node.isSchedulable ? '暂停调度' : '恢复调度'}
            </ActionButton>
          </>
        }
        title={node.name}
        titleAccessory={<StatusBadge tone={status.tone}>{status.label}</StatusBadge>}
      />

      {error ? (
        <InlineFeedback tone="danger">节点刷新失败，当前显示上次成功读取的数据。请重试刷新。</InlineFeedback>
      ) : null}
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      {node.unschedulableReasons.length ? (
        <InlineFeedback tone="danger">{node.unschedulableReasons.join('；')}</InlineFeedback>
      ) : null}

      <div className={layout.stack}>
        <MonitoringRow primaryFirst>
          <NodeTelemetryPanel nodeId={node.id} nodes={error ? [] : [node]} history={history} />
          <NodeResourceUsage node={node} failed={Boolean(error)} />
        </MonitoringRow>
        <AdminSections
          label="节点详情视图"
          sections={tabs}
          section={activeTab}
          onChange={(tab) => query.update({ tab: tab === 'resources' ? null : tab, type: null, status: null })}
        />
        {activeTab === 'resources' ? <NodeResourceTab nodeId={node.id} onMutated={refresh} /> : null}
        <div hidden={activeTab !== 'capacity'}>
          <NodeCapacitySettings disabled={Boolean(working)} node={node} onSave={saveCapacity} />
        </div>
        {activeTab === 'network' ? (
          <EditorSection title="网络与端口">
            <dl className={layout.facts}>
              <AdminFact label="节点地址" value={node.hostAddress} />
              <AdminFact label="Agent 端口" value={node.agentPort} />
              <AdminFact label="端口池模式" value={node.portPoolMode} />
              <AdminFact label="公网端口范围" value={`${node.portPoolStart}-${node.portPoolEnd}`} />
            </dl>
            <ResourceMeter label="已占用端口" value={node.usedPorts} max={node.totalPorts} />
          </EditorSection>
        ) : null}
        {activeTab === 'agent' ? (
          <EditorSection title="Agent 与心跳">
            <dl className={layout.facts}>
              <AdminFact label="节点类型" value={node.isLocal ? '本地' : '远程'} />
              <AdminFact label="调度开关" value={node.isSchedulable ? '开启' : '暂停'} />
              <AdminFact label="Agent 版本" value={node.agentVersion || '未上报'} />
              <AdminFact label="能力清单版本" value={node.capabilityManifestSchemaVersion} />
              <AdminFact label="最后心跳" value={formatHeartbeat(node.lastHeartbeat)} />
              <AdminFact label="能力上报" value={formatHeartbeat(node.capabilityObservedAt)} />
            </dl>
            <ToolbarGroup>
              <ActionButton
                loading={working === 'agent'}
                disabled={Boolean(working) || node.isLocal}
                icon={<RefreshCw size={16} />}
                onClick={syncAgent}
                type="button"
              >
                同步 Agent
              </ActionButton>
              <ActionButton
                disabled={Boolean(working) || node.isLocal}
                icon={<Trash2 size={16} />}
                onClick={() => setDeleteOpen(true)}
                tone="danger"
                type="button"
              >
                注销节点
              </ActionButton>
            </ToolbarGroup>
          </EditorSection>
        ) : null}
      </div>
      <VNextConfirmDialog
        confirmLabel="注销节点"
        confirmationText={node.name}
        description={`${node.hostAddress} · ${node.currentContainers} 个容器 · ${node.currentVms} 个 VM`}
        message="节点仍承载活动资源时服务端会拒绝普通注销。注销成功后，该节点将从调度集群中移除。"
        onClose={() => setDeleteOpen(false)}
        onConfirm={deregister}
        open={deleteOpen}
        title={`注销 ${node.name}？`}
      />
    </PageShell>
  )
}
