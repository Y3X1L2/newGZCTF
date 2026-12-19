import { Plus, Save } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ActionButton, DataTable, FilterBar, InlineFeedback, NumericField, ToolbarGroup } from '../../../../shared'
import { errorMessage } from '../../../../shared/errors'
import type {
  ReplaceTeamLabGameObjectivesRequest,
  TeamLabGameBinding,
  TeamLabGameAsset,
} from '../../api/teamlabGameAdminApi'
import { GameObjectiveEditorDrawer } from './GameObjectiveEditorDrawer'
import {
  createObjectiveDraft,
  objectivesFromBinding,
  toReplaceObjectivesRequest,
  validateObjectiveDrafts,
  type GameObjectiveDraft,
} from './gameObjectiveModel'
import { EditDeleteActions, ReorderButtons } from '../../shared/TableActions'
import { TableIdentity } from '../../shared/TableIdentity'
import layout from '../../shared/EditorLayout.module.css'

function revision(binding: TeamLabGameBinding) {
  return [binding.gameId, binding.topologyId, binding.activeReleaseId, binding.objectiveRevision].join(':')
}

export function GameObjectiveBindingEditor({
  binding,
  locked,
  assets,
  loading,
  onSave,
  onDirtyChange,
}: {
  binding: TeamLabGameBinding
  locked: boolean
  assets: readonly TeamLabGameAsset[]
  loading: boolean
  onSave: (request: ReplaceTeamLabGameObjectivesRequest) => Promise<TeamLabGameBinding>
  onDirtyChange?: (dirty: boolean) => void
}) {
  const [objectives, setObjectives] = useState<GameObjectiveDraft[]>(() => objectivesFromBinding(binding))
  const [maxResetCount, setMaxResetCount] = useState(binding.maxResetCount)
  const [selected, setSelected] = useState<GameObjectiveDraft | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)
  const bindingVersion = revision(binding)
  const sourceBindingVersion = useRef(bindingVersion)

  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange])

  useEffect(() => {
    if (dirty || selected) return
    const bindingChanged = sourceBindingVersion.current !== bindingVersion
    if (!bindingChanged) return
    sourceBindingVersion.current = bindingVersion
    setObjectives(objectivesFromBinding(binding))
    setMaxResetCount(binding.maxResetCount)
    setFeedback(null)
  }, [binding, bindingVersion, dirty, selected])

  const stale = dirty && sourceBindingVersion.current !== bindingVersion
  const interactionLocked = locked || saving || loading || stale
  const changed = (next: GameObjectiveDraft[]) => {
    setObjectives(next)
    setDirty(true)
    setFeedback(null)
  }
  const move = (index: number, offset: -1 | 1) => {
    const destination = index + offset
    if (destination < 0 || destination >= objectives.length) return
    const next = [...objectives]
    ;[next[index], next[destination]] = [next[destination], next[index]]
    changed(next)
  }
  const save = async () => {
    const validation = validateObjectiveDrafts(objectives, assets, maxResetCount)
    if (validation) {
      setFeedback({ tone: 'danger', message: validation })
      return
    }
    setSaving(true)
    setFeedback(null)
    try {
      const updated = await onSave(toReplaceObjectivesRequest(
        objectives, maxResetCount, binding.objectiveRevision))
      sourceBindingVersion.current = revision(updated)
      setObjectives(objectivesFromBinding(updated))
      setMaxResetCount(updated.maxResetCount)
      setDirty(false)
      setFeedback({ tone: 'success', message: '得分目标已保存。' })
    } catch (error) {
      setFeedback({ tone: 'danger', message: errorMessage(error, '得分目标保存失败。') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={layout.stack} aria-label="考核目标">
      <FilterBar>
        {locked ? <span>每队最大重置次数　{maxResetCount}</span> :
          <NumericField disabled={interactionLocked} label="每队最大重置次数" placeholder="0"
            onValueChange={value => { setMaxResetCount(Number(value)); setDirty(true); setFeedback(null) }}
            value={maxResetCount || ''} />}
        <ToolbarGroup>
          <span className={layout.note}>{objectives.length} 个目标 · {objectives.reduce((sum, item) => sum + item.score, 0)} 分</span>
          {!locked && <>
            <ActionButton disabled={interactionLocked || !assets.length} icon={<Plus size={16} />}
              onClick={() => setSelected(createObjectiveDraft(assets, objectives))}>添加目标</ActionButton>
            <ActionButton disabled={interactionLocked || !dirty} icon={<Save size={16} />} onClick={save} tone="primary">
              {saving ? '保存中' : '保存配置'}
            </ActionButton>
          </>}
        </ToolbarGroup>
      </FilterBar>
      {stale && <InlineFeedback tone="danger">场景或目标已更新，请核对后重新编辑。
        <ActionButton size="sm" onClick={() => setDirty(false)}>放弃草稿并加载最新配置</ActionButton>
      </InlineFeedback>}
      {feedback && <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback>}
      <DataTable caption="考核目标" rows={objectives.map((item, index) => ({ ...item, index }))}
        rowKey={row => row.clientId} emptyTitle="暂无考核目标" emptyDescription="为场景中的资产添加得分目标。"
        columns={[
          { id: 'order', header: '序号', width: 'compact', visibility: 'tablet', render: row => row.index + 1 },
          { id: 'name', header: '目标', render: row => <TableIdentity title={row.title}
            detail={assets.find(asset => asset.id === row.assetKey)?.name ?? (loading ? '正在读取资产' : '资产不可用')} /> },
          { id: 'category', header: '分类', visibility: 'desktop', width: 'compact', render: row => row.category },
          { id: 'type', header: 'Flag', visibility: 'tablet', width: 'compact', render: row => row.dynamic ? '动态' : '静态' },
          { id: 'score', header: '分值', width: 'compact', render: row => row.score },
          { id: 'status', header: '可见性', width: 'compact', visibility: 'tablet', render: row => row.visible ? '公开' : '隐藏' },
          {
            id: 'actions', header: locked ? '状态' : '操作', width: 'compact', align: 'right',
            render: row => locked ? (row.checkpoint ? '关键检查点' : '已锁定') : (
              <EditDeleteActions name={row.title} disabled={interactionLocked}
                onEdit={() => setSelected(objectives[row.index])}
                onDelete={() => changed(objectives.filter(item => item.clientId !== row.clientId))}>
                <ReorderButtons name={row.title} index={row.index} count={objectives.length}
                  disabled={interactionLocked} onMove={direction => move(row.index, direction)} />
              </EditDeleteActions>
            ),
          },
        ]} />

      <GameObjectiveEditorDrawer
        assets={assets}
        objective={selected}
        objectives={objectives}
        onApply={(objective) => {
          const exists = objectives.some((item) => item.clientId === objective.clientId)
          changed(exists
            ? objectives.map((item) => item.clientId === objective.clientId ? objective : item)
            : [...objectives, objective])
          setSelected(null)
        }}
        onClose={() => setSelected(null)}
        open={selected !== null}
      />
    </section>
  )
}
