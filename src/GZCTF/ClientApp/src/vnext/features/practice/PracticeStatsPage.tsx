import { useMemo } from 'react'
import { DataState, PageHeader, PageShell, ResourceMeter, SectionHeader, SpecItem, SpecStrip, SurfaceCard } from '../../shared'
import { useVNextPageTitle } from '../../shared/useVNextPageTitle'
import { useExercises, type ExerciseInfoDto } from './api/practiceApi'
import { practiceDifficultyLevels } from './usePracticeCatalog'
import styles from './PracticeStatsPage.module.css'

type Tally = { total: number; solved: number }

function countExercise(group: Map<string, Tally>, key: string, solved: boolean) {
  const tally = group.get(key) ?? { total: 0, solved: 0 }
  tally.total++
  if (solved) tally.solved++
  group.set(key, tally)
}

export function calculatePracticeStats(exercises: ExerciseInfoDto[]) {
  const byCategory = new Map<string, Tally>()
  const byDifficulty = new Map<string, Tally>()
  let solved = 0
  let submissions = 0
  let accepted = 0
  for (const exercise of exercises) {
    if (exercise.solved) solved++
    submissions += exercise.userSubmissionCount
    accepted += exercise.userAcceptedCount
    countExercise(byCategory, exercise.category ?? '未分类', exercise.solved)
    countExercise(byDifficulty, exercise.difficulty ?? '未标注', exercise.solved)
  }
  const accuracy = submissions ? Math.round(accepted / submissions * 100) : null
  return { total: exercises.length, solved, submissions, accepted, accuracy, byCategory, byDifficulty }
}

const difficulties = practiceDifficultyLevels.flatMap((level) => level.values)
function difficultyOrder(label: string) {
  const index = difficulties.indexOf(label)
  return index < 0 ? difficulties.length : index
}

function CompletionBreakdown({ title, entries }: { title: string; entries: [string, Tally][] }) {
  return (
    <SurfaceCard className={styles.breakdown}>
      <SectionHeader title={title} description="已完成 / 总题数" />
      {entries.length ? (
        <ul className={styles.meters}>
          {entries.map(([label, { total, solved }]) => (
            <li key={label}><ResourceMeter label={label} max={total} tone="ink" value={solved} /></li>
          ))}
        </ul>
      ) : (
        <DataState title="暂无分布数据" description="题库开放练习后可查看完成情况。" />
      )}
    </SurfaceCard>
  )
}

export function PracticeStatsPage() {
  useVNextPageTitle('练习统计')
  const { data: exercises, error } = useExercises()
  const stats = useMemo(() => exercises && calculatePracticeStats(exercises), [exercises])
  return (
    <PageShell>
      <PageHeader title="练习统计" border={false} />
      {stats ? (
        <>
          <SpecStrip className={styles.summary}>
            <SpecItem label="总题数" value={stats.total} />
            <SpecItem label="已完成" value={stats.solved} />
            <SpecItem
              label="正确率"
              value={stats.accuracy === null ? '—' : `${stats.accuracy}%`}
              detail={stats.submissions ? `${stats.accepted} 次正确 / ${stats.submissions} 次提交` : '尚无提交'}
            />
          </SpecStrip>
          <div className={styles.charts}>
            <CompletionBreakdown title="分类完成情况" entries={[...stats.byCategory.entries()]} />
            <CompletionBreakdown
              title="难度分布"
              entries={[...stats.byDifficulty.entries()].sort(([a], [b]) => difficultyOrder(a) - difficultyOrder(b))}
            />
          </div>
        </>
      ) : (
        <DataState
          loading={!error}
          title={error ? '练习统计加载失败' : '练习统计加载中'}
          description={error ? '暂时无法读取个人练习记录，请稍后重试。' : '正在汇总各题的完成情况和提交记录。'}
        />
      )}
    </PageShell>
  )
}
