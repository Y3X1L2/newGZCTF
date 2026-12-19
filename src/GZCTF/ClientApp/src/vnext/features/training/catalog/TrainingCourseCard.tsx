import { Check } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router'
import { TrainingCourseEnrollmentStatus, type TrainingCourseModel } from '@Api'
import { PosterImage } from '../../../shared'
import { courseProgress, courseTeacherNames } from '../training'
import styles from './TrainingCourseCard.module.css'

export function TrainingCourseCard({ course }: { course: TrainingCourseModel }) {
  const titleId = useId()
  const footerId = useId()
  const { total, completed, percent } = courseProgress(course)
  const teacher = courseTeacherNames(course)
  const enrolled = course.enrollmentStatus === TrainingCourseEnrollmentStatus.Approved || course.canLearn
  const tags = [...new Set(course.tags?.map((tag) => tag?.trim().replace(/^#+\s*/, '')).filter(Boolean))].slice(0, 2)
  return (
    <Link aria-labelledby={titleId} aria-describedby={footerId} className={styles.card} to={`/training/courses/${course.id}`}>
      <div className={styles.cover} data-course-cover={course.id}>
        <PosterImage alt="" seed={course.id} src={course.coverUrl} tags={course.tags} title={course.title} />
      </div>
      <div className={styles.copy}>
        {tags.length > 0 && (
          <div className={styles.tags}>
            {tags.map((tag) => <span className={styles.tag} key={tag}>{tag}</span>)}
          </div>
        )}
        <h2 className={styles.title} id={titleId}>{course.title || `课程 ${course.id}`}</h2>
        {course.summary && <p className={styles.summary}>{course.summary}</p>}
        <div className={styles.footer} id={footerId}>
          <span>{[teacher, `${total} 章`].filter(Boolean).join(' · ')}</span>
          {enrolled && total > 0 && (
            completed === total ? (
              <span className={styles.complete}><Check size={15} aria-hidden /> 已完成</span>
            ) : (
              <span className={styles.progress}>
                <progress className={styles.meter} aria-label="课程进度" max={total} value={completed} />
                <span>{percent}%</span>
              </span>
            )
          )}
        </div>
      </div>
    </Link>
  )
}
