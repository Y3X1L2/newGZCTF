import { useSearchParams } from 'react-router'
import { useCatalogPagination } from '../../shared/useCatalogPagination'
import { useCurrentAccount } from '../account/useCurrentAccount'
import { useExercisePage } from './api/practiceApi'

export const practiceDifficultyLevels = [
  { label: '不限', tone: 'sand', values: [] as string[] },
  { label: '入门', tone: 'sand', values: ['Baby', 'Trivial'] },
  { label: '进阶', tone: 'sand', values: ['Easy', 'Normal'] },
  { label: '挑战', tone: 'clay', values: ['Medium', 'Hard'] },
  { label: '专家', tone: 'amber', values: ['Expert', 'Insane'] },
]

export const practiceSources = [
  { value: 'Exercise', label: '练习' },
  { value: 'Game', label: '赛事' },
  { value: 'Training', label: '培训' },
]
const difficultyByStar = ['', 'Baby', 'Trivial', 'Easy', 'Normal', 'Medium', 'Medium', 'Hard', 'Hard', 'Expert', 'Insane']

function replaceValues(params: URLSearchParams, key: string, values: string[]) {
  params.delete(key)
  values.forEach((value) => params.append(key, value))
}

export type PracticeCatalog = ReturnType<typeof usePracticeCatalog>

export function usePracticeCatalog() {
  const [params, setParams] = useSearchParams()
  const { isTeacher } = useCurrentAccount()
  const query = params.get('q') ?? ''
  const view = params.get('view') === 'grid' ? 'grid' : 'list'
  const category = params.get('category')
  const tags = params.getAll('tag')
  const sources = isTeacher ? params.getAll('source') : []
  const status = params.get('status')
  const solved = status === 'solved' || status === 'unsolved' ? status : ''
  const pagination = useCatalogPagination()
  const stars = Math.max(0, Math.min(10, Number.parseInt(params.get('difficultyStars') ?? '', 10) || 0))
  const difficulties = stars ? [difficultyByStar[stars]] : params.getAll('difficulty')
  const level = practiceDifficultyLevels.findIndex(({ values }) =>
    values.length === difficulties.length && values.every((value) => difficulties.includes(value))
  )
  const difficultyLabel = practiceDifficultyLevels[level]?.label ?? '自定义'
  const request = new URLSearchParams()
  if (query.trim()) request.set('Search', query.trim())
  if (category) request.set('Categories', category)
  replaceValues(request, 'Difficulties', difficulties)
  replaceValues(request, 'Tags', tags)
  if (solved) request.set('Solved', String(solved === 'solved'))
  replaceValues(request, 'Sources', sources)

  const { data, error, isValidating } = useExercisePage(request.toString(), pagination.page, pagination.pageSize)
  useCatalogPagination(data?.page)

  const update = (fields: Record<string, string[]>) => {
    const next = new URLSearchParams(params)
    for (const [key, values] of Object.entries(fields)) replaceValues(next, key, values)
    if (!fields.view) next.delete('page')
    setParams(next, { replace: true })
  }

  // 仅完整结果可推导分项统计。分类已选时，其他分类的数量未知。
  const complete = data && data.items.length === data.total ? data.items : undefined
  const counts = new Map<string, number>()
  if (complete && !category) {
    for (const { category: name } of complete) {
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1)
    }
  }
  return {
    query, view, category, level, difficultyLabel, difficulties, solved, tags, sources, isTeacher,
    data, error, isValidating, pagination,
    categoryCount: (name: string) => complete && !category ? (name ? counts.get(name) ?? 0 : data?.total) : undefined,
    filtered: request.size > 0,
    reset: () => update({ q: [], category: [], tag: [], status: [], difficulty: [], difficultyStars: [], source: [] }),
    search: (value: string) => update({ q: value.trim() ? [value] : [] }),
    selectTag: (value: string) => update({ tag: [value], q: [] }),
    clearTags: () => update({ tag: [] }),
    setStatus: (value: string) => update({ status: value ? [value] : [] }),
    setCategory: (value: string) => update({ category: value ? [value] : [] }),
    setDifficulty: (index: number) => update({ difficultyStars: [], difficulty: practiceDifficultyLevels[index].values }),
    setAdvanced: (values: string[], selected: string[]) =>
      update({ difficultyStars: [], difficulty: values, source: isTeacher ? selected : [] }),
    setView: (mode: 'grid' | 'list') => update({ view: mode === 'grid' ? ['grid'] : [] }),
  }
}
