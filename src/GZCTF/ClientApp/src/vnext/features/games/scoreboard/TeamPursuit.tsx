import type { ScoreboardItem } from '@Api'
import styles from './TeamPursuit.module.css'

function comparisonFor(team: ScoreboardItem, ranked: ScoreboardItem[]) {
  if (team.rank <= 0) return undefined
  if (team.rank === 1) return ranked.find((row) => row.id !== team.id && row.rank > 0)
  return ranked.findLast((row) => row.rank > 0 && row.rank < team.rank)
}

export function TeamPursuit({ mine, ranked }: { mine: ScoreboardItem; ranked: ScoreboardItem[] }) {
  const rival = comparisonFor(mine, ranked)
  const gap = mine.score - (rival?.score ?? mine.score)
  const floor = Math.min(0, mine.score, rival?.score ?? 0)
  const range = Math.max(1, Math.max(0, mine.score, rival?.score ?? 0) - floor)
  const rank = mine.rank > 0 ? `#${String(mine.rank).padStart(2, '0')}` : '—'
  const relation = mine.rank !== 1 ? '追赶' : rival?.rank === 1 ? '并列' : '领先'
  const signed = gap > 0 ? `+${gap}` : String(gap)
  return (
    <section aria-label="本队追分战报" className={styles.band} data-yn-band="">
      <div className={styles.team}>
        <span className={styles.rank} aria-label={`本队名次 ${rank}`}>
          {rank}
        </span>
        <h2 className={styles.name}>{mine.name}</h2>
        <span className={styles.points}>
          {mine.score}
          <span className={styles.unit}>分</span>
        </span>
      </div>
      {rival && (
        <div className={styles.pursuit}>
          <div className={styles.compare}>
            <span className={styles.rival}>
              {relation} <b>{rival.name}</b>
            </span>
            <strong className={styles.gap} aria-label={`分差 ${signed}`}>
              {signed}
            </strong>
          </div>
          <div
            className={styles.scale}
            role="img"
            aria-label={`追分比例尺，本队 ${mine.score} 分，${rival.name} ${rival.score} 分`}
          >
            <progress className={styles.myRule} max={range} value={mine.score - floor} aria-hidden />
            <progress className={styles.theirRule} max={range} value={rival.score - floor} aria-hidden />
          </div>
        </div>
      )}
    </section>
  )
}
