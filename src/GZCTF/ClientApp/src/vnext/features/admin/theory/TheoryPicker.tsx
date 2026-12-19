import { TableIdentity } from '../shared/TableIdentity'
import { Dice5 } from 'lucide-react'
import { useState } from 'react'
import type { TheoryPaperQuestionEditModel as Question } from '@Api'
import {
  ActionButton, ChoiceControl, DataState, DataTable, FilterBar, InlineFeedback, KnowledgeSearch, NumericField,
  PaginationBar, PopoverSelect, VNextDrawer,
} from '../../../shared'
import { theoryQuestionTypeLabel, theoryTypeOptions } from '../../theory/questionModel'
import { selectRandomTheoryQuestions, theoryPaperQuestionFromBank, validTheoryScore } from '../../theory/paperModel'
import { THEORY_LIMIT } from '../api'
import { localPage } from '../shared/useAdminQueryState'
import layout from '../shared/EditorLayout.module.css'
import styles from './AdminTheoryPaperPage.module.css'
import { useTheoryQuestions } from './useTheoryAdmin'
import { useTheoryPool } from './useTheoryPool'

function toggle<T>(set: Set<T>, value: T) {
  const next = new Set(set)
  if (next.has(value)) next.delete(value)
  else next.add(value)
  return next
}

const pageSize = 20

type PickerProps = {
  questions: Question[]
  onClose: () => void
  onAdd: (rows: Question[]) => void
}

export function TheoryPicker(props: PickerProps) {
  const request = useTheoryQuestions()
  return <QuestionPicker {...props} request={request} />
}

export function QuestionPicker({ questions, onClose, onAdd, request }: PickerProps & {
  request: ReturnType<typeof useTheoryQuestions>
}) {
  const [selected, setSelected] = useState(new Set<number>())
  const [bank, setBank] = useState<Set<string> | null>(null)
  const [type, setType] = useState('')
  const [tag, setTag] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [count, setCount] = useState('1')
  const [score, setScore] = useState('5')
  const { banks, points, filtered } = useTheoryPool(request.data, query, type, bank, tag)
  const selectedBanks = bank ?? new Set<string>()
  const used = new Set(questions.map(row => row.sourceQuestionId))
  const pool = filtered.filter(item => item.id && !used.has(item.id) && !selected.has(item.id))
  const choices = request.data?.filter(q => q.id && selected.has(q.id) && !used.has(q.id)) ?? []
  const current = localPage(filtered, page, pageSize)

  return (
    <VNextDrawer title="从题库选题" open onClose={onClose} footer={
      <>
        <ActionButton onClick={onClose}>取消</ActionButton>
        <ActionButton disabled={!choices.length || !validTheoryScore(Number(score))} tone="primary"
          onClick={() => onAdd(choices.map(row => theoryPaperQuestionFromBank(row, Number(score))))}>
          加入选中题目（{choices.length}）
        </ActionButton>
      </>
    }>
      {request.error ? <DataState title="题库读取失败" error={request.error} action={<ActionButton onClick={() => request.mutate()}>重试</ActionButton>} /> :
        <div className={layout.stack}>
          {request.data && request.data.length >= THEORY_LIMIT && <InlineFeedback>仅在前 {THEORY_LIMIT} 题中选题。</InlineFeedback>}
          <FilterBar layout="search">
            <KnowledgeSearch label="搜索理论题目" placeholder="搜索题目、编号或知识点" query={query}
              selected={tag} options={points} loading={request.isLoading} shape="rounded"
              onSearch={q => { setQuery(q); setPage(1) }} onClear={() => { setTag(''); setPage(1) }}
              onSelect={name => { setTag(name); setQuery(''); setPage(1) }} />
            <PopoverSelect label="筛选题型" value={type} shape="rounded"
              options={[{ value: '', label: '全部题型' }, ...theoryTypeOptions]}
              onChange={value => { setType(value); setPage(1) }} />
            <PopoverSelect label="筛选题库" shape="rounded"
              value={bank ?? new Set([''])}
              triggerLabel={!bank ? '全部题库' : bank.size === 1 ? [...bank][0] : '已选 ' + bank.size + ' 个题库'}
              options={[{ value: '', label: '全部题库' }, ...banks]}
              onChange={value => {
                const next = toggle(selectedBanks, value)
                setBank(!value || !next.size || next.size === banks.length ? null : next)
                setPage(1)
              }} />
          </FilterBar>
          <div className={styles.tools}>
            <div className={styles.number}><NumericField label="每题分值" value={score} onValueChange={setScore} /></div>
            <div className={styles.number}><NumericField label="随机数量" value={count} onValueChange={setCount} /></div>
            <ActionButton size="field" icon={<Dice5 size={16} />} disabled={!Number(count) || Number(count) > pool.length}
              onClick={() => setSelected(new Set([...selected, ...selectRandomTheoryQuestions(pool, Number(count)).map(q => q.id!)]))}>
              随机勾选
            </ActionButton>
            {!!selected.size && <ActionButton size="field" tone="ghost" onClick={() => setSelected(new Set())}>清空勾选</ActionButton>}
          </div>
          <DataTable caption="理论题库选题" rowKey={q => q.id ?? q.title}
            rows={current.rows}
            emptyTitle={request.isLoading ? '正在读取题库' : '没有匹配题目'}
            columns={[
              { id: 'pick', header: '选择', width: 'compact', render: q => used.has(q.id) ? '已加入' :
                <ChoiceControl aria-label={'选择 ' + q.title} disabled={!q.id} checked={!!q.id && selected.has(q.id)}
                  onChange={() => q.id && setSelected(toggle(selected, q.id))} /> },
              { id: 'name', header: '题目', render: q => <TableIdentity title={q.title} detail={q.content} /> },
              { id: 'type', header: '题型', width: 'compact', render: q => theoryQuestionTypeLabel(q.type) },
            ]} />
          <PaginationBar page={current.page} pageCount={current.pageCount} onPageChange={setPage} />
        </div>}
    </VNextDrawer>
  )
}
