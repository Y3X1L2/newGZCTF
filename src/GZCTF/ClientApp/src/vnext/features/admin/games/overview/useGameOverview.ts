import useSWR from 'swr'
import { GameType, type GameInfoModel, ParticipationStatus } from '@Api'
import { phaseMeta } from '../../../awdp/awdpDomain'
import { teamLabGameAdminApi, teamLabGameAdminKeys } from '../../api/teamlabGameAdminApi'
import { useAwdpServices, useAwdpStatus } from '../../awdp/useAwdpSummary'
import { useTheoryPaper } from '../../theory/useTheoryAdmin'
import { gameSections } from '../gameSections'
import { gameLifecycle } from '../gamePresentation'
import { phaseLifecycle } from '../phases/phaseModel'
import { rolloutStatusMeta } from '../teamlab/teamLabGamePresentation'
import { useAdminGameChallenges } from '../useAdminGames'
import { useAdminGameNotices, useAdminGameParticipations, useAdminGamePhases } from '../useGameOperations'

function usePreparation(id: number, type: GameInfoModel['gameType']) {
  const sections = id ? gameSections(type) : []
  const enabled = (key: typeof sections[number]['id']) => sections.some(item => item.id === key)
  const ctf = useAdminGameChallenges(enabled('challenges') ? id : 0)
  const theory = useTheoryPaper(enabled('theory') ? id : 0)
  const services = useAwdpServices(enabled('awdp') ? id : 0)
  const lab = useSWR(enabled('pentest') ? teamLabGameAdminKeys.state(id) : null, () => teamLabGameAdminApi.state(id))

  const challenges = ctf.challenges
  const paper = theory.paper
  const state = lab.data
  const sources = {
    challenges: {
      request: ctf, action: '检查题目',
      summary: challenges?.length
        ? `已启用 ${challenges.filter(item => item.isEnabled).length} / ${challenges.length} 题`
        : '尚未添加题目',
    },
    theory: {
      request: theory, action: '检查试卷',
      summary: paper ? `${paper.isPublished ? '已发布' : '草稿'} · ${paper.questions?.length ?? 0} 题` : '尚未组卷',
    },
    awdp: {
      request: services, action: '检查服务',
      summary: services.data?.length ? `已添加 ${services.data.length} 项服务` : '尚未添加服务',
    },
    pentest: {
      request: lab, action: '检查场景',
      summary: state?.rollout ? rolloutStatusMeta[state.rollout.status].label : state?.binding ? '已绑定场景' : '尚未绑定场景',
    },
  }
  return sections.map(section => ({ ...section, ...sources[section.id] }))
}

export function useGameOverview(game: GameInfoModel, now: number) {
  const id = game.id as number
  const lifecycle = gameLifecycle(game, now)
  const live = lifecycle === 'running'
  const byRound = game.gameType === GameType.AWDP
  const preparation = usePreparation(lifecycle === 'scheduled' ? id : 0, game.gameType)
  const teams = useAdminGameParticipations(id)
  const notices = useAdminGameNotices(live ? id : 0)
  const phases = useAdminGamePhases(live && !byRound ? id : 0)
  const round = useAwdpStatus(live && byRound ? id : 0)

  const accepted = teams.participations?.filter(item => item.status === ParticipationStatus.Accepted).length
  const latest = notices.notices?.slice().sort((a, b) => b.time - a.time)[0]
  const active = phases.phases?.find(phase => phaseLifecycle(phase, now) === 'active')
  const roundLabel = round.data && round.data.currentRound > 0
    ? `第 ${round.data.currentRound} 轮 · ${phaseMeta(round.data.status).label}`
    : '轮次尚未开始'
  const progress = byRound
    ? { request: round, label: '当前轮次', title: roundLabel, action: '查看轮次', route: 'awdp-services?tab=runtime' }
    : { request: phases, label: '当前阶段', title: active?.name, action: '查看赛程', route: 'phases' }

  const refresh = (mutateGame: () => Promise<unknown>) => {
    const requests = [teams, ...preparation.map(item => item.request), ...(live ? [notices, progress.request] : [])]
    return Promise.allSettled([mutateGame(), ...requests.map(request => request.mutate())])
  }
  return { lifecycle, teams, accepted, notices, latest, preparation, progress, refresh }
}
