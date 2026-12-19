import { TableIdentity } from '../shared/TableIdentity'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { ActionButton, InlineFeedback, StatusBadge, type DataColumn } from '../../../shared'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { exerciseKnowledge, publicTags } from '../../practice/exerciseKnowledge'
import type { ExerciseInfoDto } from '../../practice/api/practiceApi'
import { QuestionBank, QuestionTable } from '../questions/QuestionBank'
import styles from '../questions/QuestionBank.module.css'
import { challengeCategoryOptions, challengeTypeLabel } from '../questions/challengeOptions'
import { useAdminListNavigation } from '../shared/useAdminListNavigation'
import { patchQuery, usePageCorrection } from '../shared/useAdminQueryState'
import { useQuestionQuery } from '../questions/useQuestionQuery'
import { ExerciseEditor } from './ExerciseEditor'
import { difficultyOptions, difficultyLabel } from './exerciseModel'
import { exerciseAdminApi, useAdminExercises } from './exerciseAdminApi'

const columns: DataColumn<ExerciseInfoDto>[] = [
  {
    id: 'exercise', header: '题目', cellClassName: styles.titleColumn,
    render: row => <TableIdentity title={row.title} detail={['#' + row.id, ...publicTags(row.tags)].join(' · ')} />,
  },
  { id: 'category', header: '分类', visibility: 'tablet', cellClassName: styles.metadata, render: row => row.category || '—' },
  { id: 'difficulty', header: '难度', visibility: 'tablet', cellClassName: styles.metadata, render: row => difficultyLabel(row.difficulty) },
  { id: 'type', header: '类型', visibility: 'desktop', cellClassName: styles.metadata, render: row => challengeTypeLabel(row.type) },
  {
    id: 'activity', header: '完成人数 / 提交次数', cellClassName: styles.metadata, visibility: 'wide',
    render: row => [row.acceptedCount ?? '—', row.submissionCount ?? '—'].join(' / '),
  },
  {
    id: 'status', header: '状态', cellClassName: styles.metadata,
    render: row => <StatusBadge tone={row.isEnabled ? 'success' : 'neutral'}>{row.isEnabled ? '已启用' : '未启用'}</StatusBadge>,
  },
]

export function AdminExercisesPage() {
  const query = useQuestionQuery()
  const list = useAdminListNavigation('exercises', query.getSearch)
  const { params, page, pageSize } = query
  const edit = params.get('edit')
  const [feedback, setFeedback] = useState('')
  const filters = {
    category: params.get('category') ?? '',
    difficulty: params.get('difficulty') ?? '',
    tag: params.get('tag') ?? '',
  }
  const request = useAdminExercises(params.get('q') ?? '', page, pageSize, filters)
  const data = request.data
  const actualPage = data && Math.min(data.page, Math.max(1, Math.ceil(data.total / pageSize)))
  usePageCorrection(query, actualPage)
  useVNextPageTitle(edit ? '练习题设置' : '练习题库')

  const showEditor = (id: number | 'new') => {
    const search = patchQuery(params, { edit: id, section: null }, false).toString()
    list.open({ search }, id)
    window.scrollTo({ top: 0 })
  }
  if (edit === 'new' || (Number.isSafeInteger(Number(edit)) && Number(edit) > 0)) {
    return <ExerciseEditor key={edit} id={edit === 'new' ? null : Number(edit)}
      listSearch={patchQuery(params, { edit: null, section: null }, false).toString()}
      onSaved={() => {
        setFeedback('练习题已保存。')
        void request.mutate()
      }} />
  }

  return (
    <QuestionBank title="练习题库" query={query} searchLabel="搜索练习题" placeholder="搜索题名或知识点"
      points={exerciseKnowledge(data)}
      actions={<ActionButton icon={<Plus size={16} />} tone="primary" onClick={() => {
        setFeedback('')
        showEditor('new')
      }}>创建练习题</ActionButton>}
      filters={[
        { key: 'category', label: '分类', options: challengeCategoryOptions },
        { key: 'difficulty', label: '难度', options: difficultyOptions },
      ]}
      error={request.error} ready={Boolean(data)} refreshing={request.isValidating} refresh={request.mutate}>
      {feedback && <InlineFeedback tone="success">{feedback}</InlineFeedback>}
      {data && <QuestionTable caption="公共练习题管理列表" rows={data.items} columns={columns}
        query={query} page={actualPage ?? page} total={data.total}
        rowRef={row => list.rowRef(row.id)}
        edit={row => { setFeedback(''); showEditor(row.id) }}
        deletionNote="删除会同时清理该题目的实例、提交记录和独立附件。"
        remove={async id => {
          await exerciseAdminApi.remove(id)
          setFeedback('练习题已删除。')
          void request.mutate()
        }} />}
    </QuestionBank>
  )
}
