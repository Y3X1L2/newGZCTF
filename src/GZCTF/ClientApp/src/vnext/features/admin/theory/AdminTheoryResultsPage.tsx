import { Calculator } from 'lucide-react'
import { useState } from 'react'
import { useOutletContext } from 'react-router'
import {
  TheoryAnswerSheetStatus,
  TheoryAnswerSheetSummaryModel,
  TheoryScoreboardItemModel,
} from '@Api'
import {
  ActionButton, DataState, EditorSection, FilterBar, InlineFeedback, PageShell, RefreshButton, PopoverSelect, SearchInput, VNextConfirmDialog,
} from '../../../shared'
import { hasGameSection } from '../games/gameSections'
import { TableIdentity } from '../shared/TableIdentity'
import { errorMessage } from '../../../shared/errors'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { theoryPaperTotalScore } from '../../theory/paperModel'
import { theoryAdminApi } from '../api'
import type { GameAdminOutletContext } from '../games/GameAdminShell'
import {
  AdminDataColumn,
  AdminPageHeader,
  DataTable,
  PaginationBar,
  StatusBadge,
} from '../shared/AdminWorkbench'
import { formatAdminDate } from '../shared/adminFormat'
import { useAdminLocalPage, useAdminQueryState } from '../shared/useAdminQueryState'
import { useTheoryPaper, useTheoryResults } from './useTheoryAdmin'
import styles from './AdminTheoryResultsPage.module.css'

const PAGE_SIZE = 30

function normalizedSearch(...values: Array<number | string | null | undefined>) {
  return values.filter((value) => value !== null && value !== undefined).join(' ').toLocaleLowerCase('zh-CN')
}

function answerSheetStatusLabel(status: TheoryAnswerSheetStatus | undefined) {
  return status === TheoryAnswerSheetStatus.Submitted ? '已提交' : '草稿'
}

export function AdminTheoryResultsPage() {
  const { game } = useOutletContext<GameAdminOutletContext>()
  const gameId = hasGameSection(game.gameType, 'theory') ? game.id ?? 0 : 0
  const request = useTheoryResults(gameId)
  const paperRequest = useTheoryPaper(gameId)
  const queryState = useAdminQueryState(PAGE_SIZE)
  const query = queryState.params.get('q') ?? ''
  const [recalculateOpen, setRecalculateOpen] = useState(false)
  const [recalculating, setRecalculating] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'danger' | 'success'; message: string } | null>(null)
  const status = queryState.params.get('status') as TheoryAnswerSheetStatus | null

  useVNextPageTitle(`${game.title} · 理论成绩`)

  const results = request.results
  const scoreboard = results?.scoreboard ?? []
  const keyword = query.trim().toLocaleLowerCase('zh-CN')
  const filteredScoreboard = scoreboard.filter(item =>
    !keyword || normalizedSearch(item.teamId, item.teamName, item.userName).includes(keyword)
  )
  const filteredSubmissions = results?.submissions?.filter(item => {
    if (status && item.status !== status) return false
    return !keyword || normalizedSearch(item.id, item.teamId, item.teamName, item.userId, item.userName).includes(keyword)
  })
  const { page, pageCount, rows } = useAdminLocalPage(filteredSubmissions, queryState, PAGE_SIZE)
  const paperMaximumScore = paperRequest.paper ? theoryPaperTotalScore(paperRequest.paper) : 0
  const maximumScore = scoreboard.reduce((maximum, item) => Math.max(maximum, item.maxScore ?? 0), paperMaximumScore)

  const refresh = async () => {
    setFeedback(null)
    try {
      await Promise.all([request.mutate(), paperRequest.mutate()])
      setFeedback({ tone: 'success', message: '理论成绩已从服务器重新读取。' })
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '理论成绩刷新失败。') })
    }
  }

  const recalculate = async () => {
    if (recalculating) return false
    setRecalculating(true)
    setFeedback(null)
    try {
      await theoryAdminApi.recalculateResults(gameId)
      await request.mutate()
      setFeedback({ tone: 'success', message: '已重新判定所有已提交答卷。' })
      return true
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '理论成绩重新判定失败。') })
      return false
    } finally {
      setRecalculating(false)
    }
  }

  const scoreboardColumns: AdminDataColumn<TheoryScoreboardItemModel>[] = [
    { id: 'rank', header: '排名', width: 'compact', render: (item) => <strong className={styles.score}>#{item.rank ?? '—'}</strong> },
    {
      id: 'team',
      header: '队伍',
      width: 'wide',
      render: (item) => <TableIdentity title={item.teamName || '未命名队伍'} detail={`队伍 #${item.teamId ?? '—'}`} />,
    },
    { id: 'member', header: '最高分成员', width: 'medium', render: (item) => item.userName || '尚未提交' },
    { id: 'division', header: '赛区', width: 'compact', visibility: 'wide', render: (item) => item.divisionId ? `#${item.divisionId}` : '—' },
    {
      id: 'score',
      header: '理论成绩',
      width: 'compact',
      render: (item) => <strong className={styles.score}>{item.score ?? 0} / {item.maxScore ?? maximumScore}</strong>,
    },
    { id: 'submitted', header: '最佳提交时间', width: 'medium', visibility: 'desktop', render: (item) => formatAdminDate(item.submittedAt) },
  ]

  const submissionColumns: AdminDataColumn<TheoryAnswerSheetSummaryModel>[] = [
    {
      id: 'identity',
      header: '答卷',
      width: 'wide',
      render: (item) => <TableIdentity title={item.userName || '未知用户'}
        detail={`${item.teamName || '未命名队伍'} · 答卷 #${item.id ?? '—'}`} />,
    },
    {
      id: 'status',
      header: '状态',
      width: 'compact',
      render: (item) => <StatusBadge tone={item.status === TheoryAnswerSheetStatus.Submitted ? 'success' : 'info'}>{answerSheetStatusLabel(item.status)}</StatusBadge>,
    },
    {
      id: 'score',
      header: '得分',
      width: 'compact',
      render: (item) => item.status === TheoryAnswerSheetStatus.Submitted ? <strong className={styles.score}>{item.score ?? 0} / {item.maxScore ?? maximumScore}</strong> : '—',
    },
    { id: 'updated', header: '最近保存', width: 'medium', visibility: 'desktop', render: (item) => formatAdminDate(item.updatedAt) },
    { id: 'submitted', header: '最终提交', width: 'medium', visibility: 'wide', render: (item) => formatAdminDate(item.submittedAt) },
  ]

  if (!gameId) {
    return <DataState description="当前赛制不产生理论答卷和理论成绩。" title="理论成绩不可用" />
  }

  return (
    <PageShell>
      <AdminPageHeader
        actions={
          <>
            <RefreshButton disabled={request.isRefreshing || paperRequest.isRefreshing || recalculating} onRefresh={refresh} />
            <ActionButton disabled={recalculating} icon={<Calculator size={16} />} onClick={() => setRecalculateOpen(true)} tone="primary" type="button">重新判分</ActionButton>
          </>
        }
        title="理论成绩"
      />
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      {request.error ? <InlineFeedback tone="danger">{errorMessage(request.error, '理论成绩加载失败。')}</InlineFeedback> : null}
      {paperRequest.error ? <InlineFeedback tone="danger">{errorMessage(paperRequest.error, '试卷满分读取失败。')}</InlineFeedback> : null}
      {request.isLoading && !results ? (
        <DataState description="正在读取队伍榜单和个人答卷。" loading title="理论成绩加载中" />
      ) : results && (
        <>
          <EditorSection title="队伍榜单" description="每支队伍只计入成员最终提交中的最高分，同分时较早提交优先。">
            <DataTable
              caption="理论考试队伍榜单"
              columns={scoreboardColumns}
              density="comfortable"
              emptyDescription={keyword ? '当前搜索条件没有匹配队伍。' : '暂无已审核参赛队伍。'}
              emptyTitle="没有榜单数据"
              rowKey={(item) => item.teamId ?? item.teamName ?? 'unknown-team'}
              rows={filteredScoreboard}
            />
          </EditorSection>
          <EditorSection title="个人答卷摘要">
            <FilterBar layout="search">
              <SearchInput shape="rounded" label="搜索理论答卷" placeholder="队伍、用户或答卷编号"
                value={query} onValueChange={q => queryState.update({ q }, { replace: true })} />
              <PopoverSelect label="筛选答卷状态" shape="rounded" value={status ?? ''}
                onChange={value => queryState.update({ status: value })}
                options={[
                  { value: '', label: '全部状态' },
                  { value: TheoryAnswerSheetStatus.Draft, label: '草稿' },
                  { value: TheoryAnswerSheetStatus.Submitted, label: '已提交' },
                ]} />
            </FilterBar>
            <DataTable
              caption="理论考试个人答卷摘要"
              columns={submissionColumns}
              density="comfortable"
              emptyDescription="当前条件下没有个人答卷。"
              emptyTitle="没有匹配答卷"
              rowKey={(item) => item.id ?? `${item.userId}-${item.participationId}`}
              rows={rows}
            />
            <PaginationBar onPageChange={queryState.setPage} page={page} pageCount={pageCount} total={filteredSubmissions?.length} />
          </EditorSection>
        </>
      )}
      <VNextConfirmDialog
        confirmLabel="确认重新判分"
        message="将按当前试卷版本重新判分，更新已提交答卷和队伍排名。"
        onClose={() => setRecalculateOpen(false)}
        onConfirm={recalculate}
        open={recalculateOpen}
        title="重新判定理论成绩？"
        tone="primary"
      />
    </PageShell>
  )
}
