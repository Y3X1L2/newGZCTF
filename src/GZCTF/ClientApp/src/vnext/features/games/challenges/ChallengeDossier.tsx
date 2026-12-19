import type { ReactNode } from 'react'
import { VNextDialog } from '../../../shared/Interaction'
import { LineStamp } from '../../../shared/art/LineStamp'
import styles from './ChallengeDossier.module.css'
import { trackTheme, trackTone } from './challengeTracks'

export function ChallengeDossier({
  open,
  onClose,
  onAfterClose,
  title,
  category,
  points,
  children,
}: {
  open: boolean
  onClose: () => void
  onAfterClose?: () => void
  title: string
  category?: string
  points?: number
  children: ReactNode
}) {
  return (
    <VNextDialog
      className={styles.dialog}
      paperTransition
      onAfterClose={onAfterClose}
      onClose={onClose}
      open={open}
      title={
        <span className={styles.heading}>
          {category && <LineStamp category={category} />}
          <span className={styles.title}>{title}</span>
        </span>
      }
      headingAside={
        points != null && (
          <span aria-label={`分值 ${points}`} className={styles.postage} role="img">
            {points}
          </span>
        )
      }
    >
      <div className={trackTheme} data-track={trackTone(category)}>
        {children}
      </div>
    </VNextDialog>
  )
}
