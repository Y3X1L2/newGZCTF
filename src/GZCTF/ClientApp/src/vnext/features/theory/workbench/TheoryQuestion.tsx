import { Bookmark, Check, CircleCheck, CircleX } from 'lucide-react'
import type { Ref } from 'react'
import { TheoryQuestionType } from '@Api'
import { MarkdownContent } from '../../../shared/MarkdownContent'
import { StatusPill } from '../../../shared/Primitives'
import styles from './TheoryQuestion.module.css'
import { questionTypeLabel, reviewStateLabel } from './theoryDisplay'
import type { ReviewableTheoryQuestion, TheoryReviewItem } from './theoryReview'

function optionKey(index: number) {
  return index < 26 ? String.fromCharCode(65 + index) : String(index + 1)
}

export function TheoryQuestion({
  question,
  headingRef,
  selectedIndexes,
  disabled,
  direction,
  onChange,
  review,
  onToggleReview,
  reviewResult,
}: {
  question: ReviewableTheoryQuestion
  headingRef: Ref<HTMLHeadingElement>
  selectedIndexes: number[]
  disabled: boolean
  direction: 'forward' | 'backward'
  onChange: (selectedIndexes: number[]) => void
  review: boolean
  onToggleReview: () => void
  reviewResult?: TheoryReviewItem
}) {
  const multiple = question.type === TheoryQuestionType.MultipleChoice
  const questionId = question.id ?? 0
  const selected = new Set(selectedIndexes)

  const changeOption = (index: number, checked: boolean) => {
    if (disabled) return
    if (!multiple) {
      onChange([index])
      return
    }
    const next = new Set(selected)
    if (checked) next.add(index)
    else next.delete(index)
    onChange([...next])
  }

  return (
    <article className={styles.question} data-direction={direction}>
      <header className={styles.questionHeader}>
        <div className={styles.questionMeta}>
          <StatusPill>{questionTypeLabel(question.type)}</StatusPill>
          {reviewResult ? (
            <StatusPill tone={reviewResult.state === 'correct' ? 'success' : 'danger'}>
              {reviewStateLabel(reviewResult.state)}
            </StatusPill>
          ) : null}
          <span>{question.score ?? 0} 分</span>
        </div>
        {!disabled ? (
          <button aria-pressed={review} className={styles.reviewButton} onClick={onToggleReview} type="button">
            <Bookmark fill={review ? 'currentColor' : 'none'} size={16} />
            {review ? '已标记待检查' : '标记待检查'}
          </button>
        ) : null}
      </header>

      <h2 className={styles.title} ref={headingRef} tabIndex={-1}>
        {question.title || `题目 ${questionId}`}
      </h2>
      {question.content ? <MarkdownContent source={question.content} /> : null}

      <fieldset className={styles.options} disabled={disabled}>
        <legend className={styles.srOnly}>{questionTypeLabel(question.type)}选项</legend>
        {(question.options ?? []).map((option, index) => {
          const checked = selected.has(index)
          const correct = reviewResult?.correctIndexes.includes(index) ?? false
          const incorrect = Boolean(reviewResult && checked && !correct)
          const inputId = `theory-${questionId}-${index}`
          const state = correct ? 'correct' : incorrect ? 'incorrect' : checked ? 'selected' : undefined
          return (
            <label className={styles.option} data-state={state} htmlFor={inputId} key={inputId}>
              <input
                className={styles.input}
                aria-description={correct ? '正确选项' : incorrect ? '错选选项' : undefined}
                checked={checked}
                id={inputId}
                name={`theory-${questionId}`}
                onChange={(event) => changeOption(index, event.currentTarget.checked)}
                type={multiple ? 'checkbox' : 'radio'}
                value={index}
              />
              <span className={styles.optionKey}>{optionKey(index)}</span>
              <span className={styles.optionText}>{option}</span>
              {correct ? (
                <CircleCheck aria-hidden="true" size={18} />
              ) : incorrect ? (
                <CircleX aria-hidden="true" size={18} />
              ) : checked ? (
                <Check aria-hidden="true" size={18} />
              ) : null}
            </label>
          )
        })}
      </fieldset>
    </article>
  )
}
