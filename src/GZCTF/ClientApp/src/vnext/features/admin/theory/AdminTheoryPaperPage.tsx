import { Plus, Save, Send } from 'lucide-react'
import { useState } from 'react'
import { useOutletContext } from 'react-router'
import type { TheoryPaperEditModel, TheoryPaperQuestionEditModel } from '@Api'
import { ActionButton, DataState, PageShell, InlineFeedback, TextAreaField, TextField, ToolbarGroup, VNextConfirmDialog } from '../../../shared'
import { errorMessage } from '../../../shared/errors'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { normalizedTheoryPaper, theoryPaperDraft, theoryPaperTotalScore, validateTheoryPaper } from '../../theory/paperModel'
import { theoryAdminApi } from '../api'
import type { GameAdminOutletContext } from '../games/GameAdminShell'
import { GameReadError } from '../games/GameReadError'
import { hasGameSection } from '../games/gameSections'
import { AdminEditorActionBar, AdminPageHeader, StatusBadge } from '../shared/AdminWorkbench'
import { AdminSections, useAdminSection } from '../shared/AdminSections'
import layout from '../shared/EditorLayout.module.css'
import { useUnsavedChangesWarning } from '../shared/useUnsavedChangesWarning'
import { PaperQuestions, PaperPreview } from './PaperQuestions'
import { TheoryPicker } from './TheoryPicker'
import { useTheoryPaper } from './useTheoryAdmin'

const tabs = [
  { id: 'paper', label: '试题编排' },
  { id: 'info', label: '试卷信息' },
  { id: 'preview', label: '试卷预览' },
] as const

export function AdminTheoryPaperPage() {
  const { game } = useOutletContext<GameAdminOutletContext>()
  const id = hasGameSection(game.gameType, 'theory') ? game.id ?? 0 : 0
  const { paper, error, mutate } = useTheoryPaper(id)
  const { section, select } = useAdminSection(tabs, 'paper')
  const [edited, setEdited] = useState<TheoryPaperEditModel | null>(null)
  const [picker, setPicker] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirm, setConfirm] = useState<'publish' | 'withdraw' | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'danger' | 'success'; message: string } | null>(null)
  useVNextPageTitle(game.title + ' · 理论试卷')
  useUnsavedChangesWarning(Boolean(edited))

  if (!id) return <DataState title="当前赛制不使用理论试卷" />
  if (!paper) return error ? <GameReadError title="试卷读取失败" error={error} retry={() => mutate()} />
    : <DataState loading title="正在读取试卷" />

  const draft = edited ?? theoryPaperDraft(paper)
  const questions = draft.questions ?? []
  const summary = questions.length + ' 题 · ' + theoryPaperTotalScore(draft) + ' 分'
  function update(patch: Partial<TheoryPaperEditModel>) {
    setEdited({ ...draft, ...patch })
    setFeedback(null)
  }
  function setQuestions(rows: TheoryPaperQuestionEditModel[]) {
    update({ questions: rows.map((row, i) => ({ ...row, order: i + 1 })) })
  }

  async function save(publish: boolean) {
    if (saving) return false
    const issue = validateTheoryPaper(draft)[0]
    if (issue) {
      select(draft.title.trim() ? 'paper' : 'info')
      setFeedback({ tone: 'danger', message: issue })
      setConfirm(null)
      return false
    }
    setSaving(true)
    let saved = false
    try {
      const result = await theoryAdminApi.savePaper(id, normalizedTheoryPaper(draft))
      await mutate(result, { revalidate: false })
      setEdited(null)
      saved = true
      if (publish) await mutate(await theoryAdminApi.publishPaper(id), { revalidate: false })
      setFeedback({ tone: 'success', message: publish ? '试卷已发布。' : '草稿已保存。' })
      return true
    } catch (err) {
      setFeedback({ tone: 'danger', message: (saved ? '草稿已保存，发布失败。' : '保存失败。') + errorMessage(err, '请稍后重试。') })
      return false
    } finally {
      setSaving(false)
      setConfirm(null)
    }
  }

  return (
    <PageShell>
      <AdminPageHeader title="理论试卷" actions={<StatusBadge tone={paper.isPublished ? 'success' : 'neutral'}>
        {paper.isPublished ? '已发布' : '草稿'}
      </StatusBadge>} />
      <AdminSections label="理论试卷分区" sections={tabs} section={section} onChange={select} />
      {feedback && <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback>}
      {section === 'paper' && <>
        <div className={layout.heading}>
          <ToolbarGroup><strong>{draft.title || '未命名试卷'}</strong><span className={layout.note}>{summary}</span></ToolbarGroup>
          <ActionButton disabled={saving} icon={<Plus size={16} />} onClick={() => setPicker(true)}>从题库选题</ActionButton>
        </div>
        <PaperQuestions questions={questions} disabled={saving} onChange={setQuestions} />
      </>}
      {section === 'info' && <div className={layout.stack}>
        <TextField label="试卷名称" required disabled={saving} value={draft.title} onValueChange={title => update({ title })} />
        <TextAreaField label="试卷说明" rows={6} disabled={saving} value={draft.description ?? ''}
          onValueChange={description => update({ description })} />
      </div>}
      {section === 'preview' && <PaperPreview paper={draft} />}
      <AdminEditorActionBar status={edited ? '有未保存修改' : null}>
        <ActionButton disabled={saving || !edited} icon={<Save size={16} />} onClick={() => paper.isPublished ? setConfirm('withdraw') : save(false)}>保存草稿</ActionButton>
        <ActionButton disabled={saving || !questions.length || (paper.isPublished && !edited)}
          icon={<Send size={16} />} tone="primary" onClick={() => setConfirm('publish')}>保存并发布</ActionButton>
      </AdminEditorActionBar>
      {picker && <TheoryPicker questions={questions} onClose={() => setPicker(false)}
        onAdd={rows => { setQuestions([...questions, ...rows]); setPicker(false) }} />}
      <VNextConfirmDialog open={confirm === 'withdraw'} onClose={() => setConfirm(null)} onConfirm={() => save(false)}
        title="撤下已发布试卷？" message="保存草稿后，选手将无法访问此试卷。" description="已有答卷时无法修改。" confirmLabel="撤下并保存草稿" />
      <VNextConfirmDialog open={confirm === 'publish'} onClose={() => setConfirm(null)} onConfirm={() => save(true)}
        title="发布理论试卷？" message={'《' + draft.title + '》 · ' + summary}
        description="选手可按比赛时间与权限访问。已有答卷后将无法再编辑。"
        tone="primary" confirmLabel="保存并发布" />
    </PageShell>
  )
}
