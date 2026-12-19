import { DataTable, StatusBadge } from '../../../shared'
import { formatAwdpTime, patchMeta, type AwdpAttackLog, type AwdpPatchSubmission } from '../../awdp/awdpDomain'
import { TableIdentity } from '../shared/TableIdentity'
import { AwdpAttackLogPanel, AwdpPatchLogPanel } from './AwdpAuditPanels'
import type { RecordFilter } from './useAwdpRecords'
import styles from './AdminAwdp.module.css'

interface RecordTableProps {
  filter: RecordFilter
  patches: AwdpPatchSubmission[]
  attacks: AwdpAttackLog[]
}

export function AwdpRecordTable({ filter, patches, attacks }: RecordTableProps) {
  if (filter === 'patches') return <AwdpPatchLogPanel patches={patches} />
  if (filter === 'attacks') return <AwdpAttackLogPanel logs={attacks} />

  const rows = [
    ...patches.map(item => ({
      key: 'patch:' + item.id,
      time: item.submittedAt,
      kind: '补丁',
      service: item.serviceName,
      team: item.teamName,
      detail: '第 ' + item.roundNumber + ' 轮',
      result: patchMeta(item.finalStatus),
    })),
    ...attacks.map(item => ({
      key: 'attack:' + item.key,
      time: item.time,
      kind: '攻击',
      service: item.serviceName,
      team: item.attackerTeam,
      detail: '目标 · ' + item.victimTeam,
      result: item.points,
    })),
  ].sort((a, b) => (b.time ?? 0) - (a.time ?? 0))

  return (
    <DataTable caption="AWDP 全部比赛记录" rows={rows} rowKey={item => item.key} emptyTitle="暂无比赛记录"
      columns={[
        { id: 'time', header: '时间', visibility: 'tablet', width: 'medium',
          render: item => <span className={styles.mono}>{formatAwdpTime(item.time)}</span> },
        { id: 'kind', header: '类型 / 服务', width: 'medium',
          render: item => <TableIdentity title={item.kind} detail={item.service} /> },
        { id: 'team', header: '战队', width: 'wide',
          render: item => <TableIdentity title={item.team} detail={item.detail} /> },
        { id: 'result', header: '结果', align: 'right', width: 'compact',
          render: ({ result }) => typeof result === 'number'
            ? <strong className={styles.score}>+{result}</strong>
            : <StatusBadge tone={result.tone}>{result.label}</StatusBadge> },
      ]} />
  )
}
