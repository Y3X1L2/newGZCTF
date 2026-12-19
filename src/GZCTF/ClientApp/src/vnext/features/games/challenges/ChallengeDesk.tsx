import { Download } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ChallengeDetailModel, ChallengeInfo } from '@Api'
import { MarkdownContent } from '../../../shared'
import { FieldMark, PwnedStamp } from '../../../shared/art/FieldMarks'
import { safeResourceHref } from '../../../shared/urls'
import styles from './ChallengeDesk.module.css'

const places = ['一血', '二血', '三血']
const medals = ['first', 'second', 'third'] as const

function FirstSolvers({ summary }: { summary: ChallengeInfo }) {
  const teams = summary.bloods?.slice(0, places.length) ?? []
  if (!teams.length) return null
  return (
    <ol aria-label="率先解题的队伍" className={styles.solveList}>
      {teams.map((team, index) => {
        const time = team.submitTimeUtc != null ? new Date(team.submitTimeUtc).toLocaleString('zh-CN') : ''
        const description = [places[index], team.name, time].filter(Boolean).join(' · ')
        return (
          <li key={team.id} aria-label={description} title={description} className={styles.solve}>
            <FieldMark kind={medals[index]} size={19} />
            <span>{team.name}</span>
          </li>
        )
      })}
    </ol>
  )
}

function attachmentName(url: string) {
  try {
    return decodeURIComponent(
      new URL(url, window.location.origin).pathname.split('/').filter(Boolean).at(-1) || '题目附件'
    )
  } catch {
    return '题目附件'
  }
}

function fileSize(bytes: number) {
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value.toLocaleString('zh-CN', { maximumFractionDigits: 1 })} ${units[unit]}`
}

export function ChallengeReceipt({ points, message, partial = false }: {
  points?: number
  message?: string
  partial?: boolean
}) {
  return (
    <p className={styles.completed} data-partial={partial || undefined} role="status">
      {partial ? (
        <FieldMark kind="solved" size={24} />
      ) : (
        <PwnedStamp />
      )}
      {message ?? '本队已攻克此题'}
      {points != null && ` · ${points >= 0 ? '+' : ''}${points} 分已计入总分`}
    </p>
  )
}

export function ChallengeDesk({
  challenge,
  summary,
  instance,
  children,
}: {
  challenge: ChallengeDetailModel
  summary?: ChallengeInfo
  instance: ReactNode
  children: ReactNode
}) {
  const attachment = challenge.context
  const downloadUrl = safeResourceHref(attachment?.url)
  return (
    <article className={styles.desk}>
      {summary && <FirstSolvers summary={summary} />}
      <div className={styles.reading}>
        <MarkdownContent compactHeadings className={styles.prose} source={challenge.content || '暂无题目说明。'} />
        {summary?.disableBloodBonus && <small className={styles.note}>本题不计一血加分。</small>}
        {downloadUrl && (
          <a className={styles.attachment} href={downloadUrl} download rel="noreferrer noopener" target="_blank">
            <Download aria-hidden size={16} />
            <span>
              下载附件 · {attachmentName(downloadUrl)}
              {attachment?.fileSize != null && ` (${fileSize(attachment.fileSize)})`}
            </span>
          </a>
        )}
        {instance}
        {challenge.hints?.map((hint, i) => (
          <section key={`${i}:${hint}`} className={styles.hint}>
            <h3 className={styles.hintTitle}>提示 {i + 1}</h3>
            <MarkdownContent compactHeadings className={styles.prose} source={hint} />
          </section>
        ))}
      </div>
      <footer className={styles.answer}>{children}</footer>
    </article>
  )
}
