import { ArrowRight } from 'lucide-react'
import type { TrainingCourseChapterModel } from '@Api'
import { ActionLink, SectionHeader } from '../../../shared'
import styles from './ChapterTasks.module.css'
import type { trainingChapterProgress } from './trainingChapterDomain'

interface TrainingChapterTheoryPanelProps {
  courseId: number
  chapterId: number
  chapter: TrainingCourseChapterModel
  progress: ReturnType<typeof trainingChapterProgress>
}

export function TrainingChapterTheoryPanel({
  courseId,
  chapterId,
  chapter,
  progress,
}: TrainingChapterTheoryPanelProps) {
  const paper = chapter.theoryPaper
  if (!paper?.isPublished) return null
  const facts = [
    paper.questionCount != null && `${paper.questionCount} 题`,
    paper.totalScore != null && `满分 ${paper.totalScore} 分`,
    progress.theoryRate > 0 && `达标线 ${progress.theoryRate}%`,
    progress.theorySubmitted && `本次得分 ${progress.theoryScore}`,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <section className={styles.task} id="chapter-theory" aria-label="课后测验">
      <SectionHeader
        title={paper.title || '课后测验'}
        description={facts}
        actions={
          <ActionLink shape="pill" to={`/training/courses/${courseId}/chapters/${chapterId}/theory`}>
            {progress.theorySubmitted ? '查看答卷' : '开始测验'} <ArrowRight size={16} aria-hidden />
          </ActionLink>
        }
      />
    </section>
  )
}
