import { Bell } from 'lucide-react'
import { useState } from 'react'
import { AnswerResult, type GameNotice, NoticeType } from '@Api'
import { ActionButton, DetailDrawer, HairlineItem, HairlineList, SectionHeader, StatusPill } from '../../../shared'
import styles from '../workspace/GameWorkspaceShell.module.css'
import type { SessionSubmission } from './useFlagSubmission'

const resultLabels: Partial<Record<AnswerResult, string>> = {
  [AnswerResult.Accepted]: '正确',
  [AnswerResult.WrongAnswer]: '错误',
  [AnswerResult.FlagSubmitted]: '判题中',
  [AnswerResult.CheatDetected]: '异常',
  [AnswerResult.NotFound]: '未找到',
}

const clock = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
function formatWorkspaceNotice(notice: GameNotice) {
  const values = notice.values ?? []
  const last = values.at(-1) || '比赛状态已更新'
  if (notice.type === NoticeType.NewChallenge) return `新题目已开放：${last}`
  if (notice.type === NoticeType.NewHint) return `新提示已发布：${last}`
  if (notice.type === NoticeType.FirstBlood) return `一血产生：${values.join(' · ')}`
  if (notice.type === NoticeType.SecondBlood) return `二血产生：${values.join(' · ')}`
  if (notice.type === NoticeType.ThirdBlood) return `三血产生：${values.join(' · ')}`
  return last
}

export function ChallengeTime({ value }: { value: number }) {
  const date = new Date(value)
  return (
    <time dateTime={date.toISOString()} title={date.toLocaleString('zh-CN')}>
      {clock.format(date)}
    </time>
  )
}

export function ChallengeUpdates({
  notices,
  submissions,
}: {
  notices: GameNotice[]
  submissions: SessionSubmission[]
}) {
  const [open, setOpen] = useState(false)
  if (!notices.length && !submissions.length) return null
  return (
    <>
      <ActionButton
        className={styles.notificationButton}
        aria-haspopup="dialog"
        size="sm"
        shape="pill"
        tone="ghost"
        icon={<Bell size={15} />}
        onClick={() => setOpen(true)}
      >
        赛况通知
      </ActionButton>
      <DetailDrawer title="赛况通知" open={open} onClose={() => setOpen(false)}>
        <div className={styles.updates}>
          {notices.length > 0 && (
            <section>
              <SectionHeader title="比赛通知" />
              <HairlineList dimSiblings={false}>
                {notices.map((notice) => (
                  <HairlineItem
                    key={`${notice.id}:${notice.time}:${notice.type}`}
                    meta={<ChallengeTime value={notice.time} />}
                    summary={formatWorkspaceNotice(notice)}
                  />
                ))}
              </HairlineList>
            </section>
          )}
          {submissions.length > 0 && (
            <section>
              <SectionHeader title="本次提交" />
              <HairlineList dimSiblings={false}>
                {submissions.map((submission) => (
                  <HairlineItem
                    key={submission.key}
                    leading={
                      <StatusPill tone={submission.result === AnswerResult.Accepted ? 'success' : 'neutral'}>
                        {submission.result === 'Error' ? '失败' : (resultLabels[submission.result] ?? '失败')}
                      </StatusPill>
                    }
                    title={submission.challengeTitle}
                    summary={submission.answerPreview}
                    meta={<ChallengeTime value={submission.time} />}
                  />
                ))}
              </HairlineList>
            </section>
          )}
        </div>
      </DetailDrawer>
    </>
  )
}
