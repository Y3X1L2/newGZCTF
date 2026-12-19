import { useCallback, useState } from 'react'
import useSWR from 'swr'
import { errorMessage } from '../../../shared/errors'
import { awdpPhase, type AwdpInstance } from '../../awdp/awdpDomain'
import { useAwdpMonitor } from '../../awdp/useAwdpMonitor'
import { recordTypes, useAwdpRecords } from './useAwdpRecords'
import { useAwdpServices, useAwdpStatus } from './useAwdpSummary'
import { useAdminSection } from '../shared/AdminSections'
import { awdpAdminApi } from './api/awdpAdminApi'
import { AwdpServiceDraft, toAwdpServiceWriteModel } from './awdpServiceForm'

type Feedback = { tone: 'danger' | 'success'; message: string }
type InstanceAction = 'recover' | 'reset'
export const awdpTabs = [
  { id: 'services', label: '服务配置' },
  { id: 'runtime', label: '轮次与实例' },
  { id: 'records', label: '比赛记录' },
  { id: 'scoreboard', label: '积分榜' },
] as const

export const recordFilters = [
  { value: 'records', label: '全部记录' },
  ...recordTypes.map(({ id, label }) => ({ value: id, label })),
] as const

// 保留原有 ?tab=patches 和 ?tab=attacks 链接。
const routes = [...awdpTabs, ...recordTypes]

export function useAdminAwdpController(gameId: number) {
  const [operation, setOperation] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const status = useAwdpStatus(gameId)
  const phase = awdpPhase(status.data?.status ?? null)
  const running = phase === 'attack' || phase === 'patch'
  const { section: route, select } = useAdminSection(routes, running ? 'runtime' : phase === 'finished' ? 'scoreboard' : 'services')
  const section = awdpTabs.find(tab => tab.id === route)?.id ?? 'records'
  const recordFilter = recordFilters.find(item => item.value === route)?.value
  const selectRecord = (value: string) => select(recordTypes.find(item => item.id === value)?.id ?? 'records')
  const active = gameId && !status.isLoading ? section : null
  const services = useAwdpServices(active === 'services' ? gameId : 0)
  const runtime = useSWR(active === 'runtime' ? ['awdp:runtime', gameId] : null, () => awdpAdminApi.runtime(gameId), { refreshInterval: 30_000 })
  const records = useAwdpRecords(gameId, active ? recordFilter : undefined)
  const scoreboard = useSWR(active === 'scoreboard' ? ['awdp:scoreboard', gameId] : null, () => awdpAdminApi.scoreboard(gameId))
  const current = { services, runtime, records, scoreboard }[section]
  const refresh = useCallback(async () => {
    await Promise.allSettled([status.mutate(), current.mutate()])
  }, [status.mutate, current.mutate])
  const monitorState = useAwdpMonitor(gameId, Boolean(gameId) && phase !== 'finished', refresh)

  const run = useCallback(
    async (key: string, action: () => Promise<void>, success: string) => {
      setOperation(key)
      setFeedback(null)
      try {
        await action()
        setFeedback({ tone: 'success', message: success })
        await refresh()
        return true
      } catch (requestError) {
        setFeedback({ tone: 'danger', message: errorMessage(requestError, 'AWDP 管理操作失败。') })
        return false
      } finally {
        setOperation(null)
      }
    },
    [refresh]
  )

  const saveService = useCallback(
    async (serviceId: number | null, draft: AwdpServiceDraft) =>
      run(
        `service:${serviceId ?? 'new'}`,
        async () => {
          const model = toAwdpServiceWriteModel(draft)
          if (serviceId) await awdpAdminApi.updateService(serviceId, model)
          else await awdpAdminApi.createService(gameId, model)
        },
        serviceId ? 'AWDP 服务配置已更新。' : 'AWDP 服务已创建。'
      ),
    [gameId, run]
  )

  const deleteService = useCallback(
    (serviceId: number, name: string) =>
      run(`delete:${serviceId}`, () => awdpAdminApi.deleteService(serviceId), `${name} 已删除。`),
    [run]
  )

  const setRunning = useCallback(
    (running: boolean) =>
      run(
        running ? 'start' : 'stop',
        () => (running ? awdpAdminApi.start(gameId) : awdpAdminApi.stop(gameId)),
        running ? 'AWDP 已开始部署和运行。' : '当前 AWDP 轮次已停止。'
      ),
    [gameId, run]
  )

  const runInstanceAction = useCallback(
    (kind: InstanceAction, instance: AwdpInstance) => {
      const label = kind === 'reset' ? '重置' : '恢复'
      return run(
        `${kind}:${instance.instanceId}`,
        async () => {
          const result =
            kind === 'reset'
              ? await awdpAdminApi.resetInstance(instance.instanceId)
              : await awdpAdminApi.recoverInstance(instance.instanceId)
          if (!result.success) throw new Error(result.message || `${label}未成功。`)
        },
        `${instance.teamName} / ${instance.serviceName} 已执行${label}。`
      )
    },
    [run]
  )

  return {
    status, running, section, select, current, services, runtime, recordFilter, selectRecord, records, scoreboard,
    refreshing: status.isValidating || current.isValidating,
    operation, feedback, monitorState, refresh, saveService, deleteService, setRunning, runInstanceAction,
  }
}
