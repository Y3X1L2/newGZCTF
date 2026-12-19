import { ArrowUpRight, Check } from 'lucide-react'
import { Link } from 'react-router'
import { HairlineItem, LineStamp, StatusBadge } from '../../shared'
import type { ExerciseInfoDto } from './api/practiceApi'
import { publicTags } from './exerciseKnowledge'
import { practiceDifficultyLevels } from './usePracticeCatalog'
import styles from './PracticeEntry.module.css'

export function PracticeEntry({ exercise, grid }: { exercise: ExerciseInfoDto; grid: boolean }) {
  const index = practiceDifficultyLevels.findIndex(({ values }) => values.includes(exercise.difficulty ?? ''))
  const level = practiceDifficultyLevels[index]
  const difficulty = level?.label ?? exercise.difficulty
  const to = `/practice/challenge/${exercise.id}`
  const solvers = exercise.acceptedCount > 0 ? `${exercise.acceptedCount.toLocaleString('zh-CN')} 人解出` : '暂无人解出'
  const rate = exercise.submissionCount > 0 ? Math.round(exercise.acceptedCount / exercise.submissionCount * 100) : null
  const tags = new Set(publicTags(exercise.tags))
  if (exercise.type === 'DynamicContainer') tags.add('动态环境')

  const content = (
    <>
      <div className={styles.entryHeader}>
        <LineStamp category={exercise.category} className={styles.stamp} />
        <div className={styles.entryMeta}>
          {exercise.category && <span className={styles.subjectName}>{exercise.category}</span>}
          {difficulty && (
            <span className={styles.difficulty} data-tone={level?.tone}>
              {level && (
                <span className={styles.ticks} aria-hidden>
                  {[1, 2, 3, 4].map((step) => <i key={step} className={styles.tick} data-on={step <= index || undefined} />)}
                </span>
              )}
              {difficulty}
            </span>
          )}
        </div>
        {exercise.solved
          ? <StatusBadge className={styles.completed} tone="success" icon={<Check aria-hidden size={12} />}>已完成</StatusBadge>
          : <ArrowUpRight aria-hidden className={styles.entryArrow} size={16} />}
      </div>
      <h2 className={styles.entryTitle}>{exercise.title}</h2>
      {grid && tags.size > 0 && (
        <ul className={styles.tags} aria-label="知识点">
          {[...tags].slice(0, 3).map((tag) => <li className={styles.tag} key={tag}>{tag}</li>)}
        </ul>
      )}
      <div className={styles.colophon}>
        <span className={styles.stats}>{solvers}</span>
        {rate !== null && (
          <span className={styles.stats}>
            <progress className={styles.rate} max={100} value={rate} aria-hidden />
            通过率 {rate}%
          </span>
        )}
      </div>
    </>
  )

  if (!grid) {
    return (
      <HairlineItem className={styles.row} to={to}>
        <div className={styles.rowBody}>{content}</div>
      </HairlineItem>
    )
  }
  return (
    <li className={styles.entry}>
      <Link className={styles.entryLink} to={to}>{content}</Link>
    </li>
  )
}
