import {
  TrainingCourseEnrollmentStatus,
  type TrainingCourseChapterModel,
  type TrainingCourseModel,
  TrainingCourseProgressStatus,
  TrainingCourseStatus,
} from '@Api'

export type TrainingScope = 'all' | 'learning' | 'teaching' | 'available'

export const trainingScopes: Array<{ id: TrainingScope; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'learning', label: '学习中' },
  { id: 'teaching', label: '我讲授的' },
  { id: 'available', label: '可报名' },
]

/** Ordered, accessible chapter links for the catalog, syllabus and chapter reader. */
export function orderedCourseChapters(course: TrainingCourseModel) {
  return (course.chapters ?? [])
    .filter(
      (chapter): chapter is TrainingCourseChapterModel & { id: number } =>
        chapter.id !== undefined && chapter.id > 0 && (course.canEdit === true || chapter.isPublished === true)
    )
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id - b.id)
}

export function chapterLearningStatus(chapter: TrainingCourseChapterModel) {
  if (chapter.completedAt || chapter.progressStatus === TrainingCourseProgressStatus.Completed)
    return TrainingCourseProgressStatus.Completed
  if ((chapter.readPercent ?? 0) > 0 || chapter.progressStatus === TrainingCourseProgressStatus.Learning)
    return TrainingCourseProgressStatus.Learning
  return TrainingCourseProgressStatus.NotStarted
}

export function chapterReadingChoice(course: TrainingCourseModel, lastChapterId?: number) {
  const chapters = orderedCourseChapters(course)
  const remembered =
    course.canLearn && course.progressStatus !== TrainingCourseProgressStatus.Completed
      ? chapters.find(
          (item) =>
            item.id === lastChapterId &&
            item.isPublished &&
            chapterLearningStatus(item) !== TrainingCourseProgressStatus.Completed
        )
      : undefined
  const next =
    remembered ??
    chapters.find((item) => chapterLearningStatus(item) === TrainingCourseProgressStatus.Learning) ??
    chapters.find((item) => chapterLearningStatus(item) !== TrainingCourseProgressStatus.Completed)
  const knowsChapterHistory =
    Boolean(remembered) ||
    chapters.some((item) => chapterLearningStatus(item) !== TrainingCourseProgressStatus.NotStarted)
  return { chapters, next, knowsChapterHistory }
}

export type ChapterReadingChoice = ReturnType<typeof chapterReadingChoice>

export function courseProgress(course: TrainingCourseModel) {
  const total = course.totalChapterCount ?? course.chapterCount ?? 0
  const completed = Math.min(course.completedChapterCount ?? 0, total)
  return {
    completed,
    total,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
  }
}

export function courseTeacherNames(course: TrainingCourseModel) {
  const names = (course.teachers ?? [])
    .map((teacher) => teacher.realName?.trim() || teacher.userName?.trim())
    .filter((name): name is string => Boolean(name))
  return names.join('、')
}

export function courseStatusLabel(course: TrainingCourseModel) {
  if (course.canEdit) {
    if (course.status === TrainingCourseStatus.Draft) return '草稿课程'
    if (course.status === TrainingCourseStatus.Archived) return '已归档'
    return '授课管理'
  }
  if (course.enrollmentStatus === TrainingCourseEnrollmentStatus.Pending) return '等待审核'
  if (course.enrollmentStatus === TrainingCourseEnrollmentStatus.Rejected) return '报名未通过'
  if (course.enrollmentStatus === TrainingCourseEnrollmentStatus.Approved) {
    if (course.progressStatus === TrainingCourseProgressStatus.Completed) return '已完成'
    if (course.progressStatus === TrainingCourseProgressStatus.NotStarted) return '待开始'
    return '正在学习'
  }
  if (course.canLearn) return '可以学习'
  return '可以报名'
}

export function courseStatusTone(course: TrainingCourseModel): 'success' | 'info' | 'warning' | 'neutral' {
  if (course.status === TrainingCourseStatus.Archived) return 'neutral'
  if (
    course.status === TrainingCourseStatus.Draft ||
    course.enrollmentStatus === TrainingCourseEnrollmentStatus.Pending
  )
    return 'warning'
  if (course.progressStatus === TrainingCourseProgressStatus.Completed) return 'success'
  return 'neutral'
}

export function matchesScope(course: TrainingCourseModel, scope: TrainingScope) {
  if (scope === 'learning') {
    return Boolean(
      course.canLearn &&
      course.progressStatus !== TrainingCourseProgressStatus.Completed &&
      (course.progressStatus === TrainingCourseProgressStatus.Learning ||
        (course.completedChapterCount ?? 0) > 0 ||
        (course.progressStatus == null && course.lastStudiedAt))
    )
  }
  if (scope === 'teaching') return Boolean(course.canEdit)
  if (scope === 'available') {
    return Boolean(
      !course.canEdit &&
      !course.canLearn &&
      course.status === TrainingCourseStatus.Published &&
      course.enrollmentStatus !== TrainingCourseEnrollmentStatus.Pending
    )
  }
  return true
}

const trainingDateFormatter = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function formatTrainingDate(value?: number | null) {
  if (!value) return '暂无记录'
  return trainingDateFormatter.format(value)
}

export function formatFileSize(value?: number | null) {
  if (!value || value <= 0) return '外部资源'
  const units = ['B', 'KB', 'MB', 'GB']
  let size = value
  let index = 0
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024
    index += 1
  }
  return `${size >= 10 || index === 0 ? size.toFixed(0) : size.toFixed(1)} ${units[index]}`
}

// 同级按课程顺序排列。旧数据缺父节点或成环时也保证每章显示一次。
export function chapterOutline(course: TrainingCourseModel) {
  const chapters = orderedCourseChapters(course)
  const ids = new Set(chapters.map((ch) => ch.id))
  const children = new Map<number, typeof chapters>()
  for (const ch of chapters) {
    const parent = ch.parentId && ids.has(ch.parentId) ? ch.parentId : 0
    if (!children.has(parent)) children.set(parent, [])
    children.get(parent)!.push(ch)
  }
  const rows: ((typeof chapters)[number] & { number: string })[] = []
  const seen = new Set<number>()
  function visit(ch: (typeof chapters)[number], number: string) {
    if (seen.has(ch.id)) return
    seen.add(ch.id)
    rows.push({ ...ch, number })
    children.get(ch.id)?.forEach((child, i) => visit(child, number + '.' + (i + 1)))
  }
  let root = 0
  for (const ch of [...(children.get(0) ?? []), ...chapters]) {
    if (!seen.has(ch.id)) visit(ch, String(++root))
  }
  return rows
}

export function courseLabs(course: TrainingCourseModel) {
  return course.challenges ?? course.chapters?.flatMap((ch) => ch.challenges ?? []) ?? []
}
