import useSWR from 'swr'
import { deploymentQueueAdminApi, type DeploymentTask } from '../api'
import { activeDeploymentStatuses } from './deploymentQueuePresentation'

export interface DeploymentQueueQuery {
  status?: string
  page: number
  pageSize: number
  cursor?: string | null
}

export function deploymentQueueKey(query: DeploymentQueueQuery) {
  return [
    'vnext:admin:deployment-queue',
    query.status ?? 'all',
    query.page,
    query.pageSize,
    query.cursor ?? '',
  ] as const
}

export function useDeploymentQueue(query: DeploymentQueueQuery) {
  const result = useSWR(deploymentQueueKey(query), () => deploymentQueueAdminApi.list(query), {
    revalidateOnFocus: true,
    refreshWhenHidden: false,
    refreshInterval: (latest) =>
      latest?.items.some((task) => activeDeploymentStatuses.has(task.statusKey.toLowerCase())) ? 3_000 : 15_000,
  })

  return {
    queue: result.data,
    error: result.error,
    isLoading: !result.data && !result.error,
    isRefreshing: result.isValidating,
    mutate: result.mutate,
  }
}

export function useDeploymentTask(selected: DeploymentTask | null) {
  const result = useSWR(
    selected ? (['vnext:admin:deployment-task', selected.id, selected.statusKey, selected.stage] as const) : null,
    ([, id]) => deploymentQueueAdminApi.detail(id),
    {
      revalidateOnFocus: false,
    }
  )
  return {
    task: result.data,
    error: result.error,
    isLoading: Boolean(selected) && !result.data && !result.error,
    mutate: result.mutate,
  }
}
