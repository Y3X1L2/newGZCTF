import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnswerResult, type ChallengeDetailModel, ChallengeType, SubmissionType } from '@Api'
import { DataState, PageShell } from '../../../shared'
import { safeResourceHref } from '../../../shared/urls'
import { FlagSubmission } from '../../challenge-runtime/FlagSubmission'
import { InstanceControl } from '../../challenge-runtime/InstanceControl'
import { useGameChallenge, useGameChallengeCatalog } from '../gamePlayerApi'
import { useGameWorkspace } from '../workspace/GameWorkspaceShell'
import { ChallengeCatalog, type ChallengeGroup } from './ChallengeCatalog'
import { ChallengeDesk, ChallengeReceipt } from './ChallengeDesk'
import { ChallengeDossier } from './ChallengeDossier'
import { useDossierLocation } from './useDossierLocation'
import { flagStepKey } from './useFlagSubmission'
import { useGameInstance } from './useGameInstance'

function disabledReason({
  start,
  end,
  practiceMode,
  deadline,
  limit,
  attempts,
}: {
  start?: number
  end?: number
  practiceMode?: boolean
  deadline?: number | null
  limit?: number
  attempts?: number
}) {
  const now = Date.now()
  if (start && now < start) return '比赛尚未开始，当前不能提交。'
  if (end && now >= end && !practiceMode) return '比赛已经结束，当前未开放赛后练习。'
  if (deadline && now >= deadline && !(end && now >= end && practiceMode)) return '该题目的提交期限已结束。'
  if (limit && (attempts ?? 0) >= limit) return '该题目的提交次数已经用完。'
  return null
}

export function ChallengesPage() {
  const { gameId, game, flagSubmission, revision } = useGameWorkspace()
  const location = useDossierLocation()
  const { params, selectedId } = location
  const status = params.get('status')
  const [knownFeatures, setKnownFeatures] = useState<Map<number, string[]>>(() => new Map())
  const [flagValues, setFlagValues] = useState<Map<string, string>>(() => new Map())
  const [chosenFlag, setChosenFlag] = useState<{ challenge: number; flag: number } | null>(null)

  const ongoing = Date.now() >= (game.start ?? 0) && Date.now() < (game.end ?? 0)
  const {
    data: teamInfo,
    error: teamError,
    mutate: mutateTeamInfo,
  } = useGameChallengeCatalog(gameId, ongoing ? 10_000 : 0)

  useEffect(() => {
    if (revision > 0) void mutateTeamInfo()
  }, [mutateTeamInfo, revision])

  const groups = useMemo<ChallengeGroup[]>(
    () =>
      Object.entries(teamInfo?.challenges ?? {}).map(([category, challenges]) => ({
        category,
        challenges,
      })),
    [teamInfo?.challenges]
  )
  const allChallenges = useMemo(() => groups.flatMap((group) => group.challenges), [groups])
  const selectedSummary = useMemo(
    () => allChallenges.find((challenge) => challenge.id === selectedId),
    [allChallenges, selectedId]
  )
  const solvedByChallenge = useMemo(() => {
    const result = new Map<number, Map<number, number>>()
    for (const entry of teamInfo?.rank?.solvedChallenges ?? []) {
      if (entry.type === SubmissionType.Unaccepted) continue
      const flags = result.get(entry.id) ?? new Map<number, number>()
      flags.set(entry.flagId, entry.score)
      result.set(entry.id, flags)
    }
    return result
  }, [teamInfo?.rank?.solvedChallenges])

  const {
    data: challenge,
    error: challengeError,
    mutate: mutateChallenge,
  } = useGameChallenge(gameId, selectedId ?? 0, ongoing ? 60_000 : 0, Boolean(selectedSummary))

  const displayedChallenge = challenge?.id === selectedId ? challenge : undefined
  useEffect(() => {
    if (!displayedChallenge?.id) return
    const { id, context, type } = displayedChallenge
    const labels: string[] = []
    if (safeResourceHref(context?.url)) labels.push('题目附件')
    if (type === ChallengeType.DynamicContainer || type === ChallengeType.StaticContainer) labels.push('动态环境')
    setKnownFeatures((old) => (old.get(id)?.join() === labels.join() ? old : new Map(old).set(id, labels)))
  }, [displayedChallenge])
  const flagIds = (displayedChallenge?.flags ?? []).map((flag, i) => flag.id ?? i + 1)
  const earnedScores = solvedByChallenge.get(selectedId ?? -1)
  const solvedFlagIds = new Set(earnedScores?.keys())
  const acceptedSteps = flagIds.filter(
    (id) => flagSubmission.feedbackFor(selectedId ?? 0, id)?.result === AnswerResult.Accepted
  )
  const scores = Array.from(earnedScores?.values() ?? [])
  const earnedPoints = scores.length && scores.every(Number.isFinite) ? scores.reduce((a, b) => a + b, 0) : undefined
  const totalFlags = Math.max(selectedSummary?.totalFlags ?? 0, flagIds.length, 1)
  const solved =
    solvedFlagIds.size >= totalFlags && (flagIds.length <= 1 || flagIds.every((id) => solvedFlagIds.has(id)))
  for (const id of acceptedSteps) solvedFlagIds.add(id)
  const completedIds = new Set(
    allChallenges
      .filter((item) =>
        item.id === selectedId
          ? solved
          : (solvedByChallenge.get(item.id)?.size ?? 0) >= Math.max(item.totalFlags ?? 0, 1)
      )
      .map((item) => item.id)
  )
  const remainingFlagIds = flagIds.filter((id) => !solvedFlagIds.has(id))
  const activeFlagId =
    chosenFlag && chosenFlag.challenge === selectedId && remainingFlagIds.includes(chosenFlag.flag)
      ? chosenFlag.flag
      : (remainingFlagIds[0] ?? null)

  const updateChallenge = useCallback(
    (next: ChallengeDetailModel) => {
      void mutateChallenge(next, { revalidate: false })
    },
    [mutateChallenge]
  )
  const refreshChallenge = useCallback(async () => mutateChallenge(), [mutateChallenge])
  const instance = useGameInstance({
    gameId,
    challenge: challenge?.id === selectedId ? challenge : undefined,
    updateChallenge,
    refreshChallenge,
  })
  const submissionFlagId = flagIds.length > 1 ? activeFlagId : null
  const stepKey = flagStepKey(selectedId ?? 0, submissionFlagId)
  const flagValue = flagValues.get(stepKey) ?? ''
  const setFlagValue = (value: string) => {
    if (!selectedId) return
    setFlagValues((current) => new Map(current).set(stepKey, value))
  }

  const submitDisabledReason = displayedChallenge
    ? disabledReason({
        start: game.start,
        end: game.end,
        practiceMode: game.practiceMode,
        deadline: displayedChallenge.deadline,
        limit: displayedChallenge.limit,
        attempts: displayedChallenge.attempts,
      })
    : null
  const pending = selectedId ? flagSubmission.isPending(selectedId, submissionFlagId) : false
  const feedback = selectedId ? flagSubmission.feedbackFor(selectedId, submissionFlagId) : null
  const showReceipt =
    solved ||
    (totalFlags === 1 && feedback?.result === AnswerResult.Accepted) ||
    (flagIds.length === totalFlags && flagIds.length > 1 && flagIds.every((id) => solvedFlagIds.has(id)))
  const acceptedStepNumbers = acceptedSteps.map((id) => {
    const index = flagIds.indexOf(id)
    return displayedChallenge?.flags?.[index]?.orderIndex ?? index + 1
  })

  const submitFlag = async () => {
    if (!displayedChallenge?.id || !flagValue.trim() || showReceipt || submitDisabledReason || pending) return
    const capturedId = displayedChallenge.id
    const capturedValue = flagValue
    const result = await flagSubmission.submit({
      challengeId: capturedId,
      challengeTitle: displayedChallenge.title || selectedSummary?.title || `题目 ${capturedId}`,
      flagId: submissionFlagId,
      value: capturedValue,
    })
    if (result === AnswerResult.Accepted) {
      setFlagValues((current) => {
        if (current.get(stepKey) !== capturedValue) return current
        const next = new Map(current)
        next.delete(stepKey)
        return next
      })
    }
  }

  if (!teamInfo && !teamError) {
    return (
      <PageShell>
        <DataState loading title="题目工作区加载中" />
      </PageShell>
    )
  }
  if (teamError || !teamInfo) {
    return (
      <PageShell>
        <DataState description="当前账户尚未通过报名审核，或题目服务暂时不可用。" title="无法进入题目工作区" />
      </PageShell>
    )
  }
  if (!allChallenges.length) {
    return (
      <PageShell>
        <DataState description="比赛尚未发布题目，请等待管理员开放。" title="暂无题目" />
      </PageShell>
    )
  }

  return (
    <PageShell gap="none">
      <div ref={location.board}>
        <ChallengeCatalog
          groups={groups}
          category={params.get('category')}
          query={params.get('q') ?? ''}
          status={status === 'solved' || status === 'unsolved' ? status : 'all'}
          completedIds={completedIds}
          knownFeatures={knownFeatures}
          onCategoryChange={(value) => location.filter('category', value)}
          onQueryChange={(value) => location.filter('q', value)}
          onStatusChange={(value) => location.filter('status', value === 'all' ? null : value)}
          onSelect={location.open}
        />
      </div>
      <ChallengeDossier
        open={location.isOpen}
        onClose={location.close}
        onAfterClose={location.restoreFocus}
        title={displayedChallenge?.title || selectedSummary?.title || '赛题卷宗'}
        category={displayedChallenge?.category ?? selectedSummary?.category}
        points={selectedSummary?.score ?? displayedChallenge?.score}
      >
        {location.isOpen &&
          (!selectedSummary || challengeError ? (
            <DataState description="题目不存在、尚未开放或当前队伍没有访问权限。" title="题目加载失败" />
          ) : !displayedChallenge ? (
            <DataState loading title="题目加载中" />
          ) : (
            <ChallengeDesk
              challenge={displayedChallenge}
              summary={selectedSummary}
              instance={<InstanceControl controller={instance} presentation="workbench" />}
            >
              {showReceipt ? (
                <ChallengeReceipt
                  points={solved ? earnedPoints : undefined}
                  message={solved ? undefined : (feedback?.message ?? 'Flag 正确，最新积分正在同步。')}
                />
              ) : (
                <>
                  {acceptedStepNumbers.length > 0 && !feedback && (
                    <ChallengeReceipt
                      key={acceptedStepNumbers.join(',')}
                      partial
                      message={`Flag ${acceptedStepNumbers.join('、')} 已通过`}
                    />
                  )}
                  <FlagSubmission
                    presentation="workbench"
                    activeFlagId={activeFlagId}
                    challenge={displayedChallenge}
                    disabledReason={submitDisabledReason}
                    feedback={feedback}
                    onFlagChange={(flag) => selectedId && setChosenFlag({ challenge: selectedId, flag })}
                    onSubmit={() => void submitFlag()}
                    onValueChange={setFlagValue}
                    pending={pending}
                    solved={false}
                    solvedFlagIds={solvedFlagIds}
                    value={flagValue}
                  />
                </>
              )}
            </ChallengeDesk>
          ))}
      </ChallengeDossier>
    </PageShell>
  )
}
