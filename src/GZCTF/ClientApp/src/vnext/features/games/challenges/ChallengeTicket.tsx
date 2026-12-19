import { Paperclip, TerminalSquare } from 'lucide-react'
import { useId } from 'react'
import type { ChallengeInfo } from '@Api'
import { FieldMark } from '../../../shared/art/FieldMarks'
import { LineStamp } from '../../../shared/art/LineStamp'
import styles from './ChallengeTicket.module.css'
import { categoryLabel } from './challengeCategories'
import { trackTheme, trackTone } from './challengeTracks'

export function ChallengeTicket({
  item,
  category,
  solved,
  features,
  onSelect,
}: {
  item: ChallengeInfo
  category: string
  solved: boolean
  features?: readonly string[]
  onSelect: (challenge: ChallengeInfo, button: HTMLButtonElement) => void
}) {
  const titleId = useId()
  const firstTeam = item.bloods?.[0]?.name
  const label = categoryLabel(category)
  const attachment = features?.includes('题目附件')
  const runtime = features?.includes('动态环境')
  const details = [
    label,
    `${item.score} 分`,
    solved && '本队已破译',
    firstTeam && `首解 ${firstTeam}`,
    `${item.solved} 队破译`,
    attachment && '题目附件',
    runtime && '动态环境',
  ]
    .filter(Boolean)
    .join('，')

  return (
    <button
      aria-description={details}
      aria-haspopup="dialog"
      aria-labelledby={titleId}
      className={`${trackTheme} ${styles.ticket}`}
      data-challenge-id={item.id}
      data-solved={solved || undefined}
      data-track={trackTone(category)}
      onClick={(event) => onSelect(item, event.currentTarget)}
      type="button"
    >
      <span className={styles.mast}>
        <LineStamp category={category} />
        <span className={styles.subject}>{label}</span>
        <span className={styles.score}>{item.score}</span>
      </span>
      <span className={styles.identity}>
        <span className={styles.title} id={titleId}>
          {item.title}
        </span>
        {attachment && (
          <span className={styles.feature} title="题目附件">
            <Paperclip size={15} aria-hidden />
          </span>
        )}
        {runtime && (
          <span className={styles.feature} title="动态环境">
            <TerminalSquare size={15} aria-hidden />
          </span>
        )}
      </span>
      <span className={styles.footer}>
        {firstTeam ? (
          <span className={styles.first} title={`首解 · ${firstTeam}`}>
            <FieldMark kind="first" size={14} />
            {firstTeam}
          </span>
        ) : (
          item.solved === 0 && (
            <span className={styles.first}>
              <FieldMark kind="sealed" size={14} />
              待破译
            </span>
          )
        )}
        <span className={styles.solves} title={`${item.solved} 队破译`}>
          <FieldMark kind="flag" size={16} />
          {item.solved}
        </span>
      </span>
      {solved && <FieldMark kind="decoded" className={styles.impression} />}
    </button>
  )
}
