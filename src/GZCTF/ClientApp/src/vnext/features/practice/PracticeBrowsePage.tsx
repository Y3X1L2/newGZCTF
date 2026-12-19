import { Grid2X2, List } from 'lucide-react'
import { useLocation } from 'react-router'
import {
  ActionButton,
  ActionLink,
  DataState,
  FilterBar,
  HairlineList,
  KnowledgeSearch,
  PageShell,
  PaginationBar,
  SegmentedControl,
  segmentedItemClassName,
  SplitWorkspace,
  ToolbarGroup,
} from '../../shared'
import { useVNextPageTitle } from '../../shared/useVNextPageTitle'
import styles from './PracticeCatalog.module.css'
import { PracticeIndex } from './PracticeIndex'
import { exerciseKnowledge, publicTags } from './exerciseKnowledge'
import { PracticeAdvanced } from './PracticeAdvanced'
import { isUnauthorized } from './api/practiceApi'
import { usePracticeSheet } from './usePracticeSheet'
import { PracticeEntry } from './PracticeEntry'
import { practiceSources, usePracticeCatalog } from './usePracticeCatalog'

/** 未登录时接口返回 401：说明题库需要登录，并给出带回跳地址的登录入口。 */
function PracticeGuest({ returnUrl }: { returnUrl: string }) {
  return (
    <DataState
      action={
        <ActionLink shape="pill" to={`/account/login?returnUrl=${encodeURIComponent(returnUrl)}`} tone="primary">
          登录
        </ActionLink>
      }
      description="练习题库对已登录账户开放。登录后可以按分类和难度挑题，解题进度会计入个人练习统计。"
      spot="unlock-key"
      title="登录后查看题库"
    />
  )
}

export function PracticeBrowsePage() {
  const { pathname, search } = useLocation()
  const title = pathname.endsWith('/browse') ? '题库浏览' : '自主练习'
  useVNextPageTitle(title)
  const catalog = usePracticeCatalog()
  const guest = isUnauthorized(catalog.error)
  usePracticeSheet(Boolean(catalog.data || catalog.error))
  const exercises = catalog.data?.items
  const page = catalog.data?.page ?? catalog.pagination.page
  const pageCount = Math.ceil((catalog.data?.total ?? 0) / catalog.pagination.pageSize)

  if (guest) {
    return (
      <PageShell>
        <h1 className={styles.srOnly}>{title}</h1>
        <PracticeGuest returnUrl={pathname + search} />
      </PageShell>
    )
  }

  return (
    <PageShell>
      <h1 className={styles.srOnly}>{title}</h1>
      <SplitWorkspace
        asidePosition="left"
        asideWidth="narrow"
        stickyAside={false}
        mobileAsideFirst
        className={styles.workspace}
        aside={<PracticeIndex catalog={catalog} />}
      >
        <section className={styles.catalog} aria-label="练习题目">
          <FilterBar className={styles.toolbar}>
            <div className={styles.searchGroup}>
              <KnowledgeSearch
                label="搜索题目"
                placeholder="搜索题名或知识点"
                query={catalog.query}
                selected={publicTags(catalog.tags).join('、')}
                options={exerciseKnowledge(catalog.data)}
                loading={catalog.isValidating}
                onSearch={catalog.search}
                onSelect={catalog.selectTag}
                onClear={catalog.clearTags}
              />
              {catalog.filtered && (
                <ActionButton tone="ghost" size="sm" onClick={catalog.reset}>重置</ActionButton>
              )}
            </div>
            <PracticeAdvanced catalog={catalog} />
            <ToolbarGroup align="end">
              {catalog.data && !catalog.error && (
                <span aria-live="polite" className={styles.resultCount}>共 {catalog.data.total.toLocaleString('zh-CN')} 道题目</span>
              )}
              <SegmentedControl activeKey={catalog.view} aria-label="题目显示方式" role="group" size="sm">
                <button
                  aria-pressed={catalog.view === 'list'}
                  className={segmentedItemClassName}
                  onClick={() => catalog.setView('list')}
                  type="button"
                >
                  <List aria-hidden size={16} />列表
                </button>
                <button
                  aria-pressed={catalog.view === 'grid'}
                  className={segmentedItemClassName}
                  onClick={() => catalog.setView('grid')}
                  type="button"
                >
                  <Grid2X2 aria-hidden size={16} />网格
                </button>
              </SegmentedControl>
            </ToolbarGroup>
          </FilterBar>
          {catalog.sources.length > 0 && (
            <div className={styles.source}>
              来源 · {practiceSources.filter(({ value }) => catalog.sources.includes(value)).map(({ label }) => label).join('、')}
              <ActionButton tone="ghost" size="sm" onClick={() => catalog.setAdvanced(catalog.difficulties, [])}>清除来源</ActionButton>
            </div>
          )}
          <div aria-busy={catalog.isValidating}>
            {catalog.error ? (
              <DataState error={catalog.error} description="练习题库暂时不可用，请稍后刷新。" title="题库加载失败" />
            ) : !exercises ? (
              <DataState loading title="题库加载中" />
            ) : exercises.length === 0 ? (
              <div role="status">
                <DataState
                  spot="scan-sheet"
                  title="没有符合条件的题目"
                  action={catalog.filtered && <ActionButton onClick={catalog.reset}>清除筛选</ActionButton>}
                />
              </div>
            ) : catalog.view === 'list' ? (
              <HairlineList aria-label="练习题目列表" data-view="list" dimSiblings={false}>
                {exercises.map((exercise) => (
                  <PracticeEntry exercise={exercise} grid={false} key={exercise.id} />
                ))}
              </HairlineList>
            ) : (
              <ul aria-label="练习题目网格" className={styles.entries} data-view="grid">
                {exercises.map((exercise) => (
                  <PracticeEntry exercise={exercise} grid key={exercise.id} />
                ))}
              </ul>
            )}
          </div>
          {!catalog.error && (
            <PaginationBar
              label="题库分页"
              page={page}
              pageCount={pageCount}
              quiet
              disabled={catalog.isValidating}
              onPageChange={catalog.pagination.setPage}
            />
          )}
        </section>
      </SplitWorkspace>
    </PageShell>
  )
}
