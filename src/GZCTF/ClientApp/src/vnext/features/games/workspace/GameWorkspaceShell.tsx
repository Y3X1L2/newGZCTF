import * as signalR from '@microsoft/signalr'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation, useParams } from 'react-router'
import { useConfig } from '@Hooks/useConfig'
import { DetailedGameInfoModel, GameNotice, ParticipationStatus } from '@Api'
import { DataState } from '../../../shared/Primitives'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { ChallengeUpdates } from '../challenges/ChallengeUpdates'
import { useFlagSubmission } from '../challenges/useFlagSubmission'
import { gameModulesFor } from '../gameModules'
import { useGameChallengeCatalog, useGameNotices, usePlayerGame } from '../gamePlayerApi'
import { GameWorkspaceBar, type ConnectionState } from './GameWorkspaceBar'
import styles from './GameWorkspaceShell.module.css'

interface GameWorkspaceContextValue {
  gameId: number
  game: DetailedGameInfoModel
  notices: GameNotice[]
  connectionState: ConnectionState
  revision: number
  myTeamId?: number
  flagSubmission: ReturnType<typeof useFlagSubmission>
}

const GameWorkspaceContext = createContext<GameWorkspaceContextValue | null>(null)

export function useGameWorkspace() {
  const context = useContext(GameWorkspaceContext)
  if (!context) throw new Error('useGameWorkspace must be used inside GameWorkspaceShell')
  return context
}

function noticeKey(notice: GameNotice) {
  return `${notice.id}:${notice.time}:${notice.type}`
}

function mergeNotices(current: GameNotice[], incoming: GameNotice[]) {
  const seen = new Set<string>()
  return [...incoming, ...current]
    .filter((notice) => {
      const key = noticeKey(notice)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((left, right) => right.time - left.time)
    .slice(0, 100)
}

export function GameWorkspaceShell() {
  const { gameId = '' } = useParams()
  return <GameWorkspace key={gameId} id={Number(gameId)} />
}

function GameWorkspace({ id }: { id: number }) {
  const validId = Number.isInteger(id) && id > 0
  const { config } = useConfig()
  const flagSubmission = useFlagSubmission(id, config.apiPublicKey)
  const location = useLocation()
  const { data: game, error } = usePlayerGame(id, validId)
  const [notices, setNotices] = useState<GameNotice[]>([])
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting')
  const [revision, setRevision] = useState(0)

  const modules = gameModulesFor(game?.gameType)
  const activeModule = modules.find((module) => location.pathname.endsWith(`/${module.id}`))

  const joined = game?.status === ParticipationStatus.Accepted
  const ongoing = Boolean(game?.end && Date.now() < game.end && Date.now() >= (game.start ?? 0))
  const { data: teamInfo } = useGameChallengeCatalog(
    id,
    ongoing && activeModule?.id !== 'challenges' ? 30_000 : 0,
    validId && joined && modules.some((module) => module.id === 'challenges')
  )
  const standing = joined ? teamInfo?.rank : undefined
  const teamName = standing?.name || game?.teamName
  const team = joined && teamName ? { name: teamName, standing } : undefined
  const { data: initialNotices, mutate: mutateNotices } = useGameNotices(
    id,
    100,
    validId,
    ongoing && connectionState === 'offline' ? 30_000 : 0
  )

  useVNextPageTitle(`${game?.title || '比赛'} · ${activeModule?.label || '工作区'}`)

  useEffect(() => {
    if (initialNotices) setNotices((current) => mergeNotices(current, initialNotices))
  }, [initialNotices])

  useEffect(() => {
    if (!validId) return undefined
    let disposed = false
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`/hub/user?game=${id}`)
      .withHubProtocol(new signalR.JsonHubProtocol())
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.None)
      .build()

    connection.serverTimeoutInMilliseconds = 60 * 60 * 1000
    connection.on('ReceivedGameNotice', (notice: GameNotice) => {
      setNotices((current) => mergeNotices(current, [notice]))
      setRevision((current) => current + 1)
    })
    connection.onreconnecting(() => setConnectionState('reconnecting'))
    connection.onreconnected(() => {
      setConnectionState('connected')
      setRevision((current) => current + 1)
      void mutateNotices()
    })
    connection.onclose(() => {
      if (!disposed) setConnectionState('offline')
    })

    setConnectionState('connecting')
    connection
      .start()
      .then(() => {
        if (!disposed) setConnectionState('connected')
      })
      .catch(() => {
        if (!disposed) setConnectionState('offline')
      })

    return () => {
      disposed = true
      void connection.stop()
    }
  }, [id, mutateNotices, validId])

  const contextValue = useMemo<GameWorkspaceContextValue | null>(
    () =>
      game ? { gameId: id, game, notices, connectionState, revision, myTeamId: standing?.id, flagSubmission } : null,
    [connectionState, flagSubmission, game, id, notices, revision, standing?.id]
  )

  if (!validId) {
    return (
      <div className={styles.statePage}>
        <DataState description="比赛编号格式不正确。" title="无法识别比赛" />
      </div>
    )
  }
  if (!game && !error) {
    return (
      <div className={styles.statePage}>
        <DataState loading title="工作区加载中" />
      </div>
    )
  }
  if (!game || !contextValue) {
    return (
      <div className={styles.statePage}>
        <DataState description="比赛不存在或当前账户无权访问。" title="工作区加载失败" />
      </div>
    )
  }

  return (
    <GameWorkspaceContext.Provider value={contextValue}>
      <div className={styles.workspace}>
        <GameWorkspaceBar
          connection={connectionState}
          game={game}
          id={id}
          team={team}
          updates={<ChallengeUpdates notices={notices} submissions={flagSubmission.submissions} />}
        />
        <Outlet />
      </div>
    </GameWorkspaceContext.Provider>
  )
}
