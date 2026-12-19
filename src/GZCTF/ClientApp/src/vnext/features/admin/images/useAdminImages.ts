import useSWR from 'swr'
import { imageTemplateAdminApi } from '../api'
import { readAllPages } from '../api/readAllPages'
import { imageStatusMeta } from '../shared/imageDisplay'

export function useAdminImages(enabled = true) {
  const result = useSWR(
    enabled ? 'vnext:admin:images' : null,
    () => readAllPages((page) => imageTemplateAdminApi.list({ page, pageSize: 100 })),
    {
      revalidateOnFocus: false,
      refreshInterval: (data) => (data?.some((template) => imageStatusMeta(template.status).active) ? 5000 : 0),
    }
  )

  return {
    images: result.data,
    error: result.error,
    isLoading: enabled && !result.data && !result.error,
    mutate: result.mutate,
  }
}

export function useDockerRegistry(enabled: boolean) {
  const result = useSWR(enabled ? 'vnext:admin:docker-registry' : null, () => imageTemplateAdminApi.registry(), {
    revalidateOnFocus: false,
    refreshInterval: 60_000,
  })
  return { registry: result.data, error: result.error }
}
