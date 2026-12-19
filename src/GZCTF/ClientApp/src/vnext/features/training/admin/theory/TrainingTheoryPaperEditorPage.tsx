import { Plus, Save, Send } from 'lucide-react'
import { useState } from 'react'
import type { TrainingCourseChapterTheoryPaperEditModel as Paper } from '@Api'
import {
  ActionButton,
  DataState,
  EditorActionBar,
  InlineFeedback,
  NumericField,
  StatusBadge,
  TextAreaField,
  TextField,
  ToggleField,
  ToolbarGroup,
  VNextConfirmDialog,
} from '../../../../shared'
import { errorMessage } from '../../../../shared/errors'
import layout from '../../../admin/shared/EditorLayout.module.css'
import { useUnsavedChangesWarning } from '../../../admin/shared/useUnsavedChangesWarning'
import { PaperQuestions } from '../../../admin/theory/PaperQuestions'
import { QuestionPicker } from '../../../admin/theory/TheoryPicker'
import { normalizedTheoryPaper, theoryPaperTotalScore, validateTheoryPaper } from '../../../theory/paperModel'
import { trainingAdminApi, useCourseQuestions, useTrainingAdminTheoryPaper } from '../../api/trainingAdminApi'

export function ChapterQuiz({
  courseId,
  chapterId,
  title,
  refresh,
}: {
  courseId: number
  chapterId: number
  title: string
  refresh: () => Promise<unknown>
}) {
  const request = useTrainingAdminTheoryPaper(courseId, chapterId, true)
  const [edited, setEdited] = useState<Paper | null>(null)
  const [picker, setPicker] = useState(false)
  const pool = useCourseQuestions(courseId, picker)
  const [saving, setSaving] = useState(false)
  const [confirm, setConfirm] = useState<'publish' | 'withdraw' | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  useUnsavedChangesWarning(Boolean(edited))

  const paper = request.data
  if (!paper)
    return request.error ? (
      <DataState
        title="无法打开课后测验"
        error={request.error}
        action={<ActionButton onClick={() => void request.mutate()}>重试</ActionButton>}
      />
    ) : (
      <DataState loading title="正在读取测验" />
    )

  const draft = edited ?? {
    ...paper,
    title: paper.title || title + ' · 课后测验',
    passRate: paper.passRate ?? 60,
    questions: [...(paper.questions ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
  }
  const questions = draft.questions ?? []
  function update(patch: Partial<Paper>) {
    setEdited({ ...draft, ...patch })
    setFeedback(null)
  }
  function setQuestions(rows: NonNullable<Paper['questions']>) {
    update({ questions: rows.map((row, index) => ({ ...row, order: index + 1 })) })
  }
  async function save(isPublished: boolean) {
    const passRate = draft.passRate ?? 60
    const issue = validateTheoryPaper(draft)[0] || (passRate < 1 || passRate > 100 ? '通过线应在 1 到 100 之间。' : '')
    setConfirm(null)
    if (issue) {
      setFeedback({ tone: 'danger', message: issue })
      return false
    }
    setSaving(true)
    try {
      const saved = await trainingAdminApi.saveTheoryPaper(courseId, chapterId, {
        ...normalizedTheoryPaper(draft),
        passRate,
        isPublished,
        allowRetake: draft.allowRetake ?? false,
        showCorrectAnswerAfterSubmit: draft.showCorrectAnswerAfterSubmit ?? true,
      })
      await request.mutate(saved, { revalidate: false })
      setEdited(null)
      setFeedback({ tone: 'success', message: isPublished ? '测验已发放。' : '草稿已保存。' })
      void refresh()
      return true
    } catch (error) {
      setFeedback({ tone: 'danger', message: errorMessage(error, '测验保存失败。') })
      return false
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={layout.stack}>
      <div className={layout.heading}>
        <ToolbarGroup>
          <StatusBadge tone={paper.isPublished ? 'success' : 'neutral'}>
            {paper.isPublished ? '已发放' : '草稿'}
          </StatusBadge>
          {questions.length} 题 · {theoryPaperTotalScore(draft)} 分
        </ToolbarGroup>
        <ActionButton disabled={saving} icon={<Plus size={16} />} onClick={() => setPicker(true)}>
          从课程题库选题
        </ActionButton>
      </div>
      <PaperQuestions questions={questions} disabled={saving} onChange={setQuestions} />
      <div className={layout.pair}>
        <TextField label="测验名称" required value={draft.title} onValueChange={(title) => update({ title })} />
        <NumericField
          label="通过线（%）"
          value={draft.passRate || ''}
          onValueChange={(v) => update({ passRate: Number(v) })}
        />
      </div>
      <TextAreaField
        label="测验说明"
        rows={3}
        value={draft.description ?? ''}
        onValueChange={(description) => update({ description })}
      />
      <ToggleField
        label="允许重做"
        checked={draft.allowRetake ?? false}
        onChange={(allowRetake) => update({ allowRetake })}
      />
      <ToggleField
        label="提交后显示答案"
        checked={draft.showCorrectAnswerAfterSubmit ?? true}
        onChange={(showCorrectAnswerAfterSubmit) => update({ showCorrectAnswerAfterSubmit })}
      />
      {feedback && <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback>}
      <EditorActionBar status={edited ? '有未保存修改' : null}>
        <ActionButton
          disabled={saving}
          icon={<Save size={16} />}
          onClick={() => (paper.isPublished ? setConfirm('withdraw') : save(false))}
        >
          保存草稿
        </ActionButton>
        <ActionButton
          disabled={saving || !questions.length}
          icon={<Send size={16} />}
          tone="primary"
          onClick={() => setConfirm('publish')}
        >
          保存并发放
        </ActionButton>
      </EditorActionBar>
      {picker && (
        <QuestionPicker
          request={pool}
          questions={questions}
          onClose={() => setPicker(false)}
          onAdd={(rows) => {
            setQuestions([...questions, ...rows])
            setPicker(false)
          }}
        />
      )}
      <VNextConfirmDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        onConfirm={() => save(confirm === 'publish')}
        title={confirm === 'publish' ? '发放测验？' : '撤下测验并保存草稿？'}
        message={confirm === 'publish' ? draft.title : '学员将无法继续访问这份测验。'}
        tone={confirm === 'publish' ? 'primary' : 'danger'}
        confirmLabel={confirm === 'publish' ? '确认发放' : '撤下并保存'}
      />
    </div>
  )
}
