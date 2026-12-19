import { ArrowRight } from 'lucide-react'
import { useOutletContext } from 'react-router'
import { ParticipationStatus } from '@Api'
import { RefreshButton, ActionLink, HairlineList, InlineFeedback, PageShell, SectionHeader, SurfaceCard, ToolbarGroup } from '../../../../shared'
import { useVNextPageTitle } from '../../../../shared/useVNextPageTitle'
import { formatAdminDate } from '../../shared/adminFormat'
import { AdminPageHeader } from '../../shared/AdminWorkbench'
import layout from '../../shared/EditorLayout.module.css'
import type { GameAdminOutletContext } from '../GameAdminShell'
import { GameStatus } from '../GameStatus'
import { noticeSummary } from '../gameOperationsPresentation'
import { formatGameSchedule, gameTypeLabel } from '../gamePresentation'
import { phaseDurationLabel } from '../phases/phaseModel'
import { GameDeskRow } from './GameDeskRow'
import { useGameOverview } from './useGameOverview'
import styles from './GameDesk.module.css'

type Overview = ReturnType<typeof useGameOverview>

function LiveProgress({ progress, now, end, base }: {
  progress: Overview['progress']; now: number; end: number; base: string
}) {
  const { request, title, label, route, action } = progress
  const duration = end - now < 60_000 ? '不足 1 分钟' : phaseDurationLabel({ startTime: now, endTime: end })
  const showTime = !request.error && !request.isLoading && !title
  return (
    <SurfaceCard tone="stone" padding="sm">
      <SectionHeader
        title={
          <>
            <span className={styles.caption}>{showTime ? '剩余时间' : label}</span>
            {request.error ? '读取失败' : request.isLoading ? '正在读取…' : title || duration}
          </>
        }
        route={base + route} routeLabel={action}
      />
    </SurfaceCard>
  )
}

function PendingTeams({ teams, accepted, base }: Pick<Overview, 'teams' | 'accepted'> & { base: string }) {
  if (teams.error) return <InlineFeedback tone="danger">报名信息读取失败，请刷新总览重试。</InlineFeedback>
  if (!teams.pending) return null
  return (
    <section className={styles.block}>
      <SectionHeader title="待处理" />
      <div className={styles.task}>
        <div>
          <strong>{teams.pending} 支队伍待审核</strong>
          <div className={styles.detail}>已通过 {accepted} 支队伍</div>
        </div>
        <ActionLink tone="primary" to={base + 'review?status=' + ParticipationStatus.Pending}>
          处理报名<ArrowRight aria-hidden size={16} />
        </ActionLink>
      </div>
    </section>
  )
}

export default function AdminGameOverviewPage() {
  const { game, now, mutateGame } = useOutletContext<GameAdminOutletContext>()
  const data = useGameOverview(game, now)
  const { lifecycle, teams, accepted, notices, latest, preparation, progress } = data
  const base = `/admin/games/${game.id}/`
  const { start, end } = formatGameSchedule(game, true)
  useVNextPageTitle(`${game.title} · 赛务总览`)

  return (
    <PageShell className={styles.page}>
      <AdminPageHeader
        eyebrow="赛务总览"
        title={game.title}
        titleAccessory={<ToolbarGroup><GameStatus status={lifecycle} hidden={game.hidden} /></ToolbarGroup>}
        description={`${gameTypeLabel(game.gameType)} · ${start} 至 ${end}`}
        actions={
          <RefreshButton label="刷新总览" size="sm" onRefresh={() => data.refresh(mutateGame)} />
        }
      />
      {lifecycle === 'running' && <LiveProgress base={base} progress={progress} now={now} end={game.end} />}
      {lifecycle !== 'ended' && <PendingTeams base={base} teams={teams} accepted={accepted} />}
      {lifecycle === 'scheduled' && (
        <section className={styles.block}>
          <SectionHeader title="赛前检查" />
          <HairlineList dimSiblings={false}>
            <GameDeskRow
              title="比赛发布" summary={game.hidden ? '尚未公开' : '已公开'}
              action="检查设置" to={base + 'info'}
            />
            {preparation.map(item => (
              <GameDeskRow
                key={item.id} title={item.label} summary={item.summary} request={item.request}
                action={item.action} to={base + item.route}
              />
            ))}
          </HairlineList>
        </section>
      )}
      {lifecycle === 'running' && (notices.error ? (
        <InlineFeedback tone="danger">最新公告读取失败，请刷新总览重试。</InlineFeedback>
      ) : latest && (
        <section className={layout.stack}>
          <SectionHeader title="最新公告" route={base + 'notices'} routeLabel="管理公告" />
          <div>
            {noticeSummary(latest)}
            <div className={styles.detail}>{formatAdminDate(latest.time, false)}</div>
          </div>
        </section>
      ))}
      {lifecycle === 'ended' && (
        <>
          <SurfaceCard tone="stone" padding="sm">
            <SectionHeader title="成绩与资料" description="核对成绩和参赛名单，导出比赛包" route={base + 'results'} routeLabel="查看资料" />
          </SurfaceCard>
          <section className={styles.block}>
            <SectionHeader title="赛后设置" route={base + 'info'} routeLabel="检查设置" />
            <div className={styles.detail}>
              {game.practiceMode ? '已开放赛后练习' : '未开放赛后练习'}
              {game.writeupRequired && ` · Writeup 提交截止于 ${formatAdminDate(game.writeupDeadline, false)}`}
            </div>
          </section>
        </>
      )}
    </PageShell>
  )
}
