import { TheoryQuestionType } from '@Api'
import type { TheoryReviewState } from './theoryReview'

export function questionTypeLabel(type?: TheoryQuestionType) {
  if (type === TheoryQuestionType.MultipleChoice) return '多选题'
  if (type === TheoryQuestionType.TrueFalse) return '判断题'
  return '单选题'
}

export function questionTypeShort(type?: TheoryQuestionType) {
  if (type === TheoryQuestionType.MultipleChoice) return '多选'
  if (type === TheoryQuestionType.TrueFalse) return '判断'
  return '单选'
}

export function reviewStateLabel(state: TheoryReviewState) {
  if (state === 'correct') return '回答正确'
  if (state === 'unanswered') return '未作答'
  return '回答错误'
}
