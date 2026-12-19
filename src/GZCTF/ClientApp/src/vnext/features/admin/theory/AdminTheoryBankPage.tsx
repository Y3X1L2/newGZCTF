import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { theoryAdminApi } from '../api'
import { TheoryBankPanel } from './TheoryBankPanel'
import { useTheoryQuestions } from './useTheoryAdmin'

export function AdminTheoryBankPage() {
  useVNextPageTitle('理论题库')
  const request = useTheoryQuestions()
  return <TheoryBankPanel request={request} commands={theoryAdminApi} />
}
