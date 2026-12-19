import { Save } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ChallengeCategory, ChallengeType, Difficulty } from '@Api'
import {
  ActionButton, DataState, EditorActionBar, EditorSection, InlineFeedback, NumericField, PageShell,
  PageBackNav, PopoverField, TextField, ToggleField,
} from '../../../shared'
import { errorMessage } from '../../../shared/errors'
import { AdminPageHeader } from '../shared/AdminWorkbench'
import { useAdminListBack } from '../shared/useAdminListNavigation'
import { useUnsavedChangesWarning } from '../shared/useUnsavedChangesWarning'
import layout from '../shared/EditorLayout.module.css'
import { ChallengeEnvironment } from '../questions/ChallengeEnvironment'
import { AdminSections } from '../shared/AdminSections'
import { ChallengeStatement } from '../questions/QuestionFields'
import { useChallengeSections } from '../questions/useChallengeSections'
import { challengeCategoryOptions, challengeTypeOptions } from '../questions/challengeOptions'
import { exerciseAdminApi, uploadExerciseAsset } from './exerciseAdminApi'
import { difficultyOptions, exerciseDraft, exercisePayload, validateExercise, type ExerciseDraft } from './exerciseModel'
import { ExerciseResources } from './ExerciseResources'

type Props = { id: number | null; listSearch: string; onSaved: () => void }

function ExerciseBasics({ draft, update }: { draft: ExerciseDraft; update: (patch: Partial<ExerciseDraft>) => void }) {
  return (
    <EditorSection title="基本信息">
      <div className={layout.stack}>
        <div className={layout.pair}>
          <TextField label="题目名称" maxLength={256} required value={draft.title} onValueChange={title => update({ title })} />
          <PopoverField label="题目类型" options={challengeTypeOptions} value={draft.type}
            onChange={type => update({ type: type as ChallengeType })} />
          <PopoverField label="题目分类" options={challengeCategoryOptions} value={draft.category}
            onChange={category => update({ category: category as ChallengeCategory })} />
          <PopoverField label="难度" options={difficultyOptions} value={draft.difficulty}
            onChange={difficulty => update({ difficulty: difficulty as Difficulty })} />
          <TextField label="标签" placeholder="用逗号或顿号分隔" value={draft.tagsText} onValueChange={tagsText => update({ tagsText })} />
          <NumericField label="提交次数限制" placeholder="不限" value={draft.submissionLimit}
            onValueChange={submissionLimit => update({ submissionLimit })} />
        </div>
        <ToggleField label="启用题目" description="关闭后学员不可见，也不能新建实例。"
          checked={draft.isEnabled} onChange={isEnabled => update({ isEnabled })} />
      </div>
    </EditorSection>
  )
}

export function ExerciseEditor({ id, listSearch, onSaved }: Props) {
  const { back, returnToList } = useAdminListBack('/admin/exercises', listSearch)
  const [draft, setDraft] = useState<ExerciseDraft | null>(() => id ? null : exerciseDraft())
  const [title, setTitle] = useState('')
  const [failure, setFailure] = useState('')
  const [retry, setRetry] = useState(0)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const release = useUnsavedChangesWarning(dirty)

  useEffect(() => {
    if (!id) return
    let active = true
    setFailure('')
    void exerciseAdminApi.detail(id).then(item => {
      if (!item) throw new Error('没有可用的练习题配置。')
      if (active) {
        setDraft(exerciseDraft(item))
        setTitle(item.title)
      }
    }).catch(err => {
      if (active) setFailure(errorMessage(err, '请稍后重试。'))
    })
    return () => { active = false }
  }, [id, retry])

  const { sections, section, selectSection } = useChallengeSections('exercise', draft?.type)

  function update(patch: Partial<ExerciseDraft>) {
    setDraft(current => current && { ...current, ...patch })
    setDirty(true)
    setFailure('')
  }

  async function save() {
    if (!draft || saving) return
    const issue = validateExercise(draft)
    if (issue) {
      selectSection(issue.section)
      setFailure(issue.message)
      return
    }
    setFailure('')
    setSaving(true)
    try {
      const payload = await exercisePayload(draft, uploadExerciseAsset)
      if (id) await exerciseAdminApi.update(id, payload)
      else await exerciseAdminApi.create(payload)
      release()
      onSaved()
      returnToList()
    } catch (err) {
      setFailure(errorMessage(err, '练习题保存失败。'))
      setSaving(false)
      window.scrollTo({ top: 0 })
    }
  }

  return (
    <PageShell>
      <PageBackNav embedded {...back} replace disabled={saving} label="返回题库" />
      <AdminPageHeader title={title || (id ? '编辑练习题' : '创建练习题')} />
      {!draft ? failure ? (
        <DataState title="练习题加载失败" description={failure}
          action={<ActionButton onClick={() => setRetry(retry + 1)}>重新加载</ActionButton>} />
      ) : <DataState loading title="正在加载题目" description="正在读取练习题配置。" /> : (
        <>
          {failure && <InlineFeedback tone="danger">{failure}</InlineFeedback>}
          <AdminSections label="题目设置" sections={sections} section={section} onChange={selectSection} />
          <div className={layout.stack} inert={saving}>
            {section === 'basic' && <ExerciseBasics draft={draft} update={update} />}
            {section === 'statement' && <ChallengeStatement draft={draft} update={update} />}
            {section === 'resources' && <ExerciseResources draft={draft} update={update} />}
            {section === 'environment' && <ChallengeEnvironment draft={draft} type={draft.type} update={update} />}
          </div>
          <EditorActionBar status={dirty ? '有未保存的更改' : null}>
            <ActionButton icon={<Save size={16} />} disabled={!dirty || saving} loading={saving} onClick={save} tone="primary">
              {saving ? '正在保存' : '保存题目'}
            </ActionButton>
          </EditorActionBar>
        </>
      )}
    </PageShell>
  )
}
