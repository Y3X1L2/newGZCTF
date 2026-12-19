import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { TeamInfoModel } from '@Api'
import { ActionButton, PopoverSelect, SectionHeader } from '../../shared'
import { GrowthPlot } from '../../shared/GrowthPlot'
import { SkillRadar } from '../../shared/SkillRadar'
import { localDateKey } from '../../shared/dates'
import styles from './TeamDossierAnalytics.module.css'
import { TeamTicket } from './TeamTicket'
import { monthlyFootprints, teamMoments, type TeamMatch } from './teamStatistics'
import type { useTeamDossierAnalytics } from './useTeamDossierAnalytics'

type Analytics = ReturnType<typeof useTeamDossierAnalytics>
type Roster = NonNullable<NonNullable<Analytics['roster']>['data']>
type Members = TeamInfoModel['members']

function TeamRadar({ roster, members }: { roster: Roster; members: Members }) {
  const axes = roster.dimensions
  const [selected, setSelected] = useState<string>()
  const [memberId, setMemberId] = useState('')
  const strongest = axes.reduce((left, right) => (left.radarValue >= right.radarValue ? left : right))
  const current = axes.find((axis) => axis.id === selected) ?? strongest
  const comparison = roster.members[memberId]?.radar
  const options = (members ?? []).flatMap(({ id, userName }) =>
    id && userName && roster.members[id] ? [{ value: id, label: userName }] : []
  )
  const specialists = options.filter(({ value }) => roster.members[value].directions.includes(current.label))
  return (
    <div className={styles.chart}>
      <div className={styles.chartHeading}>
        <h3 className={styles.chartTitle}>能力图谱</h3>
        {options.length > 0 && (
          <PopoverSelect
            label="对比成员"
            triggerLabel={comparison ? undefined : '对比成员'}
            options={[{ value: '', label: '仅看全队' }, ...options]}
            value={memberId}
            onChange={setMemberId}
          />
        )}
      </div>
      <figure className={styles.radarFigure}>
        <SkillRadar
          activeId={current.id}
          axes={axes}
          comparison={comparison}
          label="团队能力雷达，可使用左右方向键查看方向统计"
          onInspect={setSelected}
        />
        <figcaption aria-live="polite" className={styles.radarCaption}>
          <span>
            {current.description} · 成员合计解出 {current.solved} 题
          </span>
          {comparison ? (
            <span className={styles.comparison}>
              个人 {comparison[axes.indexOf(current)]} · 全队最高 {current.radarValue}
            </span>
          ) : (
            <span>
              {specialists.length
                ? '主攻成员　' + specialists.map((m) => m.label).join('、')
                : '各方向取成员最高能力值'}
            </span>
          )}
        </figcaption>
      </figure>
    </div>
  )
}

function Chronicle({ matches, onShow }: { matches: TeamMatch[]; onShow: (id: number) => void }) {
  const [all, setAll] = useState(false)
  const events = useMemo(() => teamMoments(matches), [matches])
  return (
    <section>
      <SectionHeader
        title="战队大事记"
        actions={
          events.length > 5 && (
            <ActionButton size="sm" tone="ghost" onClick={() => setAll(!all)}>
              {all ? '收起' : '查看全部'}
            </ActionButton>
          )
        }
      />
      <ol className={styles.timeline}>
        {events.slice(0, all ? undefined : 5).map(({ date, name, lines, gameId }) => (
          <li key={date + gameId} className={styles.moment}>
            <time className={styles.date} dateTime={date}>
              {date.replaceAll('-', '.')}
            </time>
            <div className={styles.story}>
              <button type="button" className={styles.storyLink} onClick={() => onShow(gameId)}>
                {name}
              </button>
              <div className={styles.lines}>
                {lines.map((line, i) => (
                  <span key={i}>{line}</span>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function TeamDossierAnalytics({ analytics, members }: { analytics: Analytics; members?: Members }) {
  const roster = analytics.roster?.data
  const history = analytics.history?.data
  const [gameId, setGameId] = useState<number>()
  const album = useRef<HTMLElement>(null)
  const current =
    history?.matches.find((m) => m.game.id === gameId) ?? history?.matches.find((m) => m.ended) ?? history?.matches[0]
  const showTicket = (id: number) => {
    setGameId(id)
    album.current?.focus({ preventScroll: true })
    album.current?.scrollIntoView?.({ block: 'start' })
  }
  const monthly = monthlyFootprints(roster?.trend ?? [], history?.matches ?? []).map(({ game, ...point }) => ({
    ...point,
    event: game && { label: game.title || '赛事 #' + game.id, onSelect: () => showTicket(game.id) },
  }))
  const issue = (message: string) => (
    <div className={styles.issue} role="status">
      {message}
      <ActionButton size="sm" tone="ghost" onClick={analytics.retry}>
        重新读取
      </ActionButton>
    </div>
  )

  return (
    <>
      <section className={styles.album} ref={album} tabIndex={-1} aria-label="荣誉收藏">
        <SectionHeader
          title="荣誉收藏"
          actions={
            history &&
            history.matches.length > 1 && (
              <PopoverSelect
                label="切换赛事"
                triggerLabel={`全部赛事 · ${history.matches.length}`}
                value={String(current?.game.id)}
                onChange={(id) => setGameId(Number(id))}
                options={history.matches.map(({ game }) => ({
                  value: String(game.id),
                  label: localDateKey(new Date(game.start)) + '　' + (game.title || '赛事 #' + game.id),
                }))}
              />
            )
          }
        />
        {current ? (
          <TeamTicket key={current.game.id} match={current} />
        ) : history ? (
          <Link className={styles.firstGame} to="/games">
            {history.unavailable ? '前往赛事中心 →' : '前往赛事中心报名首战 →'}
          </Link>
        ) : (
          !analytics.history?.failed && <p className={styles.note}>正在读取赛事积分榜…</p>
        )}
        {history?.unavailable || analytics.history?.failed
          ? issue(history ? `有 ${history.unavailable} 场赛事的积分榜暂不可读取。` : '赛事目录暂不可读取。')
          : null}
      </section>
      <section>
        <SectionHeader
          title="共同成长"
          actions={roster?.available ? <span className={styles.note}>现役成员 · 近一年</span> : undefined}
        />
        {roster?.available ? (
          <div className={styles.charts}>
            <TeamRadar roster={roster} members={members} />
            <div className={styles.chart}>
              <h3 className={styles.chartTitle}>解题月记</h3>
              {roster.trend.length ? (
                <GrowthPlot metric="成员累计解题" monthly trend={monthly} />
              ) : (
                <p className={styles.note}>近一年暂无解题记录。</p>
              )}
            </div>
          </div>
        ) : (
          !analytics.roster?.failed &&
          !roster?.unavailable && (
            <p className={styles.note}>{roster ? '当前没有可展示的成员画像。' : '正在读取成员画像…'}</p>
          )
        )}
        {roster?.unavailable || analytics.roster?.failed
          ? issue(
              roster
                ? `已读取 ${roster.available} 位成员，另有 ${roster.unavailable} 份公开画像暂不可用。`
                : '成员的公开画像暂不可用。'
            )
          : null}
      </section>
      {history && current && <Chronicle matches={history.matches} onShow={showTicket} />}
    </>
  )
}
