import { catalogPage } from '../../../shared/useCatalogPagination'
import { useAdminQueryState } from '../shared/useAdminQueryState'

export function useQuestionQuery() {
  const query = useAdminQueryState()
  return { ...query, ...catalogPage(query.page, query.pageSize) }
}
