import { Check } from 'lucide-react'
import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef } from 'react'
import { LineStamp } from '../../../shared/art/LineStamp'
import { ProgressRing } from '../../../shared/art/ProgressRing'
import { LineSpotTile } from '../../../shared/art/spot'
import styles from './ChallengeCatalog.module.css'
import { categoryLabel } from './challengeCategories'
import { type ChallengeGroup, trackCode, trackOrder, trackTheme, trackTone } from './challengeTracks'

function TrackProgress({ total, solved, all }: { total: number; solved: number; all: boolean }) {
  if (all) {
    return (
      <span className={styles.total} aria-hidden="true">
        <progress className={styles.progress} value={solved} max={total || 1} />
        {solved}/{total}
      </span>
    )
  }
  if (total > 5) {
    return total === solved ? (
      <span className={styles.cleared}>
        <Check size={12} strokeWidth={2.4} aria-hidden />
      </span>
    ) : (
      <ProgressRing className={styles.ring} value={solved} max={total} />
    )
  }
  return (
    <span className={styles.beads} aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span className={styles.bead} data-filled={i < solved || undefined} key={i} />
      ))}
    </span>
  )
}

export function ChallengeTrackNavigator({
  groups,
  completedIds,
  category,
  onCategoryChange,
}: {
  groups: ChallengeGroup[]
  completedIds: Set<number>
  category: string | null
  onCategoryChange: (category: string | null) => void
}) {
  const rail = useRef<HTMLDivElement>(null)
  const groupId = useId()
  const reduceMotion = useReducedMotion()
  const entries = groups
    .filter((group) => group.challenges.length)
    .map((group) => ({
      code: trackCode(group.category),
      count: group.challenges.length,
      solved: group.challenges.filter((challenge) => completedIds.has(challenge.id)).length,
    }))
    .sort((a, b) => trackOrder(a.code) - trackOrder(b.code))
  const all = {
    code: null,
    count: entries.reduce((sum, entry) => sum + entry.count, 0),
    solved: entries.reduce((sum, entry) => sum + entry.solved, 0),
  }

  useEffect(() => {
    const list = rail.current
    const active = list?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!list || !active || list.scrollWidth <= list.clientWidth) return
    const item = active.getBoundingClientRect()
    const frame = list.getBoundingClientRect()
    if (item.left < frame.left) list.scrollLeft -= frame.left - item.left
    else if (item.right > frame.right) list.scrollLeft += item.right - frame.right
  }, [category, groups])

  return (
    <nav aria-label="学科方向" className={styles.navigator}>
      <LayoutGroup id={groupId}>
        <div className={styles.rail} ref={rail}>
          {[all, ...entries].map(({ code, count, solved }) => (
            <button
              aria-label={code ? categoryLabel(code) : '全部题目'}
              aria-description={`本队已破译 ${solved} / ${count}`}
              aria-pressed={code === category}
              className={`${trackTheme} ${styles.track}`}
              data-all-tracks={code === null || undefined}
              data-track={trackTone(code)}
              key={code ?? 'all'}
              onClick={() => onCategoryChange(code)}
              type="button"
            >
              {code === category && (
                <motion.span
                  aria-hidden="true"
                  className={styles.selection}
                  initial={false}
                  layoutId={reduceMotion ? undefined : 'track-selection'}
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                />
              )}
              {code ? (
                <LineStamp category={code} size="sm" />
              ) : (
                <span className={styles.allStamp}>
                  <LineSpotTile palette="sand" icon="sealed-envelope" />
                </span>
              )}
              <span className={styles.name}>{code ? categoryLabel(code) : '全部题目'}</span>
              <TrackProgress total={count} solved={solved} all={code === null} />
            </button>
          ))}
        </div>
      </LayoutGroup>
    </nav>
  )
}
