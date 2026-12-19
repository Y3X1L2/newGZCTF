import { TableIdentity } from '../shared/TableIdentity'
import { bankOf, useTheoryPool } from './useTheoryPool'
import { FileUp, Plus } from 'lucide-react'
import { useState } from 'react'
import { TheoryQuestionType, type TheoryQuestionBankItemModel, type TheoryQuestionEditModel } from '@Api'
import { ActionButton, InlineFeedback, type DataColumn } from '../../../shared'
import { TheoryQuestionDialog } from '../../theory/admin/TheoryQuestionDialog'
import { theoryAnswerLabel, theoryQuestionTypeLabel, theoryTypeOptions } from '../../theory/questionModel'
import { THEORY_LIMIT } from '../api'
import { QuestionBank, QuestionTable } from '../questions/QuestionBank'
import styles from '../questions/QuestionBank.module.css'
import { useQuestionQuery } from '../questions/useQuestionQuery'
import { useAdminLocalPage } from '../shared/useAdminQueryState'
import { formatAdminDate } from '../shared/adminFormat'
import { TheoryQuestionImportDialog } from './TheoryQuestionImportDialog'
import type { TheoryCommands, useTheoryQuestions } from './useTheoryAdmin'

type Question = TheoryQuestionBankItemModel
function answerSummary(item: Question) {
  const answer = theoryAnswerLabel(item)
  if (!answer) return '未配置'
  if (item.type === TheoryQuestionType.TrueFalse) return answer
  const letters = item.answerIndexes?.map(i => String.fromCharCode(65 + i)).join('、')
  return <span title={answer}>{letters}</span>
}

const columns: DataColumn<Question>[] = [
  {
    id: 'question', header: '题目', cellClassName: styles.titleColumn,
    render: item => <TableIdentity title={item.title} detail={['#' + item.id, item.content].filter(Boolean).join(' · ')} />,
  },
  { id: 'type', header: '题型', cellClassName: styles.metadata, render: item => theoryQuestionTypeLabel(item.type) },
  {
    id: 'bank', header: '题库与标签', cellClassName: styles.bankColumn, visibility: 'tablet',
    render: item => <TableIdentity title={bankOf(item)} detail={item.tags?.join(' · ')} />,
  },
  { id: 'answer', header: '正确答案', visibility: 'desktop', cellClassName: styles.metadata, render: answerSummary },
  {
    id: 'updated', header: '更新时间', visibility: 'wide', cellClassName: styles.metadata,
    render: item => formatAdminDate(item.updatedAt ?? item.createdAt, false),
  },
]

export function TheoryBankPanel({ request, commands, embedded = false }: {
  request: ReturnType<typeof useTheoryQuestions>
  commands: TheoryCommands
  embedded?: boolean
}) {
  const { data: questions } = request
  const query = useQuestionQuery()
  const { params, pageSize } = query
  const [editor, setEditor] = useState<Question | 'new' | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const type = params.get('type')
  const bank = params.get('bank')
  const tag = params.get('tag')
  const { banks, points, filtered } = useTheoryPool(questions, params.get('q') ?? '', type, bank, tag)
  const { page, rows } = useAdminLocalPage(questions && filtered, query, pageSize)

  function completed(message: string) {
    setFeedback(message)
    void request.mutate()
  }

  async function save(draft: TheoryQuestionEditModel) {
    if (!editor) return
    setSaving(true)
    try {
      if (editor === 'new') await commands.createQuestion(draft)
      else if (editor.id) await commands.updateQuestion(editor.id, draft)
      else throw new Error('缺少题目编号，无法更新。')
      completed(editor === 'new' ? '理论题目已创建。' : '理论题目已更新。')
      setEditor(null)
    } finally {
      setSaving(false)
    }
  }

  return (
    <QuestionBank embedded={embedded} title={embedded ? '课程理论题' : '理论题库'} query={query} searchLabel="搜索理论题目" placeholder="搜索题目、编号或知识点"
      points={points}
      actions={
        <>
          <ActionButton icon={<FileUp size={16} />} disabled={!questions || Boolean(request.error)}
            onClick={() => setImportOpen(true)}>JSON 导入</ActionButton>
          <ActionButton disabled={!questions} icon={<Plus size={16} />} tone="primary" onClick={() => setEditor('new')}>新建题目</ActionButton>
        </>
      }
      filters={[
        { key: 'type', label: '题型', options: theoryTypeOptions },
        { key: 'bank', label: '题库', options: banks },
      ]}
      ready={Boolean(questions)} error={request.error} refreshing={request.isValidating} refresh={request.mutate}>
      {feedback && <InlineFeedback tone="success">{feedback}</InlineFeedback>}
      {questions && questions.length >= THEORY_LIMIT &&
        <InlineFeedback>仅在已加载的 {THEORY_LIMIT} 道题目中筛选和检查导入重复项。</InlineFeedback>}
      <QuestionTable caption="理论题库管理列表" columns={columns} edit={setEditor}
        rows={rows} query={query} page={page}
        total={filtered.length} confirmTitle deletionNote={embedded ? '已被章节测验引用的题目可能无法删除。' : '删除共享题目不会修改已有试卷中的快照。'}
        remove={async id => {
          await commands.removeQuestion(id)
          completed('理论题目已删除。')
        }} />
      <TheoryQuestionDialog loading={saving} onClose={() => setEditor(null)} onSave={save}
        open={Boolean(editor)} question={editor === 'new' ? null : editor} />
      <TheoryQuestionImportDialog commands={commands} existing={questions ?? []} onClose={() => setImportOpen(false)}
        onCompleted={completed} onRefresh={request.mutate} open={importOpen} />
    </QuestionBank>
  )
}
