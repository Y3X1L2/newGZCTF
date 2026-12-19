import { Check, X } from 'lucide-react'
import { Link } from 'react-router'
import type { TeamJoinRequestModel } from '@Api'
import { ActionButton, DataState, HairlineItem, HairlineList } from '../../shared'
import styles from './TeamPanels.module.css'
import { pendingTeamRequests } from './teamTypes'

export function TeamRequestsPanel({
  requests,
  error,
  submitting,
  onReview,
  onRetry,
}: {
  requests?: TeamJoinRequestModel[]
  error?: unknown
  submitting: boolean
  onReview: (requestId: number | undefined, accepted: boolean) => Promise<void>
  onRetry: () => void
}) {
  const pending = pendingTeamRequests(requests)
  return (
    <div className={styles.panel}>
      {!pending ? (
        <>
          <DataState error={error} loading={!error} title={error ? '加入申请加载失败' : '申请加载中'} />
          {Boolean(error) && (
            <ActionButton onClick={onRetry} tone="ghost">
              重试
            </ActionButton>
          )}
        </>
      ) : pending.length ? (
        <HairlineList aria-label="待审核申请" dimSiblings={false}>
          {pending.map((request) => (
            <HairlineItem key={request.id}>
              <div className={styles.request}>
                <div className={styles.personCopy}>
                  {request.user?.id ? (
                    <Link className={styles.personLink} to={`/users/${request.user.id}`}>
                      {request.user.userName || '未命名用户'}
                    </Link>
                  ) : (
                    request.user?.userName || '未命名用户'
                  )}
                  <p className={styles.note}>{request.message || '未填写申请说明。'}</p>
                </div>
                <div className={styles.actions}>
                  <ActionButton
                    disabled={submitting || !request.id}
                    icon={<X size={15} />}
                    onClick={() => onReview(request.id, false)}
                    shape="pill"
                    size="sm"
                    tone="ghost"
                  >
                    拒绝
                  </ActionButton>
                  <ActionButton
                    disabled={submitting || !request.id}
                    icon={<Check size={15} />}
                    onClick={() => onReview(request.id, true)}
                    shape="pill"
                    size="sm"
                    tone="primary"
                  >
                    通过
                  </ActionButton>
                </div>
              </div>
            </HairlineItem>
          ))}
        </HairlineList>
      ) : (
        <DataState spot="node-cursor" title="暂无待处理申请" description="新的入队申请会显示在这里。" />
      )}
    </div>
  )
}
