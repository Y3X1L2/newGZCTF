import { ListFilter } from 'lucide-react'
import { ActionButton, SectionHeader, SpecStrip, SpecItem, SurfaceCard } from '../../../shared'
import styles from './TheoryReviewSummary.module.css'
import type { TheoryReviewSummary as ReviewSummary } from './theoryReview'

export type TheoryReviewFilter = 'all' | 'review'

export function TheoryReviewSummary({
  questionCount,
  review,
  filter,
  onFilterChange,
}: {
  questionCount: number
  review: ReviewSummary
  filter: TheoryReviewFilter
  onFilterChange: (filter: TheoryReviewFilter) => void
}) {
  return (
    <SurfaceCard className={styles.summary}>
      <SectionHeader
        title="答卷复盘"
        description={`共 ${questionCount} 题`}
        actions={
          <div className={styles.filters} role="group" aria-label="复盘题目范围">
            <ActionButton
              aria-pressed={filter === 'all'}
              shape="pill"
              tone={filter === 'all' ? 'primary' : 'secondary'}
              onClick={() => onFilterChange('all')}
            >
              全部题目
            </ActionButton>
            <ActionButton
              aria-pressed={filter === 'review'}
              shape="pill"
              tone={filter === 'review' ? 'primary' : 'secondary'}
              disabled={!review.reviewCount}
              icon={<ListFilter size={15} />}
              onClick={() => onFilterChange('review')}
            >
              仅看错题 ({review.reviewCount})
            </ActionButton>
          </div>
        }
      />
      <SpecStrip>
        <SpecItem label="正确" value={review.correctCount} />
        <SpecItem label="错误" value={review.incorrectCount} />
        <SpecItem label="未作答" value={review.unansweredCount} />
        <SpecItem label="正确率" value={`${review.accuracy}%`} />
      </SpecStrip>
    </SurfaceCard>
  )
}
