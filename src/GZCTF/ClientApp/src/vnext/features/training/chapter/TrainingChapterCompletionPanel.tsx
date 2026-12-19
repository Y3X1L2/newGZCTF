import { Check } from 'lucide-react'
import { useState } from 'react'
import { ActionButton, InlineFeedback } from '../../../shared/Interaction'
import { errorMessage } from '../../../shared/errors'
import styles from './ChapterTasks.module.css'
import { trainingChapterApi } from './trainingChapterApi'
import type { trainingChapterProgress } from './trainingChapterDomain'

interface TrainingChapterCompletionPanelProps {
  progress: ReturnType<typeof trainingChapterProgress>
  courseId: number
  chapterId: number
  refreshProgress: () => Promise<void>
}

export function TrainingChapterCompletionPanel({
  progress,
  courseId,
  chapterId,
  refreshProgress,
}: TrainingChapterCompletionPanelProps) {
  const [completing, setCompleting] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const onComplete = async () => {
    if (progress.completed || completing || !progress.blockingConditions) return
    setCompleting(true)
    setFeedback(null)
    try {
      await trainingChapterApi.complete(courseId, chapterId)
      await refreshProgress()
      setFeedback({ tone: 'success', message: '章节已经完成，课程进度已刷新。' })
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '章节完成条件尚未满足。') })
      await refreshProgress()
    } finally {
      setCompleting(false)
    }
  }

  return (
    <section aria-label="章节完成" className={styles.task} id="chapter-completion">
      {progress.completed ? (
        <p className={styles.finished}>
          <Check size={17} aria-hidden /> 已完成本章
        </p>
      ) : (
        <div className={styles.actions}>
          {!progress.blockingConditions && (
            <p className={styles.detail} id="chapter-prerequisites">
              还需
              {!progress.challengesSatisfied && (
                <a className={styles.taskLink} href="#chapter-labs">
                  完成 {progress.requiredChallengeCount - progress.solvedChallengeCount} 项实验
                </a>
              )}
              {!progress.challengesSatisfied && !progress.theorySatisfied && '、'}
              {!progress.theorySatisfied && (
                <a className={styles.taskLink} href="#chapter-theory">
                  提交测验{progress.theoryRate > 0 && `并达到 ${progress.theoryRate}%`}
                </a>
              )}
            </p>
          )}
          <ActionButton
            className={styles.complete}
            shape="pill"
            tone="primary"
            disabled={!progress.blockingConditions}
            aria-describedby={!progress.blockingConditions ? 'chapter-prerequisites' : undefined}
            loading={completing}
            loadingLabel="正在确认"
            onClick={onComplete}
          >
            {progress.contentSatisfied ? '完成本章' : '确认阅读并完成本章'}
          </ActionButton>
        </div>
      )}
      {feedback && <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback>}
    </section>
  )
}
