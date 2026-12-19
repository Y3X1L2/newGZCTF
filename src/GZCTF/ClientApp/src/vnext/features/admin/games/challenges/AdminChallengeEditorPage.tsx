import { Save, Trash2 } from 'lucide-react'
import { type FormEvent, useEffect, useState } from 'react'
import { useOutletContext, useParams } from 'react-router'
import { ActionMenu, PageBackNav, PageShell, ToolbarGroup } from '../../../../shared'
import { ChallengeBasics, ChallengeScoring } from './ChallengeFields'
import { AdminSections } from '../../shared/AdminSections'
import { ChallengeStatement } from '../../questions/QuestionFields'
import { useChallengeSections } from '../../questions/useChallengeSections'
import { ChallengeEnvironment } from '../../questions/ChallengeEnvironment'
import { ActionButton, InlineFeedback, VNextConfirmDialog } from '../../../../shared/Interaction'
import { DataState } from '../../../../shared/Primitives'
import { errorMessage } from '../../../../shared/errors'
import { useAdminListBack } from '../../shared/useAdminListNavigation'
import { useUnsavedChangesWarning } from '../../shared/useUnsavedChangesWarning'
import { useVNextPageTitle } from '../../../../shared/useVNextPageTitle'
import { gameAdminApi } from '../../api'
import { AdminEditorActionBar, AdminEditorSection, AdminPageHeader, StatusBadge } from '../../shared/AdminWorkbench'
import type { GameAdminOutletContext } from '../GameAdminShell'
import { GameReadError } from '../GameReadError'
import { challengeConfigurationIssues } from '../gamePresentation'
import { challengeTypeLabel } from '../../questions/challengeOptions'
import { useChallengeRuntime } from './useChallengeRuntime'
import layout from '../../shared/EditorLayout.module.css'
import { AdminChallengeRuntimePanel } from './AdminChallengeRuntimePanel'
import { ChallengeAttachmentPanel } from './ChallengeAttachmentPanel'
import { ChallengeFlagPanel } from './ChallengeFlagPanel'
import {
  type ChallengeEditorFeedback,
  type EditorFeedback,
  challengeEditorDraft,
  challengeUpdatePayload,
  type ChallengeEditorDraft,
  validateChallengeEditorDraft,
} from './challengeEditorModel'

export function AdminChallengeEditorPage() {
  const { challengeId } = useParams()
  const { game } = useOutletContext<GameAdminOutletContext>()
  const gameId = game.id as number
  const id = Number(challengeId)
  const [draft, setDraft] = useState<ChallengeEditorDraft | null>(null)
  const [baseline, setBaseline] = useState<ChallengeEditorDraft | null>(null)
  const [loadedId, setLoadedId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [feedback, setFeedback] = useState<EditorFeedback | null>(null)
  const { request: challengeRequest, operation, run } = useChallengeRuntime(gameId, id, setFeedback)
  const challenge = challengeRequest.challenge
  const { sections, section, selectSection } = useChallengeSections('game', challenge?.type)

  useVNextPageTitle(challenge ? `编辑 ${challenge.title}` : '题目工作台')

  useEffect(() => {
    if (!challenge || challenge.id === loadedId) return
    const next = challengeEditorDraft(challenge)
    setDraft(next)
    setBaseline(next)
    setLoadedId(challenge.id ?? id)
  }, [challenge, id, loadedId])

  const dirty = Boolean(draft && baseline && JSON.stringify(draft) !== JSON.stringify(baseline))

  const release = useUnsavedChangesWarning(dirty)
  const { back, returnToList } = useAdminListBack(`/admin/games/${gameId}/challenges`)
  const backNav = <PageBackNav embedded {...back} label="返回题目列表" disabled={saving || deleting} />

  const update = (patch: Partial<ChallengeEditorDraft>) => {
    setDraft(current => current && { ...current, ...patch })
    setFeedback(null)
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!draft || !challenge || !dirty || saving) return
    const issue = validateChallengeEditorDraft(draft, challenge.type)
    if (issue) {
      selectSection(issue.section)
      setFeedback({ tone: 'danger', message: issue.message })
      return
    }
    setSaving(true)
    setFeedback(null)
    try {
      const saved = await gameAdminApi.updateChallenge(gameId, id, challengeUpdatePayload(draft, challenge.type))
      const next = challengeEditorDraft(saved)
      setDraft(current => current === draft ? next : current)
      setBaseline(next)
      await challengeRequest.mutate()
      setFeedback({ tone: 'success', message: '题目配置已保存。' })
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '题目保存失败。') })
    } finally {
      setSaving(false)
    }
  }

  const reportFeedback: ChallengeEditorFeedback = (tone, message) => setFeedback({ tone, message })

  const remove = async () => {
    if (!challenge?.id) return false
    setDeleting(true)
    try {
      await gameAdminApi.removeChallenge(gameId, challenge.id)
      release()
      returnToList()
      return true
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '题目删除失败。') })
      return false
    } finally {
      setDeleting(false)
    }
  }

  const invalid = !Number.isInteger(id) || id <= 0
  if (!challenge || !draft || invalid) {
    return (
      <PageShell>
        {backNav}
        {invalid ? <DataState description="题目编号不是有效数字。" title="题目参数错误" />
          : challengeRequest.error ? (
            <GameReadError title="题目工作台" error={challengeRequest.error} retry={() => challengeRequest.mutate()} />
          ) : <DataState description="正在读取题目配置。" loading title="题目工作台加载中" />}
      </PageShell>
    )
  }

  const fields = { draft, update }
  const configurationIssues = challengeConfigurationIssues(challenge)
  const testContainer = challenge.testContainer

  return (
    <PageShell>
      {backNav}
      <AdminPageHeader
        actions={
          <ActionMenu
            label="更多题目操作"
            items={[{
              label: '删除题目',
              icon: <Trash2 size={16} />,
              danger: true,
              disabled: deleting || saving || Boolean(testContainer) || Boolean(operation),
              onSelect: () => setDeleteOpen(true),
            }]}
          />
        }
        title={challenge.title}
      />
      <ToolbarGroup>
        <StatusBadge tone={challenge.isEnabled ? 'success' : 'neutral'}>
          {challenge.isEnabled ? '已启用' : '未启用'}
        </StatusBadge>
        <StatusBadge tone="info">{challengeTypeLabel(challenge.type)}</StatusBadge>
        <StatusBadge tone={configurationIssues.length ? 'warning' : 'success'}>
          {configurationIssues.length ? `${configurationIssues.length} 项待配置` : '配置完整'}
        </StatusBadge>
        <span className={layout.note}>已解出 {challenge.acceptedCount} 队</span>
      </ToolbarGroup>
      {feedback ? (
        <InlineFeedback tone={feedback.tone === 'neutral' ? undefined : feedback.tone}>
          {feedback.message}
        </InlineFeedback>
      ) : null}
      {challengeRequest.error ? (
        <InlineFeedback tone="danger">{errorMessage(challengeRequest.error, '题目详情刷新失败。')}</InlineFeedback>
      ) : null}

      <AdminSections label="题目设置" section={section} sections={sections} onChange={selectSection} />

      <form id="challenge-config" hidden={section === 'resources'} onSubmit={save}>
        <div className={layout.stack}>
          {section === 'basic' && <ChallengeBasics {...fields} type={challenge.type} issues={configurationIssues} />}
          {section === 'statement' && <ChallengeStatement {...fields} />}
          {section === 'scoring' && <ChallengeScoring {...fields} />}
          {section === 'environment' && (
            <>
              <ChallengeEnvironment {...fields} type={challenge.type} trafficCapture={{
                enabled: draft.enableTrafficCapture, onChange: enableTrafficCapture => update({ enableTrafficCapture }),
              }} />
              <AdminChallengeRuntimePanel
                challenge={challenge}
                dirty={dirty}
                draftEnvironment={draft.environment}
                onCreate={() => run('create')}
                onDestroy={() => run('destroy')}
                onRefresh={challengeRequest.mutate}
                operation={operation}
                refreshing={challengeRequest.isRefreshing}
              />
            </>
          )}
        </div>
      </form>
      {/* 保留未绑定的本地附件和链接，切换分区时不卸载。 */}
      <div hidden={section !== 'resources'}>
        <div className={layout.stack}>
          <AdminEditorSection
            description="附件独立保存。动态附件在 Flag 中配置。"
            title="题目附件"
          >
            <ChallengeAttachmentPanel
              challenge={challenge}
              gameId={gameId}
              onChanged={challengeRequest.mutate}
              onFeedback={reportFeedback}
            />
          </AdminEditorSection>

          <AdminEditorSection
            description="Flag 独立保存。"
            title="Flag 管理"
          >
            <ChallengeFlagPanel
              challenge={challenge}
              gameId={gameId}
              onChanged={challengeRequest.mutate}
              onFeedback={reportFeedback}
            />
          </AdminEditorSection>
        </div>
      </div>

      {(section !== 'resources' || dirty) && (
        <AdminEditorActionBar
          status={
            dirty ? '有未保存的题目配置。' : feedback?.message || '题目配置已与服务器同步。'
          }
        >
          <ActionButton
            form="challenge-config"
            disabled={saving || !dirty}
            icon={<Save size={17} />}
            tone="primary"
            type="submit"
          >
            {saving ? '正在保存' : '保存题目'}
          </ActionButton>
        </AdminEditorActionBar>
      )}

      <VNextConfirmDialog
        confirmationText={challenge.title}
        description="删除后无法恢复，请输入完整题目名称确认。"
        message={`将永久删除题目“${challenge.title}”及其附件和 Flag。`}
        onClose={() => setDeleteOpen(false)}
        onConfirm={remove}
        open={deleteOpen}
        title="确认删除题目"
      />
    </PageShell>
  )
}
