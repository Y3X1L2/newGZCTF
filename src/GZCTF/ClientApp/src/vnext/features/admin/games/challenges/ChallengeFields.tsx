import type { ChallengeCategory, ChallengeType } from '@Api'
import { NumericField, PopoverField, TextField, ToggleField } from '../../../../shared/FormControls'
import { InlineFeedback } from '../../../../shared'
import { AdminEditorSection } from '../../shared/AdminWorkbench'
import { challengeCategoryOptions } from '../../questions/challengeOptions'
import type { ChallengeEditorDraft } from './challengeEditorModel'
import layout from '../../shared/EditorLayout.module.css'

export interface ChallengeFieldProps {
  draft: ChallengeEditorDraft
  update: (patch: Partial<ChallengeEditorDraft>) => void
}

export function ChallengeBasics({ draft, update, type, issues }: ChallengeFieldProps & { type: ChallengeType; issues: string[] }) {
  return (
    <AdminEditorSection
      title="基本信息"
      description="题型创建后不可更改。"
    >
      <div className={layout.stack}>
        <div className={layout.pair}>
          <TextField
            label="题目名称"
            maxLength={128}
            onValueChange={(value) => update({ title: value })}
            required
            value={draft.title}
          />
          <PopoverField
            label="题目分类"
            onChange={(value) => update({ category: value as ChallengeCategory })}
            value={draft.category}
            options={challengeCategoryOptions}
          />
          {type === 'DynamicAttachment' ? (
            <TextField
              hint="所有队伍下载时使用的统一文件名。"
              label="动态附件文件名"
              onValueChange={(value) => update({ fileName: value })}
              value={draft.fileName}
            />
          ) : null}
        </div>
        <ToggleField
          checked={draft.isEnabled}
          description="启用后，选手可在比赛期间查看题目。"
          label="启用题目"
          onChange={(checked) => update({ isEnabled: checked })}
        />
        {issues.length ? (
          <InlineFeedback tone="danger">{issues.join('；')}。</InlineFeedback>
        ) : null}
      </div>
    </AdminEditorSection>
  )
}

export function ChallengeScoring({ draft, update }: ChallengeFieldProps) {
  const score = Number(draft.originalScore)
  const rate = Number(draft.minScoreRate)
  const minimum = score > 0 && draft.minScoreRate && rate >= 0 && rate <= 1 ? Math.round(score * rate) : null
  return (
    <AdminEditorSection
      description="分值随解出人数递减。截止时间留空时沿用比赛结束时间。"
      title="计分与限制"
    >
      <div className={layout.stack}>
        <div className={layout.resources}>
          <NumericField
            label="初始分值"
            onValueChange={(value) => update({ originalScore: value })}
            value={draft.originalScore}
          />
          <NumericField
            decimal
            label="最低得分率"
            onValueChange={(value) => update({ minScoreRate: value })}
            value={draft.minScoreRate}
          />
          <NumericField
            decimal
            label="难度系数"
            onValueChange={(value) => update({ difficulty: value })}
            value={draft.difficulty}
          />
          <NumericField
            placeholder="不限"
            label="提交次数限制"
            onValueChange={(value) => update({ submissionLimit: value })}
            value={draft.submissionLimit}
          />
        </div>
        <div className={layout.pair}>
          <TextField
            label="题目截止时间"
            onValueChange={(value) => update({ deadline: value })}
            type="datetime-local"
            value={draft.deadline}
          />
          <ToggleField
            checked={draft.disableBloodBonus}
            description="仅影响当前题目的前三血奖励。"
            label="禁用血分奖励"
            onChange={(checked) => update({ disableBloodBonus: checked })}
          />
        </div>
        {minimum !== null && <span className={layout.note}>最低约 {minimum} 分</span>}
      </div>
    </AdminEditorSection>
  )
}
