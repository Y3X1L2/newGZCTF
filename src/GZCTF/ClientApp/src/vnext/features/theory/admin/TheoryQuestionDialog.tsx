import { Plus, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { TheoryQuestionEditModel, TheoryQuestionType } from '@Api'
import { ChoiceControl, PopoverField, TextAreaField, TextField } from '../../../shared/FormControls'
import { ActionButton, InlineFeedback, VNextDialog } from '../../../shared/Interaction'
import {
  DEFAULT_THEORY_BANK,
  emptyTheoryQuestion,
  normalizeTheoryQuestion,
  theoryTypeOptions,
  validateTheoryQuestion,
} from '../questionModel'
import { IconButton } from '../../../shared/Toolbar'
import { errorMessage } from '../../../shared/errors'
import styles from './TheoryQuestionDialog.module.css'

export function TheoryQuestionDialog({
  open,
  inPaper = false,
  question,
  loading,
  onClose,
  onSave,
}: {
  open: boolean
  inPaper?: boolean
  question: TheoryQuestionEditModel | null
  loading: boolean
  onClose: () => void
  onSave: (question: TheoryQuestionEditModel) => Promise<void>
}) {
  const answerGroup = useId()
  const [draft, setDraft] = useState<TheoryQuestionEditModel>(emptyTheoryQuestion)
  const [choiceOptions, setChoiceOptions] = useState<string[]>([])
  const [tagsText, setTagsText] = useState('')
  const [feedback, setFeedback] = useState<string | null>(null)

  const updateDraftField = <Key extends keyof TheoryQuestionEditModel>(
    field: Key,
    value: TheoryQuestionEditModel[Key]
  ) => {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  useEffect(() => {
    if (!open) return
    const normalized = normalizeTheoryQuestion(question ?? emptyTheoryQuestion())
    setDraft(question ? normalized : { ...normalized, options: ['', ''], answerIndexes: [] })
    setChoiceOptions([])
    setTagsText((normalized.tags ?? []).join('、'))
    setFeedback(null)
  }, [open, question])

  const options = draft.options ?? []
  const answers = new Set(draft.answerIndexes ?? [])
  const multiple = draft.type === TheoryQuestionType.MultipleChoice
  const trueFalse = draft.type === TheoryQuestionType.TrueFalse

  const setType = (type: TheoryQuestionType) => {
    if (type === draft.type) return
    if (type === TheoryQuestionType.TrueFalse) setChoiceOptions(options)
    const nextOptions = trueFalse ? (choiceOptions.length ? choiceOptions : ['', '']) : options
    setDraft({
      ...draft, type,
      options: type === TheoryQuestionType.TrueFalse ? ['正确', '错误'] : nextOptions,
      answerIndexes: trueFalse || type === TheoryQuestionType.TrueFalse ? [] : [...answers].slice(0, 1),
    })
    setFeedback(null)
  }

  const toggleAnswer = (index: number, checked: boolean) => {
    if (!multiple) setDraft((current) => ({ ...current, answerIndexes: [index] }))
    else
      setDraft((current) => ({
        ...current,
        answerIndexes: checked
          ? [...(current.answerIndexes ?? []), index]
          : (current.answerIndexes ?? []).filter((value) => value !== index),
      }))
  }

  const save = async () => {
    if (!trueFalse && (options.length < 2 || options.some(value => !value.trim()))) {
      setFeedback('请填写所有选项，或移除多余的空选项。')
      return
    }
    const payload = normalizeTheoryQuestion({
      ...draft,
      tags: tagsText
        .split(/[，,、]/)
        .map((tag) => tag.trim())
        .filter(Boolean),
    })
    const issues = validateTheoryQuestion(payload)
    if (issues.length) {
      setFeedback(issues.join(' '))
      return
    }
    setFeedback(null)
    try {
      await onSave(payload)
    } catch (error) {
      setFeedback(errorMessage(error, '理论题目保存失败。'))
    }
  }

  return (
    <VNextDialog
      closeDisabled={loading}
      footer={
        <>
          <ActionButton disabled={loading} onClick={onClose} type="button">
            取消
          </ActionButton>
          <ActionButton disabled={loading} onClick={() => save()} tone="primary" type="button">
            {loading ? '正在保存' : inPaper ? '应用到试卷' : '保存题目'}
          </ActionButton>
        </>
      }
      onClose={() => {
        if (!loading) onClose()
      }}
      open={open}
      title={inPaper ? '试卷题目详情' : question ? '编辑理论题目' : '新建理论题目'}
      wide
    >
      <div className={styles.questionForm} inert={loading}>
        {inPaper && <InlineFeedback>修改仅应用于当前试卷，不会更改题库原题。</InlineFeedback>}
        {feedback ? <InlineFeedback tone="danger">{feedback}</InlineFeedback> : null}
        <div className={styles.formColumns}>
          <TextField
            label="题库名称"
            maxLength={128}
            onValueChange={(value) => updateDraftField('bankName', value)}
            value={draft.bankName ?? DEFAULT_THEORY_BANK}
          />
          <PopoverField label="题型" onChange={value => setType(value as TheoryQuestionType)}
            value={draft.type ?? TheoryQuestionType.SingleChoice} options={theoryTypeOptions} />
        </div>
        <TextAreaField
          label="题干"
          rows={2}
          onValueChange={(value) => updateDraftField('title', value)}
          required
          value={draft.title}
        />
        <div className={styles.optionEditor}>
          <header className={styles.optionHead}>
            <strong>选项与正确答案</strong>
            {!trueFalse ? (
              <ActionButton
                icon={<Plus size={15} />}
                onClick={() =>
                  setDraft((current) => ({
                    ...current,
                    options: [...(current.options ?? []), ''],
                  }))
                }
                type="button"
              >
                添加选项
              </ActionButton>
            ) : null}
          </header>
          {multiple && <span className={styles.hint}>多选题需选中全部正确答案且无错选才得分。</span>}
          {options.map((option, index) => (
            <div className={styles.optionRow} key={index}>
              <ChoiceControl
                aria-label={`选项 ${index + 1} 为正确答案`}
                checked={answers.has(index)}
                name={multiple ? undefined : answerGroup}
                onChange={(event) => toggleAnswer(index, event.currentTarget.checked)}
                type={multiple ? 'checkbox' : 'radio'}
              />
              <span className={styles.letter}>{String.fromCharCode(65 + index)}</span>
              <TextField label={'选项 ' + (index + 1)} hideLabel disabled={trueFalse}
                onValueChange={value => updateDraftField('options', options.map((item, i) => i === index ? value : item))}
                value={option} />
              {!trueFalse && options.length > 2 && (
                <IconButton label={'删除选项 ' + (index + 1)} size="sm" tone="ghost" onClick={() => setDraft({
                  ...draft,
                  options: options.filter((_, i) => i !== index),
                  answerIndexes: [...answers].filter(i => i !== index).map(i => i > index ? i - 1 : i),
                })}><X size={16} /></IconButton>
              )}
            </div>
          ))}
        </div>
        <TextAreaField
          label="说明或解析"
          onValueChange={(value) => updateDraftField('content', value)}
          rows={3}
          value={draft.content}
        />
        <TextField hint="使用逗号或顿号分隔。" label="标签" onValueChange={setTagsText} value={tagsText} />
      </div>
    </VNextDialog>
  )
}
