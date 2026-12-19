import { Check, ChevronRight, Download, ExternalLink } from 'lucide-react'
import {
  TrainingCourseProgressStatus,
  TrainingCourseResourceType,
  type TrainingCourseModel,
  type TrainingCourseResourceModel,
} from '@Api'
import { HairlineItem, HairlineList } from '../../../shared/DataView'
import { MarkdownContent } from '../../../shared/MarkdownContent'
import { DataState, SectionHeader } from '../../../shared/Primitives'
import { safeResourceHref } from '../../../shared/urls'
import { chapterLearningStatus, type ChapterReadingChoice } from '../training'
import ribbon from '../ReadingRibbon.module.css'
import styles from './CourseSyllabus.module.css'

interface SyllabusProps {
  course: TrainingCourseModel
  canRead: boolean
  reading: ChapterReadingChoice
}

function ChapterMark({
  index,
  status,
  bookmarked,
}: {
  index: number
  status: TrainingCourseProgressStatus
  bookmarked: boolean
}) {
  if (status === TrainingCourseProgressStatus.Completed) {
    return (
      <span role="img" aria-label="已完成" className={styles.check}>
        <Check size={13} strokeWidth={3} aria-hidden />
      </span>
    )
  }
  return (
    <span className={styles.number}>
      {bookmarked && (
        <span
          role="img"
          aria-label={status === TrainingCourseProgressStatus.Learning ? '当前章节' : '阅读位置'}
          className={ribbon.bookmark} data-reading-ribbon=""
        />
      )}
      {String(index + 1).padStart(2, '0')}
    </span>
  )
}

function ChapterOutline({ course, canRead, reading }: SyllabusProps) {
  const { chapters, next } = reading
  return (
    <section id="course-syllabus" className={styles.outline} data-book-index="" aria-label="章节大纲">
      <SectionHeader title="章节大纲" />
      {!canRead ? (
        <p className={styles.note}>报名通过后可进入章节并使用配套资料。</p>
      ) : chapters.length ? (
        <HairlineList aria-label="课程章节" dimSiblings={false} className={styles.chapters}>
          {chapters.map((chapter, index) => {
            const bookmarked = chapter === next
            const labs = chapter.challenges?.length ?? 0
            const summary = [
              chapter.summary?.trim(),
              labs ? `含 ${labs} 项实操实验` : '',
              chapter.theoryPaper?.isPublished ? '课后测验' : '',
            ]
              .filter(Boolean)
              .join(' · ')
            return (
              <HairlineItem key={chapter.id} to={`/training/courses/${course.id}/chapters/${chapter.id}`}>
                <span className={styles.chapter} data-chapter-mark={chapter.id} data-bookmarked={bookmarked || undefined}>
                  <ChapterMark index={index} status={chapterLearningStatus(chapter)} bookmarked={bookmarked} />
                  <span className={styles.copy}>
                    <span className={styles.chapterTitle}>{chapter.title || `第 ${index + 1} 章`}</span>
                    {summary && <span className={styles.summary}>{summary}</span>}
                  </span>
                  <ChevronRight className={styles.arrow} size={18} aria-hidden />
                </span>
              </HairlineItem>
            )
          })}
        </HairlineList>
      ) : (
        <DataState title="暂无课程章节" description="章节发布后会显示在这里。" />
      )}
    </section>
  )
}

function CourseResources({ resources, canRead }: { resources: TrainingCourseResourceModel[]; canRead: boolean }) {
  return (
    <section id="course-resources" className={styles.section} aria-label="配套资料">
      <SectionHeader title="配套资料" />
      <ul className={styles.attachments}>
        {resources.map((resource, index) => {
          const href = canRead ? safeResourceHref(resource.downloadUrl || resource.externalUrl) : null
          const title = resource.title || resource.fileName || '课程资料'
          const isFile = resource.type === TrainingCourseResourceType.File
          return (
            <li key={resource.id ?? index} className={styles.attachment}>
              {href ? (
                <a
                  href={href}
                  className={styles.attachmentLink}
                  target={isFile ? undefined : '_blank'}
                  rel={isFile ? undefined : 'noopener noreferrer'}
                  aria-label={`${isFile ? '下载' : '打开'}${title}`}
                >
                  {title}
                  {isFile ? <Download size={16} aria-hidden /> : <ExternalLink size={15} aria-hidden />}
                </a>
              ) : (
                <span>{title}</span>
              )}
              {resource.description && <p className={styles.note}>{resource.description}</p>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function CourseGuide({ guide }: { guide: string }) {
  return (
    <section id="course-guide" className={styles.guide} aria-label="课程导读">
      <SectionHeader title="课程导读" />
      <MarkdownContent source={guide} />
    </section>
  )
}

export function CourseSyllabus({ course, canRead, reading }: SyllabusProps) {
  const resources = (course.resources ?? [])
    .filter((r) => r.isVisible !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const guide = course.description?.trim() || ''
  const hasGuide = Boolean(guide && guide.replace(/\s+/g, ' ') !== course.summary?.trim().replace(/\s+/g, ' '))
  const longGuide = hasGuide && (guide.length > 480 || guide.split('\n').length > 12)
  const side = resources.length > 0 || (hasGuide && !longGuide)
  return (
    <div className={styles.body} data-split={side || undefined}>
      <div className={styles.main}>
        <ChapterOutline course={course} canRead={canRead} reading={reading} />
        {longGuide && <CourseGuide guide={guide} />}
      </div>
      {side && (
        <aside className={styles.margin} data-book-guide="">
          {hasGuide && !longGuide && <CourseGuide guide={guide} />}
          {resources.length > 0 && <CourseResources resources={resources} canRead={canRead} />}
        </aside>
      )}
    </div>
  )
}
