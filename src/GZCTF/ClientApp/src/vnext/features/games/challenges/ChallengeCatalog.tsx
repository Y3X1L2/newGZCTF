import { motion, useReducedMotion } from 'motion/react'
import type { ChallengeInfo } from '@Api'
import { DataState, FilterBar, SearchInput, SegmentedControl, segmentedItemClassName } from '../../../shared'
import accessibility from '../../../shared/Accessibility.module.css'
import { ChallengeTicket } from './ChallengeTicket'
import { ChallengeTrackNavigator } from './ChallengeTrackNavigator'
import styles from './ChallengesPage.module.css'
import { categoryLabel } from './challengeCategories'
import { type ChallengeGroup, type ChallengeStatus, trackCode } from './challengeTracks'

export type { ChallengeGroup, ChallengeStatus } from './challengeTracks'

const filters = [
  ['all', '全部'],
  ['unsolved', '未解出'],
  ['solved', '已解出'],
] as const

export function ChallengeCatalog({
  groups,
  completedIds,
  category,
  status,
  query,
  knownFeatures,
  onCategoryChange,
  onStatusChange,
  onQueryChange,
  onSelect,
}: {
  groups: ChallengeGroup[]
  completedIds: Set<number>
  category: string | null
  status: ChallengeStatus
  query: string
  knownFeatures?: ReadonlyMap<number, string[]>
  onCategoryChange: (category: string | null) => void
  onStatusChange: (status: ChallengeStatus) => void
  onQueryChange: (value: string) => void
  onSelect: (challenge: ChallengeInfo, button: HTMLButtonElement) => void
}) {
  const reduceMotion = useReducedMotion()
  const selected = category ? trackCode(category) : null
  const keyword = query.trim().toLowerCase()
  const tickets = groups
    .filter((group) => !selected || trackCode(group.category) === selected)
    .flatMap((group) => group.challenges.map((item) => ({ item, subject: item.category || group.category })))
    .filter(({ item, subject }) => {
      const statusMatches = status === 'all' || completedIds.has(item.id) === (status === 'solved')
      return statusMatches && `${item.title} ${subject} ${categoryLabel(subject)}`.toLowerCase().includes(keyword)
    })

  return (
    <div className={styles.workspaceLayout}>
      <ChallengeTrackNavigator
        groups={groups}
        completedIds={completedIds}
        category={selected}
        onCategoryChange={onCategoryChange}
      />
      <section aria-label="赛题选盘" className={styles.catalog}>
        <FilterBar className={styles.toolbar}>
          <SegmentedControl aria-label="攻克状态" activeKey={status} role="group" size="sm">
            {filters.map(([value, label]) => (
              <button
                aria-pressed={status === value}
                className={segmentedItemClassName}
                key={value}
                onClick={() => onStatusChange(value)}
                type="button"
              >
                {label}
              </button>
            ))}
          </SegmentedControl>
          <SearchInput
            className={styles.search}
            label="搜索赛题"
            size="sm"
            value={query}
            onValueChange={onQueryChange}
          />
        </FilterBar>
        <span aria-live="polite" className={accessibility.srOnly}>
          共 {tickets.length} 题
        </span>
        {tickets.length ? (
          <ul aria-label="赛题封套" className={styles.tickets}>
            {tickets.map(({ item, subject }) => (
              <motion.li
                className={styles.slot}
                key={`${selected}:${status}:${keyword}:${item.id}`}
                initial={reduceMotion ? false : { opacity: 0.3, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.2, ease: 'easeOut' }}
              >
                <ChallengeTicket
                  item={item}
                  category={subject}
                  solved={completedIds.has(item.id)}
                  features={knownFeatures?.get(item.id)}
                  onSelect={onSelect}
                />
              </motion.li>
            ))}
          </ul>
        ) : (
          <DataState title="没有符合条件的赛题" description="可以切换学科方向、攻克状态或搜索词。" />
        )}
      </section>
    </div>
  )
}
