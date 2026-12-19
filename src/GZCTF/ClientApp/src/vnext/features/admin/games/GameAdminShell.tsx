import { FolderOpen, LayoutDashboard, Megaphone, Settings2, Trophy, Users } from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useParams } from 'react-router'
import type { GameInfoModel } from '@Api'
import { DataState, InlineFeedback, SegmentedControl, segmentedItemClassName, ToolbarGroup } from '../../../shared'
import { GameReadError } from './GameReadError'
import { useAdminListBack } from '../shared/useAdminListNavigation'
import { AdminSection } from '../shell/AdminSection'
import shell from '../shell/AdminSection.module.css'
import styles from './GameAdminShell.module.css'
import { GameStatus } from './GameStatus'
import { gameLifecycle } from './gamePresentation'
import { gameSections, settingsSections } from './gameSections'
import { useAdminGame } from './useAdminGames'
import { useAdminGameParticipations } from './useGameOperations'

export interface GameAdminOutletContext {
  game: GameInfoModel
  mutateGame: () => Promise<unknown>
  returnToList: () => void
  now: number
}

export function GameAdminShell() {
  const { gameId } = useParams()
  const { pathname } = useLocation()
  const { back: link, returnToList } = useAdminListBack('/admin/games')
  const back = { ...link, label: '返回赛事列表' }
  const id = Number(gameId)
  const { game, error, mutate } = useAdminGame(id)
  const teams = useAdminGameParticipations(game ? id : 0)

  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  if (!game) {
    return (
      <AdminSection title="赛务菜单" back={back} groups={[]}>
        {!Number.isInteger(id) || id <= 0 ? (
          <DataState description="比赛编号不是有效数字。" title="比赛参数错误" />
        ) : error ? (
          <GameReadError title="无法打开比赛管理" error={error} retry={() => mutate()} />
        ) : (
          <DataState description="正在读取比赛配置。" loading title="比赛管理加载中" />
        )}
      </AdminSection>
    )
  }

  const base = `/admin/games/${id}/`
  const path = pathname.replace(/\/$/, '')
  const settings = settingsSections.map(item => ({ ...item, route: base + item.route }))
  const groups = [
    { items: [{ label: '赛务总览', route: base + 'overview', icon: LayoutDashboard }] },
    {
      label: '赛务',
      items: [
        { label: '参赛队伍', route: base + 'review', icon: Users, count: teams.pending },
        { label: '比赛公告', route: base + 'notices', icon: Megaphone },
      ],
    },
    {
      label: '比赛内容',
      items: gameSections(game.gameType).map(item => ({ ...item, route: base + item.route })),
    },
    {
      label: '管理',
      items: [
        { label: '成绩与资料', route: base + 'results', aliases: [base + 'theory-results'], icon: FolderOpen },
        { label: '比赛设置', route: base + 'info', aliases: settings.slice(1).map(item => item.route), icon: Settings2 },
      ],
    },
  ]
  return (
    <AdminSection
      title="赛务菜单"
      navigationLabel={game.title || `比赛 #${id}`}
      groups={groups}
      workspaceClassName={shell.detailWorkspace}
      back={back}
    >
      {path !== base + 'overview' && (
        <div className={styles.heading}>
          <ToolbarGroup>
            <Trophy aria-hidden size={16} />
            {game.title}
            <GameStatus status={gameLifecycle(game, now)} hidden={game.hidden} />
          </ToolbarGroup>
          {settings.some(item => item.route === path) && (
            <SegmentedControl aria-label="比赛设置" as="nav" size="sm" activeKey={path}>
              {settings.map(({ label, route }) => (
                <NavLink className={segmentedItemClassName} key={route} to={route}>{label}</NavLink>
              ))}
            </SegmentedControl>
          )}
        </div>
      )}
      {error && <InlineFeedback tone="danger">比赛信息刷新失败，当前显示上次读取的配置。</InlineFeedback>}
      <Suspense fallback={<DataState loading title="正在加载页面" />}>
        <Outlet key={pathname} context={{ game, mutateGame: mutate, now, returnToList } satisfies GameAdminOutletContext} />
      </Suspense>
    </AdminSection>
  )
}
