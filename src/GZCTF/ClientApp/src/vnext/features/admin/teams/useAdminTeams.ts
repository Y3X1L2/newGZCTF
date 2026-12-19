import useSWR from 'swr'
import { commonAdminApi, commonAdminKeys, type AdminTeamListQuery } from '../api'

export function useAdminTeams(filters: AdminTeamListQuery) {
  return useSWR(commonAdminKeys.teams(filters), () => commonAdminApi.teams(filters), {
    keepPreviousData: true,
    revalidateOnFocus: false,
  })
}
