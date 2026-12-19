import { useState } from 'react'
import { ActionButton, DataTable, StatusBadge, VNextConfirmDialog } from '../../../../shared'
import { formatAdminDate } from '../../shared/adminFormat'
import type { TeamLabGameReleaseOption } from '../../api/teamlabGameAdminApi'

export function TeamLabReleaseSelector({ activeId, releases, disabled, onSelect }: {
  activeId?: string | null
  releases: readonly TeamLabGameReleaseOption[]
  disabled: boolean
  onSelect: (release: TeamLabGameReleaseOption) => Promise<void>
}) {
  const [selected, setSelected] = useState<TeamLabGameReleaseOption | null>(null)
  return <>
    <DataTable caption="场景版本" rows={[...releases]} rowKey={row => row.releaseId}
      emptyTitle="暂无场景版本" emptyDescription="请先在组网环境中发布场景模板。"
      columns={[
        { id: 'name', header: '场景', render: row => <strong>{row.topologyName} v{row.version}</strong> },
        { id: 'network', header: '网段', visibility: 'tablet', render: row => row.networkCount },
        { id: 'assets', header: '资产', render: row => row.assetCount },
        { id: 'time', header: '发布时间', visibility: 'desktop', render: row => formatAdminDate(row.publishedAt, false) },
        { id: 'action', header: '绑定', align: 'right', width: 'compact', render: row =>
          row.releaseId === activeId ? <StatusBadge tone="success">当前版本</StatusBadge> :
            <ActionButton size="sm" disabled={disabled} onClick={() => setSelected(row)}>{activeId ? '切换' : '绑定'}</ActionButton> },
      ]} />
    <VNextConfirmDialog open={!!selected && !disabled} title={activeId ? '切换场景版本？' : '绑定场景版本？'}
      message={selected ? selected.topologyName + ' v' + selected.version : ''}
      description="绑定后请核对考核目标关联的资产。" tone="primary" confirmLabel="确认绑定"
      onClose={() => setSelected(null)} onConfirm={async () => {
        if (!selected || disabled) return false
        setSelected(null)
        await onSelect(selected)
        return true
      }} />
  </>
}
