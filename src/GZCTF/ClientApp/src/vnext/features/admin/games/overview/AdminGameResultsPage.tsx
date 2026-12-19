import { Download } from 'lucide-react'
import { useState } from 'react'
import { useOutletContext } from 'react-router'
import { ActionButton, HairlineList, InlineFeedback, PageShell, SectionHeader } from '../../../../shared'
import { errorMessage } from '../../../../shared/errors'
import { useVNextPageTitle } from '../../../../shared/useVNextPageTitle'
import { gameAdminApi } from '../../api'
import { formatAdminDate } from '../../shared/adminFormat'
import { AdminPageHeader } from '../../shared/AdminWorkbench'
import type { GameAdminOutletContext } from '../GameAdminShell'
import { gameSections } from '../gameSections'
import { GameDeskRow } from './GameDeskRow'
import styles from './GameDesk.module.css'

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

export default function AdminGameResultsPage() {
  const { game } = useOutletContext<GameAdminOutletContext>()
  const [error, setError] = useState('')
  const base = `/admin/games/${game.id}/`
  const destinations = {
    challenges: { title: 'CTF 积分榜', summary: '前台公开榜单', action: '前往榜单', to: `/games/${game.id}/scoreboard` },
    theory: { title: '理论成绩', summary: '队伍排名与个人答卷', action: '查看成绩', to: base + 'theory-results' },
    awdp: { title: 'AWDP 榜单', summary: '队伍得分与排名', action: '查看榜单', to: base + 'awdp-services?tab=scoreboard' },
    pentest: { title: '渗透演练', summary: '查看目标与环境状态', action: '查看环境', to: base + 'teamlab' },
  }
  useVNextPageTitle(`${game.title} · 成绩与资料`)

  const exportGame = async () => {
    if (!game.id) return
    setError('')
    try {
      const result = await gameAdminApi.exportGame(game.id, game.title)
      triggerDownload(result.blob, result.fileName)
    } catch (requestError) {
      setError(errorMessage(requestError, '比赛导出失败。'))
    }
  }

  return (
    <PageShell className={styles.page}>
      <AdminPageHeader title="成绩与资料" actions={
        <ActionButton icon={<Download size={16} />} onClick={exportGame} loadingLabel="正在导出…" type="button">
          导出比赛包
        </ActionButton>
      } />
      {error && <InlineFeedback tone="danger">{error}</InlineFeedback>}
      <section className={styles.block}>
        <SectionHeader title="比赛记录" />
        <HairlineList dimSiblings={false}>
          {gameSections(game.gameType).map(({ id }) => <GameDeskRow key={id} {...destinations[id]} />)}
          <GameDeskRow title="参赛名单" summary="战队、赛区与报名成员" action="查看队伍" to={base + 'review'} />
          <GameDeskRow title="Writeup 要求" action="查看设置" to={base + 'info'}
            summary={game.writeupRequired ? `提交截止于 ${formatAdminDate(game.writeupDeadline, false)}` : '本场比赛无需提交'} />
        </HairlineList>
      </section>
    </PageShell>
  )
}
