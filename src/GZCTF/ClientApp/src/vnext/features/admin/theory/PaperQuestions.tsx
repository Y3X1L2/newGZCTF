import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { TheoryPaperEditModel, TheoryPaperQuestionEditModel as Question } from '@Api'
import { ActionButton, DataState, DataTable, IconButton, NumericField, ToolbarGroup } from '../../../shared'
import { reorderTheoryPaperQuestions, validTheoryScore } from '../../theory/paperModel'
import { theoryQuestionTypeLabel } from '../../theory/questionModel'
import { TheoryQuestionDialog } from '../../theory/admin/TheoryQuestionDialog'
import { ReorderButtons } from '../shared/TableActions'
import { TableIdentity } from '../shared/TableIdentity'
import layout from '../shared/EditorLayout.module.css'
import styles from './AdminTheoryPaperPage.module.css'

export function PaperQuestions({ questions, onChange, disabled }: {
  questions: Question[]
  onChange: (next: Question[]) => void
  disabled: boolean
}) {
  const [detail, setDetail] = useState<(Question & { index: number }) | null>(null)
  const [score, setScore] = useState('5')
  return (
    <div className={layout.stack}>
      <DataTable caption="已选题目" rows={questions.map((q, index) => ({ ...q, index }))}
        onRowClick={disabled ? undefined : setDetail}
        rowKey={q => q.sourceQuestionId ?? q.id ?? q.index}
        emptyTitle="尚未加入题目" emptyDescription="从理论题库选择题目或按条件随机抽取。"
        columns={[
          { id: 'order', header: '序号', width: 'compact', visibility: 'tablet', render: q => q.index + 1 },
          { id: 'title', header: '题目', render: q => <TableIdentity title={q.title} detail={q.content || q.bankName || undefined} /> },
          { id: 'type', header: '题型', width: 'compact', visibility: 'tablet', render: q => theoryQuestionTypeLabel(q.type) },
          { id: 'score', header: '分值', width: 'compact', render: q => (
            <div className={styles.number}>
              <NumericField label={'第 ' + (q.index + 1) + ' 题分值'} hideLabel value={q.score || ''} disabled={disabled}
                onValueChange={value => onChange(questions.map((row, i) => q.index === i ? { ...row, score: Number(value) } : row))} />
            </div>
          ) },
          { id: 'actions', header: '操作', width: 'compact', align: 'right', render: q => (
            <ToolbarGroup inline>
              <ReorderButtons name={q.title} index={q.index} count={questions.length} disabled={disabled}
                onMove={direction => onChange(reorderTheoryPaperQuestions(questions, q.index, direction))} />
              <IconButton label={'移除 ' + q.title} size="sm" tone="ghost" disabled={disabled}
                onClick={() => onChange(questions.filter((_, i) => i !== q.index))}><Trash2 size={15} /></IconButton>
            </ToolbarGroup>
          ) },
        ]} />
      {detail !== null && <TheoryQuestionDialog open inPaper loading={disabled}
        question={detail} onClose={() => setDetail(null)}
        onSave={async patch => {
          onChange(questions.map((row, index) => index === detail.index ? { ...row, ...patch } : row))
          setDetail(null)
        }} />}
      {questions.length > 0 && <ToolbarGroup>
        <span>统一分值</span>
        <div className={styles.number}><NumericField label="统一分值" hideLabel value={score} onValueChange={setScore} /></div>
        <ActionButton disabled={disabled || !validTheoryScore(Number(score))} size="field"
          onClick={() => onChange(questions.map(q => ({ ...q, score: Number(score) })))}>应用全部</ActionButton>
      </ToolbarGroup>}
    </div>
  )
}

export function PaperPreview({ paper }: { paper: TheoryPaperEditModel }) {
  return <article className={styles.preview}>
    <h2>{paper.title}</h2>
    {paper.description && <p>{paper.description}</p>}
    {!paper.questions?.length && <DataState title="试卷尚无题目" />}
    {paper.questions?.map((q, i) => (
      <section key={i}>
        <strong>{i + 1}．{q.title}</strong>　<span className={layout.note}>{theoryQuestionTypeLabel(q.type)} · {q.score} 分</span>
        {q.content && <p>{q.content}</p>}
        <ol type="A">{q.options?.map((option, j) => <li key={j}>{option}</li>)}</ol>
      </section>
    ))}
  </article>
}
