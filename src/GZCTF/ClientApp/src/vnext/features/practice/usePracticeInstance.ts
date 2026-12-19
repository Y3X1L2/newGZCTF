import { useCallback, useEffect, useRef, useState } from 'react'
import { ContainerEntryStatus } from '@Api'
import { errorMessage } from '../../shared/errors'
import type { RuntimeInstanceController, RuntimeInstancePhase } from '../challenge-runtime/types'
import { createContainer, destroyContainer, type ExerciseDetailDto, extendContainer } from './api/practiceApi'

const pollIntervalMs = 2500
const confirmationTimeoutMs = 15000
const activeQueueStatuses = new Set(['Pending', 'Scheduling', 'Scheduled', 'Running'])
const busyPhases = new Set<RuntimeInstancePhase>(['queued', 'provisioning', 'extending', 'stopping'])

export function resolvedPracticePhase(detail?: ExerciseDetailDto): RuntimeInstancePhase {
  if (!detail) return 'idle'
  const { context, queue } = detail
  if (queue && activeQueueStatuses.has(queue.status)) {
    if (queue.operation === 'Stop') return 'stopping'
    if (queue.operation === 'Extend') return 'extending'
    return queue.queuePosition > 1 || queue.peopleAhead > 0 ? 'queued' : 'provisioning'
  }
  if (context.instanceEntryStatus === ContainerEntryStatus.Error) return 'failed'
  if (context.instanceEntryStatus === ContainerEntryStatus.Pending) return 'provisioning'
  if (context.instanceEntry?.trim()) return 'running'
  if (queue?.status === 'Failed') return 'failed'
  // 已获得租期不代表访问入口已经发布，仍需继续查询。
  if (context.closeTime || context.instanceEntryStatus === ContainerEntryStatus.Ready) return 'provisioning'
  return 'idle'
}

type Operation = 'provisioning' | 'extending' | 'stopping'
const requests = { provisioning: createContainer, extending: extendContainer, stopping: destroyContainer }
const failures = { provisioning: '靶机开启失败。', extending: '靶机延期失败。', stopping: '靶机销毁失败。' }

export interface PracticeInstanceProps {
  detail: ExerciseDetailDto
  refresh: () => Promise<ExerciseDetailDto | undefined>
  readFailed?: boolean
}

export function usePracticeInstance({
  detail,
  refresh: refreshDetail,
  readFailed,
}: PracticeInstanceProps): RuntimeInstanceController {
  const [operation, setOperation] = useState<Operation | null>(null)
  const [confirmation, setConfirmation] = useState<'waiting' | 'unknown' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const reading = useRef(false)
  const reported = resolvedPracticePhase(detail)
  const phase = operation ?? (confirmation === 'waiting' && reported === 'idle' ? 'provisioning' : reported)
  const busy = busyPhases.has(phase)
  const { queue, context } = detail

  const refresh = useCallback(async () => {
    if (reading.current) return
    reading.current = true
    try {
      const next = await refreshDetail()
      setError(next ? null : '暂时无法读取靶机状态。')
    } catch (requestError) {
      setError(errorMessage(requestError, '靶机状态读取失败。'))
    } finally {
      reading.current = false
    }
  }, [refreshDetail])

  // 创建请求返回后，详情可能短暂保留旧值。仅等待调度确认的阶段设限，真实排队不超时。
  useEffect(() => {
    if (!confirmation) return
    if (reported !== 'idle') {
      setConfirmation(null)
      return
    }
    if (confirmation === 'unknown') return
    const timer = window.setTimeout(() => setConfirmation('unknown'), confirmationTimeoutMs)
    return () => window.clearTimeout(timer)
  }, [confirmation, reported])

  useEffect(() => {
    if (!busy || operation) return
    const timer = window.setInterval(() => void refresh(), pollIntervalMs)
    return () => window.clearInterval(timer)
  }, [busy, operation, refresh])

  async function run(action: Operation) {
    if (busy) return
    setError(null)
    setConfirmation(null)
    setOperation(action)
    try {
      await requests[action](detail.id)
      if (action === 'provisioning') setConfirmation('waiting')
      await refresh()
    } catch (requestError) {
      setError(errorMessage(requestError, failures[action]))
    } finally {
      setOperation(null)
    }
  }

  const confirmationError =
    confirmation === 'unknown' && reported === 'idle' ? '尚未收到靶机启动状态，请刷新确认。' : null
  const readError = readFailed ? '暂时无法读取靶机状态，请刷新确认。' : null
  const failure = phase === 'failed' ? queue?.errorMessage || context.instanceEntryError || '靶机未能就绪。' : null
  const active = queue && activeQueueStatuses.has(queue.status) ? queue : null
  return {
    kind: 'docker',
    phase,
    entry: context.instanceEntry,
    entryStatus: context.instanceEntryStatus,
    entryReadyAt: context.instanceEntryReadyAt,
    entryError: context.instanceEntryError,
    closeTime: context.closeTime,
    vmStatus: active ? { stageMessage: active.stageMessage, queue: active } : null,
    error: error ?? confirmationError ?? readError ?? failure,
    busy,
    create: () => run('provisioning'),
    extend: () => run('extending'),
    destroy: () => run('stopping'),
    refresh: async () => {
      await refresh()
      setConfirmation((value) => (value === 'unknown' ? null : value))
    },
  }
}
