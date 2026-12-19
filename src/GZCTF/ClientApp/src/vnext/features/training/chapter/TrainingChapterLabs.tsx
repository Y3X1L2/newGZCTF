import { useLayoutEffect, useState } from 'react'
import { useLocation } from 'react-router'
import type { TrainingCourseChallengeModel } from '@Api'
import { SectionHeader } from '../../../shared'
import { TrainingLabCard } from './TrainingLabCard'
import styles from './TrainingLabCard.module.css'
import { labAnchor, nextLab } from './trainingChapterDomain'

interface ChapterLabsProps {
  courseId: number
  chapterId: number
  challenges: TrainingCourseChallengeModel[]
  refreshProgress: () => Promise<void>
}

export function TrainingChapterLabs({ courseId, chapterId, challenges, refreshProgress }: ChapterLabsProps) {
  const { hash, key } = useLocation()
  const multiple = challenges.length > 1
  const anchor = challenges.find((lab) => '#' + labAnchor(lab) === hash)
  const [opened, setOpened] = useState(() => (anchor ?? nextLab(challenges))?.exerciseChallengeId)
  const completed = challenges.filter((item) => item.solved).length
  // 仅在导航时定位，刷新进度时保留刚刚解出的实验和手动折叠状态。
  const anchorId = anchor?.exerciseChallengeId
  useLayoutEffect(() => {
    if (anchorId) setOpened(anchorId)
  }, [key, anchorId])

  return (
    <section id="chapter-labs" aria-label="章节实验" className={styles.labs}>
      <SectionHeader
        title="章节实验"
        actions={
          <span className={styles.progress} aria-live="polite">
            已完成{' '}
            <span className={styles.count}>
              {completed} / {challenges.length}
            </span>
          </span>
        }
      />
      <div className={styles.sheets}>
        {challenges.map((challenge, index) => {
          const id = challenge.exerciseChallengeId
          const expanded = !multiple || opened === id
          const next =
            expanded && multiple ? nextLab([...challenges.slice(index + 1), ...challenges.slice(0, index)]) : undefined
          return (
            <TrainingLabCard
              key={id}
              courseId={courseId}
              chapterId={chapterId}
              challenge={challenge}
              refreshProgress={refreshProgress}
              index={index}
              expanded={expanded}
              onToggle={multiple ? () => setOpened(expanded ? undefined : id) : undefined}
              next={next}
            />
          )
        })}
      </div>
    </section>
  )
}
