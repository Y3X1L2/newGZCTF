import { ChevronLeft, ChevronRight, ListChecks, Save, Send } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { TheoryAnswerSheetEditModel, TheoryPlayerPaperModel } from '@Api'
import {
  ActionButton,
  EditorActionBar,
  InlineFeedback,
  PageHeader,
  ResourceMeter,
  SectionHeader,
  SpecItem,
  SpecStrip,
  SurfaceCard,
  VNextDialog,
} from '../../../shared'
import { QuestionIndex, type IndexedTheoryQuestion } from './QuestionIndex'
import styles from './TheoryExamWorkbench.module.css'
import { TheoryQuestion } from './TheoryQuestion'
import { TheoryReviewFilter, TheoryReviewSummary } from './TheoryReviewSummary'
import { buildTheoryReview, type ReviewableTheoryQuestion } from './theoryReview'
import { useTheoryExamSession } from './useTheoryExamSession'

function formatTimestamp(value?: number | null) {
  if (!value) return '--'
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(value)
}

export function TheoryExamWorkbench({
  initialPaper,
  saveDraft,
  submit,
  deadline,
  onSubmitted,
  revealCorrectAnswers = false,
}: {
  initialPaper: TheoryPlayerPaperModel
  saveDraft: (data: TheoryAnswerSheetEditModel) => Promise<TheoryPlayerPaperModel>
  submit: (data: TheoryAnswerSheetEditModel) => Promise<TheoryPlayerPaperModel>
  deadline?: number | null
  onSubmitted?: (paper: TheoryPlayerPaperModel) => void
  revealCorrectAnswers?: boolean
}) {
  const session = useTheoryExamSession({ initialPaper, saveDraft, submit, onSubmitted })
  const questions = useMemo(
    () =>
      ([...(session.paper.questions ?? [])] as ReviewableTheoryQuestion[])
        .filter((question) => question.id !== undefined)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [session.paper.questions]
  )
  const questionHeading = useRef<HTMLHeadingElement>(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [indexOpen, setIndexOpen] = useState(false)
  const [questionFilter, setQuestionFilter] = useState<TheoryReviewFilter>('all')

  const reviewDataMissing = session.submitted && revealCorrectAnswers && (session.paper.answers?.length ?? 0) === 0
  const reviewSummary = useMemo(() => buildTheoryReview(questions, session.answers), [questions, session.answers])
  const canReview = session.submitted && revealCorrectAnswers && !reviewDataMissing && reviewSummary.available
  const reviewResults = useMemo(
    () => new Map(canReview ? reviewSummary.items.map((item) => [item.question.id ?? 0, item]) : []),
    [canReview, reviewSummary.items]
  )
  const indexedQuestions = useMemo<IndexedTheoryQuestion[]>(
    () => questions.map((question, questionIndex) => ({ question, questionIndex })),
    [questions]
  )
  const visibleQuestions = useMemo(
    () =>
      questionFilter === 'review' && canReview
        ? indexedQuestions.filter(({ question }) => reviewResults.get(question.id ?? 0)?.state !== 'correct')
        : indexedQuestions,
    [canReview, indexedQuestions, questionFilter, reviewResults]
  )
  const visiblePosition = visibleQuestions.findIndex(({ questionIndex }) => questionIndex === currentIndex)

  useEffect(() => {
    if (!questions.length) return
    setCurrentIndex((current) => Math.min(current, questions.length - 1))
  }, [questions.length])

  useEffect(() => {
    if (questionFilter !== 'review' || !canReview) return
    if (!visibleQuestions.length) {
      setQuestionFilter('all')
      return
    }
    if (visiblePosition < 0) setCurrentIndex(visibleQuestions[0].questionIndex)
  }, [canReview, questionFilter, visiblePosition, visibleQuestions])

  const answeredCount = questions.filter((question) => (session.answers[question.id ?? 0]?.length ?? 0) > 0).length
  const unansweredCount = Math.max(0, questions.length - answeredCount)
  const progress = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0
  const currentQuestion = questions[currentIndex]
  const currentQuestionId = currentQuestion?.id ?? 0
  const currentReviewResult = reviewResults.get(currentQuestionId)

  // Wait for the new question and for a mobile index dialog to return its focus.
  function focusQuestion() {
    window.requestAnimationFrame(() => {
      const target = questionHeading.current
      target?.focus({ preventScroll: true })
      target?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
    })
  }

  function changeFilter(next: TheoryReviewFilter) {
    setQuestionFilter(next)
    if (next !== 'review') return
    const firstMistake = indexedQuestions.find(
      ({ question }) => reviewResults.get(question.id ?? 0)?.state !== 'correct'
    )
    if (firstMistake && currentReviewResult?.state === 'correct') setCurrentIndex(firstMistake.questionIndex)
    focusQuestion()
  }

  const goToQuestion = (nextIndex: number) => {
    const bounded = Math.min(Math.max(nextIndex, 0), questions.length - 1)
    setIndexOpen(false)
    focusQuestion()
    if (bounded === currentIndex) return
    setDirection(bounded > currentIndex ? 'forward' : 'backward')
    setCurrentIndex(bounded)
    void session.saveDraftNow()
  }

  const goToRelativeQuestion = (offset: number) => {
    if (visiblePosition < 0) return
    const next = visibleQuestions[visiblePosition + offset]
    if (next) goToQuestion(next.questionIndex)
  }

  const saveLabel =
    session.saveState === 'saving'
      ? '正在保存'
      : session.saveState === 'dirty'
        ? '有未保存修改'
        : session.saveState === 'error'
          ? '保存失败'
          : session.savedAt
            ? `已保存 ${formatTimestamp(session.savedAt)}`
            : '尚未修改'

  const confirmSubmit = async () => {
    const succeeded = await session.submitAnswers()
    if (succeeded) setConfirmOpen(false)
  }

  if (!questions.length) {
    return <InlineFeedback tone="danger">试卷中没有可作答题目，请联系比赛管理员检查试卷配置。</InlineFeedback>
  }

  return (
    <div className={styles.workbench}>
      <PageHeader border={false} title={session.paper.title || '理论考试'} description={session.paper.description} />
      <SpecStrip>
        <SpecItem label="试卷满分" value={session.paper.totalScore ?? 0} />
        {deadline && <SpecItem label="截止时间" value={formatTimestamp(deadline)} />}
        {session.submitted && <SpecItem label="得分" value={session.paper.score ?? 0} />}
      </SpecStrip>
      {reviewDataMissing ? (
        <InlineFeedback>该历史答卷缺少逐题作答记录。</InlineFeedback>
      ) : (
        <ResourceMeter
          label="答题进度"
          value={answeredCount}
          max={questions.length}
          detail={`${answeredCount} / ${questions.length} 已作答 · ${progress}%`}
          tone="ink"
        />
      )}
      {session.saveError ? (
        <div className={styles.feedbackRow}>
          <InlineFeedback tone="danger">{session.saveError}</InlineFeedback>
          <ActionButton onClick={() => session.saveDraftNow()} shape="pill" type="button">
            重试保存
          </ActionButton>
        </div>
      ) : null}
      {session.submitError ? <InlineFeedback tone="danger">{session.submitError}</InlineFeedback> : null}
      {reviewDataMissing ? (
        <InlineFeedback>这份答卷只保留了总成绩。</InlineFeedback>
      ) : session.submitted ? (
        <InlineFeedback tone="success">
          答卷已于 {formatTimestamp(session.paper.submittedAt)} 提交，当前页面为只读状态。
        </InlineFeedback>
      ) : null}

      {canReview ? (
        <TheoryReviewSummary
          filter={questionFilter}
          onFilterChange={changeFilter}
          questionCount={questions.length}
          review={reviewSummary}
        />
      ) : null}

      <div className={styles.mobileIndexBar}>
        <span>
          第 {currentIndex + 1} 题，共 {questions.length} 题
        </span>
        <ActionButton icon={<ListChecks size={17} />} onClick={() => setIndexOpen(true)} shape="pill" type="button">
          题目索引
        </ActionButton>
      </div>

      <div className={styles.examLayout}>
        <div className={styles.questionColumn}>
          {currentQuestion ? (
            <TheoryQuestion
              headingRef={questionHeading}
              direction={direction}
              disabled={session.submitted || session.submitting}
              key={currentQuestionId}
              onChange={(selectedIndexes) => session.updateAnswer(currentQuestionId, selectedIndexes)}
              onToggleReview={() => session.toggleReview(currentQuestionId)}
              question={currentQuestion}
              review={session.reviewQuestionIds.has(currentQuestionId)}
              reviewResult={currentReviewResult}
              selectedIndexes={session.answers[currentQuestionId] ?? []}
            />
          ) : null}

          <nav aria-label="题目切换" className={styles.questionNavigation}>
            <ActionButton
              disabled={visiblePosition <= 0}
              icon={<ChevronLeft size={17} />}
              onClick={() => goToRelativeQuestion(-1)}
              shape="pill"
              type="button"
            >
              上一题
            </ActionButton>
            <span>
              第 {currentIndex + 1} / {questions.length} 题
              {questionFilter === 'review' ? ` · 错题 ${visiblePosition + 1} / ${visibleQuestions.length}` : ''}
            </span>
            <ActionButton
              disabled={visiblePosition < 0 || visiblePosition >= visibleQuestions.length - 1}
              icon={<ChevronRight size={17} />}
              onClick={() => goToRelativeQuestion(1)}
              shape="pill"
              type="button"
            >
              下一题
            </ActionButton>
          </nav>
        </div>

        <SurfaceCard as="aside" className={styles.indexRail}>
          <SectionHeader title="题目索引" />
          <QuestionIndex
            activeIndex={currentIndex}
            answers={session.answers}
            entries={visibleQuestions}
            onSelect={goToQuestion}
            reviewQuestionIds={session.reviewQuestionIds}
            reviewResults={reviewResults}
          />
        </SurfaceCard>
      </div>

      {!session.submitted && (
        <EditorActionBar
          status={
            <span role="status" data-save-state={session.saveState}>
              {saveLabel}
            </span>
          }
        >
          <ActionButton
            disabled={session.saveState === 'saving' || session.submitting}
            icon={<Save size={17} />}
            onClick={() => session.saveDraftNow()}
            shape="pill"
            type="button"
          >
            保存草稿
          </ActionButton>
          <ActionButton
            disabled={session.submitting}
            icon={<Send size={17} />}
            onClick={() => setConfirmOpen(true)}
            tone="primary"
            shape="pill"
            type="button"
          >
            {session.submitting ? '正在提交' : '最终提交'}
          </ActionButton>
        </EditorActionBar>
      )}

      <VNextDialog
        description={`当前已作答 ${answeredCount} 题，仍有 ${unansweredCount} 题未作答。提交后答案不可修改。`}
        closeDisabled={session.submitting}
        footer={
          <>
            <ActionButton
              disabled={session.submitting}
              onClick={() => setConfirmOpen(false)}
              shape="pill"
              type="button"
            >
              继续检查
            </ActionButton>
            <ActionButton
              disabled={session.submitting}
              icon={<Send size={17} />}
              onClick={() => confirmSubmit()}
              tone="primary"
              shape="pill"
              type="button"
            >
              {session.submitting ? '正在提交' : '确认最终提交'}
            </ActionButton>
          </>
        }
        onClose={() => {
          if (!session.submitting) setConfirmOpen(false)
        }}
        open={confirmOpen && !session.submitted}
        title="确认提交答卷"
      >
        <InlineFeedback>最终提交将立即判分。系统只接受一次最终提交，多选题须完全匹配才得分。</InlineFeedback>
        <SpecStrip>
          <SpecItem label="题目总数" value={questions.length} />
          <SpecItem label="已作答" value={answeredCount} />
          <SpecItem label="未作答" value={unansweredCount} />
        </SpecStrip>
      </VNextDialog>

      <VNextDialog title="题目索引" open={indexOpen} onClose={() => setIndexOpen(false)}>
        <QuestionIndex
          activeIndex={currentIndex}
          answers={session.answers}
          entries={visibleQuestions}
          onSelect={goToQuestion}
          reviewQuestionIds={session.reviewQuestionIds}
          reviewResults={reviewResults}
        />
      </VNextDialog>
    </div>
  )
}
