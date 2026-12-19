import useSWR from 'swr'
import { awdpAdminApi } from './api/awdpAdminApi'

export function useAwdpStatus(gameId: number) {
  return useSWR(gameId ? ['vnext:admin:awdp-status', gameId] : null,
    () => awdpAdminApi.status(gameId), { refreshInterval: 30_000 })
}

export function useAwdpServices(gameId: number) {
  return useSWR(gameId ? ['awdp:services', gameId] : null, () => awdpAdminApi.services(gameId))
}
