import type { ScoreboardItem } from '@Api'
import { SurfaceCard } from '../../../shared'
import { FieldMark, PodiumCrest } from '../../../shared/art/FieldMarks'
import styles from './PodiumShowcase.module.css'
import type { TeamLedger } from './scoreboardData'

const places = ['冠军', '亚军', '季军'] as const

export function PodiumShowcase({
  ranked,
  ledgers,
}: {
  ranked: ScoreboardItem[]
  ledgers: ReadonlyMap<number, TeamLedger>
}) {
  const placesInPlay = ([1, 2, 3] as const)
    .map((rank) => ({ rank, teams: ranked.filter((team) => team.rank === rank) }))
    .filter((place) => place.teams.length)
  if (!placesInPlay.length) return null
  return (
    <section aria-label="三甲揭榜台" className={styles.podium} data-places={placesInPlay.length}>
      {placesInPlay.map(({ rank, teams }) => (
        <SurfaceCard
          as="article"
          aria-label={places[rank - 1]}
          key={rank}
          className={styles.honour + ' ' + (rank === 1 ? styles.champion : rank === 2 ? styles.silver : styles.bronze)}
        >
          <div className={styles.medallion}>
            <PodiumCrest rank={rank} size={104} className={styles.crest} />
          </div>
          <div className={styles.winners}>
            {teams.map((team) => {
              const ledger = ledgers.get(team.id)!
              return (
                <div className={styles.winner} key={team.id}>
                  <h2 className={styles.team}>{team.name}</h2>
                  <div className={styles.points} aria-label={`总分 ${team.score}`}>
                    {team.score}
                  </div>
                  <div className={styles.marks}>
                    <span
                      className={styles.tally}
                      role="img"
                      aria-label={`破译 ${ledger.completed} 题`}
                      title={`破译 ${ledger.completed} 题`}
                    >
                      <FieldMark kind="flag" />
                      {ledger.completed}
                    </span>
                    <span
                      className={styles.tally}
                      role="img"
                      aria-label={`一血 ${ledger.firsts} 次`}
                      title={`一血 ${ledger.firsts} 次`}
                    >
                      <FieldMark kind="first" />
                      {ledger.firsts}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </SurfaceCard>
      ))}
    </section>
  )
}
