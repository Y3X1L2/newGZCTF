import { useEffect, useMemo } from 'react'
import { markdownOutline } from '../../../shared/MarkdownContent'
import { useCurrentAccount } from '../../account/useCurrentAccount'
import { rememberPosition } from '../readingPosition'
import { orderedCourseChapters } from '../training'
import { useRefreshTrainingProgress, useTrainingChapter, useTrainingCourse } from './trainingChapterApi'
import { labAnchor, labTitle, trainingChapterProgress } from './trainingChapterDomain'

export function useTrainingChapterController(courseId: number, chapterId: number) {
  const validIds = Number.isInteger(courseId) && courseId > 0 && Number.isInteger(chapterId) && chapterId > 0
  const courseRequest = useTrainingCourse(courseId, validIds)
  const chapterRequest = useTrainingChapter(courseId, chapterId, validIds)
  const refreshProgress = useRefreshTrainingProgress(courseId, chapterId)
  const { user } = useCurrentAccount()
  const course = courseRequest.data
  const chapter = chapterRequest.data
  const orderedChapters = useMemo(() => (course ? orderedCourseChapters(course) : []), [course])
  const currentIndex = orderedChapters.findIndex((item) => item.id === chapterId)
  const previousChapter = currentIndex > 0 ? orderedChapters[currentIndex - 1] : null
  const nextChapter = currentIndex >= 0 ? orderedChapters[currentIndex + 1] : null
  const progress = chapter ? trainingChapterProgress(chapter) : null
  const canRemember =
    validIds &&
    course?.id === courseId &&
    course.canLearn === true &&
    chapter?.id === chapterId &&
    chapter.isPublished === true &&
    !progress?.completed &&
    !chapterRequest.error &&
    !courseRequest.error &&
    currentIndex >= 0
  useEffect(() => {
    if (canRemember && user?.userId) rememberPosition(user.userId, courseId, chapterId)
  }, [canRemember, user?.userId, courseId, chapterId])

  const challenges = useMemo(
    () => [...(chapter?.challenges ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [chapter?.challenges]
  )
  const outline = useMemo(() => {
    const items = markdownOutline(chapter?.content ?? '')
    if (challenges.length) items.push({ id: 'chapter-labs', level: 2, label: '章节实验' })
    if (challenges.length > 1) {
      for (const lab of challenges) items.push({ id: labAnchor(lab), level: 3, label: labTitle(lab) })
    }
    if (chapter?.theoryPaper?.isPublished) items.push({ id: 'chapter-theory', level: 2, label: '课后测验' })
    return items
  }, [chapter?.content, chapter?.theoryPaper?.isPublished, challenges])

  return {
    validIds,
    course,
    chapter,
    progress,
    outline,
    challenges,
    orderedChapters,
    currentIndex,
    previousChapter,
    nextChapter,
    refreshProgress,
    loading: (!course || !chapter) && !courseRequest.error && !chapterRequest.error,
  }
}
