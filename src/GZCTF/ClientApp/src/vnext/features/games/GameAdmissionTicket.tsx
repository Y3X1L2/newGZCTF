import { ArrowRight, Trophy } from 'lucide-react'
import { type DetailedGameInfoModel, ParticipationStatus } from '@Api'
import { ActionButton, ActionLink } from '../../shared/Interaction'
import { SectionHeader, StatusBadge } from '../../shared/Primitives'
import styles from './GameAdmissionTicket.module.css'
import { GamePoster } from './GamePosterArt'
import { formatGameTime, gameSerial, type GameListStatus } from './gameCatalog'
import { gameModulesFor } from './gameModules'
import punch from './TicketPunch.module.css'
import { useTicketMotion } from './useTicketMotion'

const participation = {
  [ParticipationStatus.Pending]: { title: '报名回执', label: '待审核', tone: 'warning' },
  [ParticipationStatus.Accepted]: { title: '入场券', label: '已通过', tone: 'success' },
  [ParticipationStatus.Rejected]: { title: '报名回执', label: '已拒绝', tone: 'neutral' },
  [ParticipationStatus.Suspended]: { title: '报名回执', label: '已暂停', tone: 'warning' },
  [ParticipationStatus.Unsubmitted]: { title: '赛事报名', label: '未报名', tone: 'neutral' },
} as const

interface TicketProps {
  id: number
  game: DetailedGameInfoModel
  status: GameListStatus
  user?: { userId?: string }
  submitting: boolean
  onJoin: () => void
  onLeave: () => void
}

export function GameAdmissionTicket({ id, game, status, user, submitting, onJoin, onLeave }: TicketProps) {
  const modules = gameModulesFor(game.gameType)
  const [entry] = modules
  const scoreboard = modules.find((item) => item.id.endsWith('scoreboard'))
  const state = user ? (game.status ?? ParticipationStatus.Unsubmitted) : ParticipationStatus.Unsubmitted
  const badge = participation[state]
  const approved = state === ParticipationStatus.Accepted
  const ended = status === 'ended'
  const title = ended ? '赛后回顾' : badge.title
  const path = entry && `/games/${id}/${entry.id}`
  const ticket = useTicketMotion(
    approved && !ended && user?.userId ? `${user.userId}:${id}` : undefined,
    approved && status === 'ongoing' ? path : undefined
  )

  function action() {
    if (ended) {
      return entry ? (
        <ActionLink shape="pill" tone="primary" to={path}>
          查看 {entry.label}
          <ArrowRight aria-hidden size={16} />
        </ActionLink>
      ) : (
        <p className={styles.hint}>比赛已结束</p>
      )
    }
    if (!user)
      return (
        <ActionLink shape="pill" tone="primary" to={`/account/login?returnUrl=/games/${id}`}>
          登录后报名
          <ArrowRight aria-hidden size={16} />
        </ActionLink>
      )
    if (state === ParticipationStatus.Pending)
      return (
        <ActionButton disabled={submitting} shape="pill" onClick={onLeave} type="button">
          撤回报名
        </ActionButton>
      )
    if (state === ParticipationStatus.Suspended)
      return <p className={styles.hint}>参赛资格已暂停，请联系比赛管理员。</p>
    if (!approved)
      return (
        <ActionButton shape="pill" onClick={onJoin} tone="primary" type="button">
          {state === ParticipationStatus.Rejected ? '重新报名' : '报名参赛'}
          <ArrowRight aria-hidden size={16} />
        </ActionButton>
      )
    if (status === 'upcoming') return <p className={styles.hint}>比赛开始后可凭此券入场。</p>
    if (!entry) return <p className={styles.hint}>暂无可用的比赛入口。</p>
    return (
      <ActionLink shape="pill" tone="primary" to={path} onClick={ticket.enter}>
        进入 {entry.label}
        <ArrowRight aria-hidden size={16} />
      </ActionLink>
    )
  }

  return (
    <div className={styles.dispenser} data-issued={(approved && !ended) || undefined}>
      <div className={styles.slot}>
        <div className={styles.paper} data-printing={ticket.printing || undefined}>
          <div className={styles.face}>
            <div className={styles.poster}>
              <GamePoster seed={id} src={game.poster} status={status} title={game.title} />
            </div>
            <div className={styles.body}>
              <SectionHeader title={title} actions={<StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>} />
              {game.start && game.end ? (
                <div className={styles.dates}>
                  {formatGameTime(game.start)} – {formatGameTime(game.end)}
                </div>
              ) : null}
              <div className={styles.details}>
                {game.teamName && user ? (
                  <div className={styles.team}>
                    <span className={styles.label}>参赛战队</span>
                    <strong>{game.teamName}</strong>
                  </div>
                ) : null}
                <div className={styles.serial} aria-label={`赛事编号 ${id}`}>
                  <span aria-hidden className={punch.bars} ref={ticket.bars}>
                    <span className={punch.die} />
                    <span className={punch.chip} />
                  </span>
                  <span>{gameSerial(id)}</span>
                </div>
              </div>
            </div>
          </div>
          <div className={styles.stub}>{action()}</div>
        </div>
      </div>
      {status !== 'upcoming' && scoreboard && (
        <ActionLink shape="pill" icon={<Trophy size={16} aria-hidden />} to={`/games/${id}/${scoreboard.id}`}>
          {scoreboard.label}
        </ActionLink>
      )}
    </div>
  )
}
