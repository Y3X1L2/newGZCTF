import { useEffect, useState } from 'react'
import { ContainerStatus } from '@Api'
import { errorMessage } from '../../../../shared/errors'
import { gameAdminApi } from '../../api'
import { useAdminGameChallenge } from '../useAdminGames'
import type { EditorFeedback } from './challengeEditorModel'

type RuntimeAction = 'create' | 'destroy'
export type RuntimeOperation = {
  kind: RuntimeAction
  queuedAt?: number
  ticketId?: string
}

const POLL_TIMEOUT_MS = 120_000

/** 由题目页持有任务，切换分区时继续等待同一个任务。 */
export function useChallengeRuntime(gameId: number, id: number, notify: (feedback: EditorFeedback | null) => void) {
  const [operation, setOperation] = useState<RuntimeOperation | null>(null)
  const request = useAdminGameChallenge(gameId, id, operation?.queuedAt !== undefined)
  const instance = request.challenge?.testContainer

  useEffect(() => {
    if (operation?.queuedAt === undefined || !request.challenge) return
    const creating = operation.kind === 'create'
    const complete = creating
      ? instance?.status === ContainerStatus.Running
      : !instance || instance.status === ContainerStatus.Destroyed
    if (complete) {
      setOperation(null)
      notify({ tone: 'success', message: creating ? 'Docker 测试实例已就绪。' : 'Docker 测试实例已销毁。' })
      return
    }

    const remaining = POLL_TIMEOUT_MS - (Date.now() - operation.queuedAt)
    const timer = window.setTimeout(() => {
      setOperation(null)
      notify({ tone: 'neutral', message: '实例任务仍未回写题目详情，请到部署队列检查任务状态。' })
    }, Math.max(0, remaining))
    return () => window.clearTimeout(timer)
  }, [operation, request.challenge, instance, notify])

  const run = async (kind: RuntimeAction) => {
    if (operation || !request.challenge?.id) return
    setOperation({ kind })
    notify(null)
    try {
      let ticketId: string | undefined
      if (kind === 'create') {
        const ticket = await gameAdminApi.createTestInstance(gameId, id)
        ticketId = ticket.ticketId
      } else {
        await gameAdminApi.destroyTestInstance(gameId, id)
      }
      setOperation({ kind, ticketId, queuedAt: Date.now() })
      notify({
        tone: 'neutral',
        message: kind === 'create' ? `测试实例已进入部署队列${ticketId ? `，任务 ${ticketId}` : ''}。` : '销毁任务已进入部署队列。',
      })
    } catch (error) {
      setOperation(null)
      notify({ tone: 'danger', message: errorMessage(error, kind === 'create' ? '测试实例创建失败。' : '测试实例销毁失败。') })
      return
    }
    // 刷新失败由详情页提示，已受理的操作继续轮询。
    await request.mutate()
  }

  return { request, operation, run }
}
