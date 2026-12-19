import useSWR from 'swr'
import { commonAdminApi, commonAdminKeys, type AdminUserListQuery } from '../api'

export function useAdminUsers(filters: AdminUserListQuery) {
  return useSWR(commonAdminKeys.users(filters), () => commonAdminApi.users(filters), {
    keepPreviousData: true,
    revalidateOnFocus: false,
  })
}
