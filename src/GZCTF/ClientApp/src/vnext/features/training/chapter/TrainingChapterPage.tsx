import { ArrowLeft, ArrowRight } from 'lucide-react'
import { MotionConfig } from 'motion/react'
import { memo, useEffect, useRef } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { DataState, MarkdownContent, PageShell } from '../../../shared'
import { useBookPageReady } from '../useBookPageReady'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { TrainingChapterCompletionPanel } from './TrainingChapterCompletionPanel'
import { TrainingChapterNavigation } from './TrainingChapterNavigation'
import { TrainingChapterOutline } from './TrainingChapterOutline'
import styles from './TrainingChapterPage.module.css'
import { TrainingChapterTheoryPanel } from './TrainingChapterTheoryPanel'
import { TrainingChapterVideo } from './TrainingChapterVideo'
import { TrainingChapterLabs } from './TrainingChapterLabs'
import { useChapterSections } from './useChapterSections'
import { useTrainingChapterController } from './useTrainingChapterController'

const LectureMarkdown = memo(MarkdownContent)

export function TrainingChapterPage() {
  const { courseId, chapterId } = useParams()
  return <ChapterReader courseId={Number(courseId)} chapterId={Number(chapterId)} />
}

function ChapterReader({ courseId, chapterId }: { courseId: number; chapterId: number }) {
  const { hash, state } = useLocation()
  const controller = useTrainingChapterController(courseId, chapterId)
  const { course, chapter, progress, currentIndex, outline, challenges } = controller
  const headingRef = useRef<HTMLHeadingElement>(null)
  const lecture = useRef<HTMLDivElement>(null)
  useVNextPageTitle(chapter?.title || '课程章节')
  const ready = Boolean(chapter && course && progress)
  useBookPageReady(ready)
  const active = useChapterSections(lecture, outline, chapterId, ready)
  useEffect(() => {
    if (ready && !hash && state?.focusChapterHeading) headingRef.current?.focus({ preventScroll: true })
  }, [ready, chapterId, hash, state])

  const unavailable = !controller.validIds ? (
    <DataState description="课程或章节编号不是有效数字。" title="章节参数错误" />
  ) : controller.loading ? (
    <div className={styles.awaiting}>
      <DataState loading title="章节加载中" />
    </div>
  ) : (
    <DataState description="章节不存在，或当前账户尚未获得课程学习权限。" title="无法打开章节" />
  )
  if (!course || !controller.validIds) return <PageShell>{unavailable}</PageShell>

  const coursePath = `/training/courses/${courseId}`
  return (
    <PageShell>
      <MotionConfig reducedMotion="user">
        <div className={styles.workspace}>
          <aside className={styles.chapters}>
            <TrainingChapterNavigation
              courseId={courseId}
              currentChapterId={chapterId}
              chapters={controller.orderedChapters}
              drawerOutline={(onSelect) => (
                <TrainingChapterOutline sections={outline} active={active} onSelect={onSelect} />
              )}
            />
          </aside>
          {chapter && progress ? (
            <div
              className={styles.lecture}
              data-sheet={chapterId}
              data-index={currentIndex}
              ref={lecture}
              key={chapterId}
            >
              <span className={styles.fold} aria-hidden data-book-fold="" />
              <header className={styles.heading}>
                <nav aria-label="课程位置" className={styles.byline}>
                  <Link className={styles.courseLink} to={coursePath}>
                    返回《{course.title || '课程'}》
                  </Link>
                  {currentIndex >= 0 && (
                    <>
                      <span aria-hidden>·</span>
                      <span>第 {currentIndex + 1} 章</span>
                    </>
                  )}
                </nav>
                <h1 className={styles.title} ref={headingRef} tabIndex={-1}>
                  {chapter.title || `章节 ${chapterId}`}
                </h1>
              </header>
              <TrainingChapterVideo chapter={chapter} />
              {chapter.content && (
                <article aria-label="章节正文" id="chapter-content" className={styles.article}>
                  <LectureMarkdown source={chapter.content} />
                </article>
              )}
              {challenges.length > 0 && (
                <TrainingChapterLabs
                  challenges={challenges}
                  chapterId={chapterId}
                  courseId={courseId}
                  refreshProgress={controller.refreshProgress}
                />
              )}
              <TrainingChapterTheoryPanel
                chapter={chapter}
                chapterId={chapterId}
                courseId={courseId}
                progress={progress}
              />
              <TrainingChapterCompletionPanel
                courseId={courseId}
                chapterId={chapterId}
                refreshProgress={controller.refreshProgress}
                progress={progress}
              />
              <nav aria-label="前后章节" className={styles.pagination}>
                {controller.previousChapter?.id && (
                  <Link
                    className={styles.previous}
                    state={{ focusChapterHeading: true }}
                    to={`${coursePath}/chapters/${controller.previousChapter.id}`}
                  >
                    <ArrowLeft aria-hidden size={16} /> 上一章 · {controller.previousChapter.title}
                  </Link>
                )}
                {controller.nextChapter?.id ? (
                  <Link
                    className={styles.next}
                    state={{ focusChapterHeading: true }}
                    to={`${coursePath}/chapters/${controller.nextChapter.id}`}
                  >
                    下一章 · {controller.nextChapter.title}
                    <ArrowRight aria-hidden size={16} />
                  </Link>
                ) : (
                  <Link className={styles.next} to={coursePath}>
                    返回课程大纲
                    <ArrowRight aria-hidden size={16} />
                  </Link>
                )}
              </nav>
            </div>
          ) : (
            unavailable
          )}
          <aside className={styles.sections} data-book-sections="" aria-hidden={outline.length === 0 || undefined}>
            <TrainingChapterOutline sections={outline} active={active} />
          </aside>
        </div>
      </MotionConfig>
    </PageShell>
  )
}
