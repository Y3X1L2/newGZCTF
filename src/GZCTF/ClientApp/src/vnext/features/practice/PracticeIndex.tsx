import { ChevronDown } from 'lucide-react'
import { SegmentedControl, segmentedItemClassName } from '../../shared'
import { stampSubjects } from '../../shared/art/LineStamp'
import { PracticeDifficultyPicker } from './PracticeDifficultyPicker'
import type { PracticeCatalog } from './usePracticeCatalog'
import styles from './PracticeCatalog.module.css'

const states: Record<string, string> = { '': '全部', unsolved: '未解', solved: '已解' }

export function PracticeIndex({ catalog }: { catalog: PracticeCatalog }) {
  const { category, solved } = catalog
  return (
    <div role="group" aria-label="题库索引">
      <details className={styles.disclosure}>
        <summary className={styles.mobileTitle}>
          筛选
          <span className={styles.summary}>{[states[solved], catalog.difficultyLabel, category || '全部方向'].join(' · ')}</span>
          <ChevronDown aria-hidden="true" className={styles.chevron} size={16} />
        </summary>
      </details>
      <div className={styles.filters}>
        <SegmentedControl className={styles.status} activeKey={solved} aria-label="完成状态" role="group" size="sm">
          {Object.entries(states).map(([value, label]) => (
            <button
              aria-pressed={solved === value}
              className={segmentedItemClassName}
              key={label}
              onClick={() => catalog.setStatus(value)}
              type="button"
            >
              {label}
            </button>
          ))}
        </SegmentedControl>
        <PracticeDifficultyPicker catalog={catalog} />
        <SegmentedControl
          activeKey={category}
          aria-label="题目分类"
          className={styles.categories}
          keepVertical
          orientation="vertical"
          role="group"
        >
          {['', ...stampSubjects.map(({ name }) => name)].map((name) => (
            <button
              aria-pressed={(category || '') === name}
              className={segmentedItemClassName}
              key={name}
              onClick={() => catalog.setCategory(name)}
              type="button"
            >
              {name || '全部方向'}
              <span className={styles.number} aria-hidden="true">{catalog.categoryCount(name)}</span>
            </button>
          ))}
        </SegmentedControl>
      </div>
    </div>
  )
}
