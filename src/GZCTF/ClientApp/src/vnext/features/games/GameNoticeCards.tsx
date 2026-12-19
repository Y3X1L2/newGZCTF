import { AnimatePresence, LayoutGroup, motion, MotionConfig } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { GameNotice, NoticeType } from '@Api'
import { acquireBodyScrollLock } from '../../shared/Interaction'
import { LineSpotName, SpotPalette, LineSpotTile } from '../../shared/art/spot'
import styles from './GameNoticeCards.module.css'
import { GameNoticePoster } from './GameNoticePoster'
import posterStyles from './GameNoticePoster.module.css'

/**
 * 公告分三级，各有一枚手绘图标与一种色调：通知（信件）、赛题更新（火漆信封）、战况（奖杯）。
 * 后端只有公告类型，没有等级字段，所以按类型归级：管理员发布的普通公告为「通知」，
 * 新题目与新提示为「赛题更新」，一二三血为「战况」。
 */
const NOTICE_LEVELS = {
  notice: { label: '通知', icon: 'quiet-inbox', palette: 'sky' },
  update: { label: '赛题更新', icon: 'sealed-envelope', palette: 'peach' },
  result: { label: '战况', icon: 'trophy', palette: 'sage' },
} satisfies Record<string, { label: string; icon: LineSpotName; palette: SpotPalette }>

function noticeLevel(type: NoticeType) {
  if (type === NoticeType.NewChallenge || type === NoticeType.NewHint) return NOTICE_LEVELS.update
  if (type === NoticeType.FirstBlood || type === NoticeType.SecondBlood || type === NoticeType.ThirdBlood)
    return NOTICE_LEVELS.result
  return NOTICE_LEVELS.notice
}

export function noticeText(type: NoticeType, values: string[]) {
  const last = values.at(-1) || '比赛状态已更新'
  if (type === NoticeType.NewChallenge) return `新题目已开放：${last}`
  if (type === NoticeType.NewHint) return `新提示已发布：${last}`
  if (type === NoticeType.FirstBlood) return `一血产生：${values.join(' · ')}`
  if (type === NoticeType.SecondBlood) return `二血产生：${values.join(' · ')}`
  if (type === NoticeType.ThirdBlood) return `三血产生：${values.join(' · ')}`
  return last
}

function noticeTime(value: number, withYear = false) {
  return new Intl.DateTimeFormat('zh-CN', {
    year: withYear ? 'numeric' : undefined,
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(value)
}

function noticeKey(notice: GameNotice) {
  return `${notice.id}:${notice.time}`
}

export function GameNoticeCards({ notices }: { notices: GameNotice[] }) {
  const groupId = useId()
  const [openKey, setOpenKey] = useState<string | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const cards = useRef(new Map<string, HTMLButtonElement>())
  const returnKey = useRef<string | null>(null)
  const unlockScroll = useRef<(() => void) | null>(null)
  const activeIndex = notices.findIndex((notice) => noticeKey(notice) === openKey)
  const active = notices[activeIndex]

  useEffect(() => () => unlockScroll.current?.(), [])

  function openCard(key: string) {
    if (!dialog.current || dialog.current.open) return
    returnKey.current = key
    dialog.current.showModal()
    unlockScroll.current = acquireBodyScrollLock()
    setOpenKey(key)
  }

  function finishClose() {
    setOpenKey(null)
    dialog.current?.close()
    unlockScroll.current?.()
    unlockScroll.current = null
    const trigger = cards.current.get(returnKey.current ?? '') ?? list.current
    trigger?.focus({ preventScroll: true })
    returnKey.current = null
  }

  return (
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 420, damping: 38 }}>
      <LayoutGroup id={groupId}>
        <ul aria-label="比赛公告" className={styles.cards} ref={list} tabIndex={-1}>
          {notices.map((notice) => {
            const key = noticeKey(notice)
            const kind = noticeLevel(notice.type)
            return (
              <li key={key}>
                {openKey === key ? (
                  <div aria-hidden="true" className={styles.placeholder} />
                ) : (
                  <motion.button
                    aria-haspopup="dialog"
                    className={styles.card}
                    layoutId={key}
                    onClick={() => openCard(key)}
                    ref={(node) => {
                      if (node) cards.current.set(key, node)
                      else cards.current.delete(key)
                    }}
                    type="button"
                  >
                    <motion.span aria-hidden="true" className={styles.tile} layoutId={`${key}-tile`}>
                      <LineSpotTile icon={kind.icon} palette={kind.palette} />
                    </motion.span>
                    <span className={styles.copy}>
                      <span className={styles.title}>{noticeText(notice.type, notice.values)}</span>
                      <span className={styles.meta}>
                        {kind.label} ·{' '}
                        <time className={styles.time} dateTime={new Date(notice.time).toISOString()}>
                          {noticeTime(notice.time)}
                        </time>
                      </span>
                    </span>
                  </motion.button>
                )}
              </li>
            )
          })}
        </ul>
        {createPortal(
          <dialog
            aria-label="比赛公告"
            className={posterStyles.layer}
            onCancel={(event) => {
              event.preventDefault()
              setOpenKey(null)
            }}
            ref={dialog}
          >
            <AnimatePresence onExitComplete={finishClose}>
              {active && (
                <GameNoticePoster
                  key={noticeKey(active)}
                  layoutId={noticeKey(active)}
                  level={noticeLevel(active.type)}
                  onClose={() => setOpenKey(null)}
                  text={noticeText(active.type, active.values)}
                  time={active.time}
                  timestamp={noticeTime(active.time, true)}
                />
              )}
            </AnimatePresence>
          </dialog>,
          document.body
        )}
      </LayoutGroup>
    </MotionConfig>
  )
}
