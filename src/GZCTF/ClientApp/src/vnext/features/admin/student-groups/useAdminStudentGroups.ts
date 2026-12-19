import useSWR from 'swr'
import { commonAdminApi, commonAdminKeys } from '../api'

export function useAdminStudentGroups(keyword = '', includeArchived = false) {
  return useSWR(
    commonAdminKeys.studentGroups(keyword, includeArchived),
    () => commonAdminApi.studentGroups(keyword, includeArchived),
    { revalidateOnFocus: false }
  )
}

export function useAdminStudentGroup(groupId?: number) {
  return useSWR(
    groupId ? commonAdminKeys.studentGroup(groupId) : null,
    ([, id]) => commonAdminApi.studentGroup(id),
    { revalidateOnFocus: false }
  )
}
