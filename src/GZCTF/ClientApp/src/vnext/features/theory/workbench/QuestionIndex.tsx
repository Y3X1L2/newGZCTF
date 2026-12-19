import { Bookmark, Check, CircleCheck, CircleX } from 'lucide-react'
import styles from './QuestionIndex.module.css'
import { questionTypeLabel, questionTypeShort, reviewStateLabel } from './theoryDisplay'
import type { ReviewableTheoryQuestion, TheoryReviewItem } from './theoryReview'

export interface IndexedTheoryQuestion {
  question: ReviewableTheoryQuestion
  questionIndex: number
}

export function QuestionIndex({
  entries,
  answers,
  activeIndex,
  reviewQuestionIds,
  reviewResults,
  onSelect,
}: {
  entries: IndexedTheoryQuestion[]
  answers: Record<number, number[]>
  activeIndex: number
  reviewQuestionIds: Set<number>
  reviewResults: Map<number, TheoryReviewItem>
  onSelect: (index: number) => void
}) {
  const reviewing = reviewResults.size > 0
  return (
    <div className={styles.indexContent}>
      <div className={styles.indexGrid}>
        {entries.map(({ question, questionIndex }) => {
          const questionId = question.id ?? 0
          const answered = (answers[questionId]?.length ?? 0) > 0
          const review = reviewQuestionIds.has(questionId)
          const result = reviewResults.get(questionId)
          const active = activeIndex === questionIndex
          const state = result?.state ?? (review ? 'review' : answered ? 'answered' : undefined)
          return (
            <button
              aria-label={`第 ${questionIndex + 1} 题，${questionTypeLabel(question.type)}，${result ? reviewStateLabel(result.state) : answered ? '已作答' : '未作答'}${review ? '，待检查' : ''}`}
              aria-current={active ? 'step' : undefined}
              className={styles.indexItem}
              data-state={state}
              key={questionId}
              onClick={() => onSelect(questionIndex)}
              type="button"
            >
              <strong className={styles.indexNumber}>{questionIndex + 1}</strong>
              <small className={styles.indexType}>{questionTypeShort(question.type)}</small>
              {result?.state === 'correct' ? (
                <CircleCheck aria-hidden="true" className={styles.indexIcon} size={13} />
              ) : result ? (
                <CircleX aria-hidden="true" className={styles.indexIcon} size={13} />
              ) : answered ? (
                <Check aria-hidden="true" className={styles.indexIcon} size={13} />
              ) : null}
              {!reviewing && review ? (
                <Bookmark aria-hidden="true" className={styles.bookmark} fill="currentColor" size={12} />
              ) : null}
            </button>
          )
        })}
      </div>
      <div className={styles.indexLegend}>
        <span className={styles.legendItem}>
          <i className={styles.swatch} data-state="current" />
          当前
        </span>
        {reviewing ? (
          <>
            <span className={styles.legendItem}>
              <i className={styles.swatch} data-state="correct" />
              正确
            </span>
            <span className={styles.legendItem}>
              <i className={styles.swatch} data-state="incorrect" />
              错误 / 未答
            </span>
          </>
        ) : (
          <>
            <span className={styles.legendItem}>
              <i className={styles.swatch} data-state="answered" />
              已答
            </span>
            <span className={styles.legendItem}>
              <i className={styles.swatch} data-state="review" />
              待检查
            </span>
          </>
        )}
      </div>
    </div>
  )
}
