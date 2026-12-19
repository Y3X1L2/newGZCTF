import type { ChallengeInfo, DivisionItem, ScoreboardItem } from '@Api'
import { DataTable, type DataColumn } from '../../../shared'
import { FieldMark } from '../../../shared/art/FieldMarks'
import styles from './StandingsMatrix.module.css'
import { formatStamp, unbrokenSeal, type TeamLedger } from './scoreboardData'

const legend = [
  ['first', '一血'],
  ['second', '二血'],
  ['third', '三血'],
  ['solved', '已破译'],
] as const

export function MatrixLegend() {
  return (
    <div className={styles.legend} aria-label="解题图例">
      {legend.map(([kind, label]) => (
        <span className={styles.legendKey} key={kind}>
          <FieldMark kind={kind} size={16} />
          {label}
        </span>
      ))}
    </div>
  )
}

export function StandingsMatrix({
  items,
  challenges,
  divisions,
  divisionId,
  myTeamId,
  ledgers,
}: {
  items: ScoreboardItem[]
  challenges: ChallengeInfo[]
  divisions: DivisionItem[]
  divisionId: number
  myTeamId?: number
  ledgers: ReadonlyMap<number, TeamLedger>
}) {
  const divisionNames = new Map(divisions.map((entry) => [entry.id, entry.name]))
  const columns: DataColumn<ScoreboardItem>[] = [
    {
      id: 'rank',
      header: '名次',
      width: 'compact',
      render: (team) => {
        const rank = (divisionId ? team.divisionRank : team.rank) ?? 0
        return <span className={styles.rank}>{rank > 0 ? String(rank).padStart(2, '0') : '—'}</span>
      },
    },
    {
      id: 'team',
      header: '战队',
      render: (team) => (
        <div
          className={styles.team}
          title={team.lastSubmissionTime > 0 ? '最后得分 ' + formatStamp(team.lastSubmissionTime) : undefined}
        >
          <div className={styles.teamHead}>
            <strong>{team.name}</strong>
            {team.id === myTeamId && <span className={styles.own}>本队</span>}
          </div>
          {!divisionId && divisions.length > 1 && team.divisionId != null && (
            <span className={styles.meta}>{divisionNames.get(team.divisionId)}</span>
          )}
        </div>
      ),
    },
    {
      id: 'score',
      header: '总分',
      align: 'right',
      width: 'compact',
      render: (team) => (
        <strong
          className={styles.score}
          title={`CTF ${team.ctfScore} · AWDP ${team.awdScore} · 渗透 ${team.pentestScore}`}
        >
          {team.score}
        </strong>
      ),
    },
    {
      id: 'completed',
      header: '已解',
      width: 'compact',
      align: 'right',
      render: (team) => <span className={styles.number}>{ledgers.get(team.id)?.completed ?? 0}</span>,
    },
    ...challenges.map(
      (challenge, i): DataColumn<ScoreboardItem> => ({
        id: 'challenge-' + challenge.id,
        header: (
          <span
            className={styles.challenge}
            title={`${challenge.title} · ${challenge.score} 分`}
            aria-label={`${challenge.title}，${challenge.score} 分`}
          >
            {challenge.title.replace(/^\d+\s*[·.、]\s*/, '') || String(i + 1).padStart(2, '0')}
          </span>
        ),
        render: (team) => {
          const cell = ledgers.get(team.id)?.results.get(challenge.id) ?? unbrokenSeal
          const description = `${challenge.title} · ${cell.description}`
          return (
            <span className={styles.seal} data-kind={cell.kind} role="img" aria-label={description} title={description}>
              {cell.kind === 'open' ? (
                <span className={styles.open} />
              ) : cell.kind === 'partial' ? (
                cell.mark
              ) : (
                <FieldMark kind={cell.kind} size={22} />
              )}
            </span>
          )
        },
      })
    ),
  ]
  return (
    <DataTable
      caption="积分排名与各题解出情况"
      columns={columns}
      rows={items}
      rowKey={(team) => team.id}
      rowClassName={(team) => (team.id === myTeamId ? styles.mine : undefined)}
    />
  )
}
