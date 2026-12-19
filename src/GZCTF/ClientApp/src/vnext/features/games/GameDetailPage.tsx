import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { SelectField, TextField } from '../../shared/FormControls'
import { ActionButton, InlineFeedback, VNextConfirmDialog, VNextDialog } from '../../shared/Interaction'
import { PageShell } from '../../shared/Layout'
import { DataState, PageHeader, SectionHeader, StatusBadge } from '../../shared/Primitives'
import { errorMessage } from '../../shared/errors'
import { useVNextPageTitle } from '../../shared/useVNextPageTitle'
import { useCurrentAccount } from '../account/useCurrentAccount'
import { GameAdmissionTicket } from './GameAdmissionTicket'
import styles from './GameDetailPage.module.css'
import { GameFacts, GameTimeline } from './GameFacts'
import { GameNoticeCards } from './GameNoticeCards'
import { GameReadme } from './GameReadme'
import { gameListStatus, gameStatusLabel, gameStatusTone } from './gameCatalog'
import { gamePlayerApi, useGameJoinCheck, useGameNotices, usePlayerGame, usePlayerTeams } from './gamePlayerApi'

export function GameDetailPage() {
  const { gameId = '' } = useParams()
  const id = Number(gameId)
  const validId = Number.isInteger(id) && id > 0
  const account = useCurrentAccount()
  const { data: game, error, mutate } = usePlayerGame(id, validId)
  const { data: teams } = usePlayerTeams(account.isAuthenticated)
  const { data: notices } = useGameNotices(id, 5, validId)
  const [joinOpen, setJoinOpen] = useState(false)
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false)
  const { data: checkInfo, mutate: mutateCheck } = useGameJoinCheck(id, validId && joinOpen && account.isAuthenticated)
  const [teamId, setTeamId] = useState<number | null>(null)
  const [divisionId, setDivisionId] = useState<number | null>(null)
  const [inviteCode, setInviteCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const [now, setNow] = useState(Date.now())

  const status = gameListStatus(game ?? {})
  const joinedTeamIds = useMemo(
    () => new Set(checkInfo?.joinedTeams?.map((team) => team.id) ?? []),
    [checkInfo?.joinedTeams]
  )
  const selectableTeams = (teams ?? []).filter((team) => team.id && !joinedTeamIds.has(team.id))
  const divisions = (game?.divisions ?? []).filter(
    (division) =>
      !checkInfo?.joinableDivisions?.length || (division.id && checkInfo.joinableDivisions.includes(division.id))
  )
  const selectedDivision = divisions.find((division) => division.id === divisionId)
  const needsInvite = Boolean(game?.inviteCodeRequired || selectedDivision?.inviteCodeRequired)

  useVNextPageTitle(game?.title || '赛事详情')

  useEffect(() => {
    const target = status === 'upcoming' ? game?.start : status === 'ongoing' ? game?.end : undefined
    if (!target || target <= Date.now()) return undefined
    const update = () => {
      if (!document.hidden) setNow(Date.now())
    }
    const timer = window.setInterval(update, 1000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [game?.end, game?.start, status])

  useEffect(() => {
    if (!joinOpen || !checkInfo) return
    if (!teamId || joinedTeamIds.has(teamId)) setTeamId(selectableTeams[0]?.id ?? null)
    if (!divisionId || !divisions.some((division) => division.id === divisionId))
      setDivisionId(divisions[0]?.id ?? null)
  }, [checkInfo, divisionId, divisions, joinOpen, joinedTeamIds, selectableTeams, teamId])

  const joinGame = async (event: FormEvent) => {
    event.preventDefault()
    if (!teamId) return
    setSubmitting(true)
    setFeedback(null)
    try {
      await gamePlayerApi.join(id, { teamId, divisionId, inviteCode: inviteCode.trim() || null })
      await Promise.all([mutate(), mutateCheck()])
      setJoinOpen(false)
      setInviteCode('')
      setFeedback({ tone: 'success', message: '报名信息已提交，当前状态已刷新。' })
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '比赛报名失败。') })
    } finally {
      setSubmitting(false)
    }
  }

  const leaveGame = async () => {
    setSubmitting(true)
    setFeedback(null)
    try {
      await gamePlayerApi.leave(id)
      await mutate()
      setFeedback({ tone: 'success', message: '已撤回当前报名。' })
      return true
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '撤回报名失败。') })
      return false
    } finally {
      setSubmitting(false)
    }
  }

  if (!validId)
    return (
      <PageShell>
        <DataState description="赛事编号格式不正确。" title="无法识别赛事" />
      </PageShell>
    )
  if (!game && !error)
    return (
      <PageShell>
        <DataState loading title="赛事加载中" />
      </PageShell>
    )
  if (!game)
    return (
      <PageShell>
        <DataState description="赛事不存在、已隐藏或当前账户无权访问。" title="赛事加载失败" />
      </PageShell>
    )

  const rulesSource = game.content || game.summary || '暂无比赛说明。'

  return (
    <PageShell>
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}

      <div className={styles.layout}>
        <div className={styles.head}>
          <PageHeader
            actions={<StatusBadge tone={gameStatusTone(status)}>{gameStatusLabel(status)}</StatusBadge>}
            border={false}
            title={game.title || `赛事 ${id}`}
          />
          <GameTimeline end={game.end} now={now} start={game.start} />
          <GameFacts game={game} />
        </div>

        <aside className={styles.aside}>
          <GameAdmissionTicket
            key={`${id}:${account.user?.userId}:${game.status}`}
            user={account.user}
            game={game}
            id={id}
            onJoin={() => setJoinOpen(true)}
            onLeave={() => setLeaveConfirmOpen(true)}
            status={status}
            submitting={submitting}
          />

          {notices?.length ? (
            <section aria-label="比赛公告">
              <SectionHeader title="比赛公告" />
              <GameNoticeCards notices={notices.slice(0, 5)} />
            </section>
          ) : null}
        </aside>

        <div className={styles.body}>
          <GameReadme source={rulesSource} />
        </div>
      </div>

      <VNextDialog
        description="请选择参赛战队和赛区。部分比赛需要管理员审核。"
        footer={
          <>
            <ActionButton onClick={() => setJoinOpen(false)} type="button">
              取消
            </ActionButton>
            <ActionButton
              loading={submitting}
              disabled={submitting || !teamId || (needsInvite && !inviteCode.trim())}
              form="vnext-game-join-form"
              tone="primary"
              type="submit"
            >
              提交报名
            </ActionButton>
          </>
        }
        onClose={() => setJoinOpen(false)}
        open={joinOpen}
        title="报名参赛"
      >
        {!checkInfo ? (
          <DataState loading title="报名检查中" />
        ) : (
          <form className={styles.joinForm} id="vnext-game-join-form" onSubmit={joinGame}>
            {!selectableTeams.length ? (
              <InlineFeedback tone="neutral">
                没有可用于报名的战队。请先前往战队页面创建或加入战队。
                <Link className={styles.teamsLink} to="/teams">
                  打开战队协作
                </Link>
              </InlineFeedback>
            ) : (
              <SelectField
                label="参赛战队"
                onValueChange={(value) => setTeamId(Number(value) || null)}
                value={teamId ?? ''}
              >
                {selectableTeams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}（{team.members?.length ?? 0} 人）
                  </option>
                ))}
              </SelectField>
            )}
            {divisions.length ? (
              <SelectField
                label="参赛赛区"
                onValueChange={(value) => {
                  setDivisionId(Number(value) || null)
                  setInviteCode('')
                }}
                value={divisionId ?? ''}
              >
                {divisions.map((division) => (
                  <option key={division.id} value={division.id}>
                    {division.name || `赛区 ${division.id}`}
                  </option>
                ))}
              </SelectField>
            ) : (
              <InlineFeedback tone="neutral">本比赛使用默认赛区。</InlineFeedback>
            )}
            {needsInvite ? (
              <TextField
                autoComplete="off"
                label="比赛或赛区邀请码"
                onValueChange={setInviteCode}
                required
                value={inviteCode}
              />
            ) : null}
          </form>
        )}
      </VNextDialog>
      <VNextConfirmDialog
        confirmLabel="撤回报名"
        message="撤回后当前参赛资格会被取消；如比赛仍开放报名，可以重新提交。"
        onClose={() => setLeaveConfirmOpen(false)}
        onConfirm={leaveGame}
        open={leaveConfirmOpen}
        title="确认撤回当前比赛报名？"
      />
    </PageShell>
  )
}
