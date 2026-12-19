import { TableIdentity } from '../shared/TableIdentity'
import { useEffect, useMemo, useState } from 'react'
import { TheoryQuestionBankItemModel } from '@Api'
import { FileField, PopoverField, TextAreaField, TextField } from '../../../shared/FormControls'
import { ActionButton, InlineFeedback, VNextDialog } from '../../../shared/Interaction'
import {
  buildTheoryQuestionImportPlan,
  DEFAULT_THEORY_BANK,
  inspectTheoryQuestionJson,
  TheoryImportDuplicateStrategy,
  theoryQuestionTypeLabel,
} from '../../theory/questionModel'
import type { TheoryCommands } from './useTheoryAdmin'
import { DataTable } from '../../../shared'
import layout from '../shared/EditorLayout.module.css'

const strategyLabels: Record<TheoryImportDuplicateStrategy, string> = {
  skip: '跳过重复题目',
  overwrite: '覆盖已有题目',
  copy: '全部新增为副本',
}

export function TheoryQuestionImportDialog({
  commands,
  existing,
  onClose,
  onCompleted,
  onRefresh,
  open,
}: {
  commands: TheoryCommands
  existing: TheoryQuestionBankItemModel[]
  onClose: () => void
  onCompleted: (message: string) => void
  onRefresh: () => Promise<unknown>
  open: boolean
}) {
  const [jsonText, setJsonText] = useState('')
  const [defaultBank, setDefaultBank] = useState(DEFAULT_THEORY_BANK)
  const [strategy, setStrategy] = useState<TheoryImportDuplicateStrategy>('skip')
  const [parsed, setParsed] = useState<ReturnType<typeof inspectTheoryQuestionJson> | null>(null)
  const [reading, setReading] = useState(false)
  const [running, setRunning] = useState(false)
  const [completed, setCompleted] = useState(0)
  const [feedback, setFeedback] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setJsonText('')
    setDefaultBank(DEFAULT_THEORY_BANK)
    setStrategy('skip')
    setParsed(null)
    setRunning(false)
    setCompleted(0)
    setFeedback(null)
  }, [open])

  const plan = useMemo(
    () => parsed && !parsed.issues.length
      ? buildTheoryQuestionImportPlan(parsed.questions, existing, strategy)
      : null,
    [existing, parsed, strategy]
  )
  const actionable = plan?.items.filter((item) => item.action !== 'skip') ?? []

  const parse = () => {
    const inspection = inspectTheoryQuestionJson(jsonText, defaultBank.trim() || DEFAULT_THEORY_BANK)
    setParsed(inspection)
    setCompleted(0)
    setFeedback(inspection.issues.length ? `发现 ${inspection.issues.length} 项格式错误，修复后才能导入。` : null)
  }

  const runImport = async () => {
    if (!plan || !actionable.length || running) return
    setRunning(true)
    setCompleted(0)
    setFeedback(null)
    let applied = 0
    try {
      for (const item of actionable) {
        if (item.action === 'update' && item.existingId) {
          await commands.updateQuestion(item.existingId, item.question)
        } else {
          await commands.createQuestion(item.question)
        }
        applied += 1
        setCompleted(applied)
      }
      onCompleted(`题库导入完成：新增 ${plan.createCount}，覆盖 ${plan.updateCount}，跳过 ${plan.skipCount}。`)
      onClose()
    } catch {
      await onRefresh()
      setFeedback(`导入在第 ${applied + 1} 个写入操作失败。已完成 ${applied}/${actionable.length}，成功记录不会自动回滚。`)
    } finally {
      setRunning(false)
    }
  }

  return (
    <VNextDialog
      closeDisabled={running || reading}
      footer={
        <>
          <ActionButton disabled={running || reading} onClick={onClose} type="button">取消</ActionButton>
          {plan && <ActionButton disabled={running} onClick={() => setParsed(null)}>返回修改</ActionButton>}
          {!plan ? (
            <ActionButton disabled={reading || !jsonText.trim()} onClick={parse} tone="primary" type="button">解析预览</ActionButton>
          ) : (
            <ActionButton disabled={running || !actionable.length} onClick={() => runImport()} tone="primary" type="button">
              {running ? `正在写入 ${completed}/${actionable.length}` : `执行 ${actionable.length} 个写入`}
            </ActionButton>
          )}
        </>
      }
      onClose={() => { if (!running) onClose() }}
      open={open}
      title="JSON 批量导入"
      wide
    >
      <div className={layout.stack} inert={running || reading}>
        {feedback ? <InlineFeedback tone="danger">{feedback}</InlineFeedback> : null}
        {plan ? (
          <>
            <strong>新增 {plan.createCount} · 覆盖 {plan.updateCount} · 跳过 {plan.skipCount}</strong>
            <span>导入中断时，已成功写入的记录会保留。</span>
            <DataTable caption="导入预览" rows={plan.items.slice(0, 20)} rowKey={row => row.index}
              columns={[
                { id: 'title', header: '题目', render: row => <TableIdentity title={row.question.title}
                  detail={theoryQuestionTypeLabel(row.question.type) + ' · ' + row.question.bankName} /> },
                { id: 'action', header: '处理方式', width: 'compact',
                  render: row => ({ create: '新增', update: '覆盖', skip: '跳过' })[row.action] },
              ]} />
            {plan.items.length > 20 && <small>预览前 20 条，统计包含全部记录。</small>}
          </>
        ) : (
          <>
            <div className={layout.pair}>
              <TextField label="默认题库名称" maxLength={128} onValueChange={setDefaultBank} value={defaultBank} />
              <PopoverField label="重复题目策略" onChange={value => setStrategy(value as TheoryImportDuplicateStrategy)}
                options={Object.entries(strategyLabels).map(([value, label]) => ({ value, label }))} value={strategy} />
            </div>
            <FileField accept="application/json,.json" label="选择 JSON 文件" hint="最大 2 MB，也可以直接粘贴文本。"
              onChange={async file => {
                if (!file) return
                setParsed(null)
                setJsonText('')
                if (file.size > 2 * 1024 * 1024) {
                  setFeedback('JSON 文件不能超过 2 MB。')
                  return
                }
                setReading(true)
                try {
                  setJsonText(await file.text())
                  setFeedback(null)
                } catch {
                  setFeedback('文件无法读取，请重新选择。')
                } finally {
                  setReading(false)
                }
              }} />
            <TextAreaField label="题库 JSON" rows={10} value={jsonText}
              onValueChange={value => { setJsonText(value); setParsed(null); setFeedback(null) }}
              placeholder='{"questions":[{"type":"SingleChoice","title":"题干","options":["A","B"],"answerIndexes":[0]}]}' />
            {parsed?.issues.slice(0, 20).map((issue, index) => (
              <span key={index}>{issue.index === null ? '文件' : '第 ' + (issue.index + 1) + ' 题'} · {issue.message}</span>
            ))}
            {parsed && parsed.issues.length > 20 && <small>仅显示前 20 条错误。</small>}
          </>
        )}
      </div>
    </VNextDialog>
  )
}
