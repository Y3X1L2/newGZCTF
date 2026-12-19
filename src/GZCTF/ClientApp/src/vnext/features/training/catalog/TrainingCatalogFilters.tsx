import { SlidersHorizontal } from 'lucide-react'
import { type ReactNode, useSyncExternalStore } from 'react'
import { FilterBar, SearchInput, SegmentedControl, segmentedItemClassName, PopoverSelect } from '../../../shared'
import { ToolbarDisclosure } from '../../../shared/ToolbarDisclosure'
import type { TrainingScope } from '../training'
import styles from './TrainingPage.module.css'

const compactQuery = '(max-width: 740px)'
const readCompact = () => window.matchMedia(compactQuery).matches
function subscribeCompact(onChange: () => void) {
  const media = window.matchMedia(compactQuery)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

export function TrainingCatalogFilters({
  children,
  scope,
  scopes,
  tag,
  tags,
  query,
  onChange,
}: {
  children: ReactNode
  scope: TrainingScope
  scopes: Array<{ id: TrainingScope; label: string }>
  tag: string
  tags: string[]
  query: string
  onChange: (key: 'q' | 'scope' | 'tag', value: string) => void
}) {
  const compact = useSyncExternalStore(subscribeCompact, readCompact)
  const filters = (
    <div className={styles.filters}>
      <SegmentedControl
        activeKey={scope}
        aria-label="课程范围"
        keepVertical={compact}
        orientation={compact ? 'vertical' : 'horizontal'}
        role="group"
        size="sm"
      >
        {scopes.map((item) => (
          <button
            aria-pressed={scope === item.id}
            className={segmentedItemClassName}
            key={item.id}
            onClick={() => onChange('scope', item.id === 'all' ? '' : item.id)}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </SegmentedControl>
      {tags.length > 0 && (
        <PopoverSelect
          label="课程标签"
          value={tag}
          onChange={(value) => onChange('tag', value)}
          options={[{ value: '', label: '全部标签' }, ...tags.map((value) => ({ value, label: value }))]}
        />
      )}
    </div>
  )
  return (
    <FilterBar className={styles.toolbar}>
      <SearchInput
        label="搜索课程"
        className={styles.search}
        onValueChange={(value) => onChange('q', value)}
        placeholder="搜索课程名称、摘要或标签"
        value={query}
      />
      {compact ? (
        <ToolbarDisclosure
          label="筛选课程"
          heading="课程筛选"
          wide
          icon={<SlidersHorizontal aria-hidden size={18} />}
          indicator={scope !== 'all' || !!tag}
        >
          {() => filters}
        </ToolbarDisclosure>
      ) : (
        filters
      )}
      <div className={styles.actions}>{children}</div>
    </FilterBar>
  )
}
