import { ActionButton, DataState, PageShell } from '../../../shared'
import { errorMessage } from '../../../shared/errors'
import { AdminPageHeader } from '../shared/AdminWorkbench'

export function GameReadError({ title, error, retry }: {
  title: string
  error: unknown
  retry: () => Promise<unknown>
}) {
  return (
    <PageShell>
      <AdminPageHeader title={title} />
      <DataState
        title="读取失败"
        description={errorMessage(error, '数据暂时无法读取，请稍后重试。')}
        error={error}
        action={<ActionButton onClick={retry}>重新加载</ActionButton>}
      />
    </PageShell>
  )
}
