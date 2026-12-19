import { FormEvent, useEffect, useId, useState } from 'react'
import { AnswerType, FileType, FlagInfoModel, FlagScoreMode } from '@Api'
import { EditorSection, ToolbarGroup } from '../../../../shared'
import { NumericField, FileField, PopoverField, TextAreaField, TextField } from '../../../../shared/FormControls'
import { ActionButton, InlineFeedback, VNextDialog } from '../../../../shared/Interaction'
import { errorMessage } from '../../../../shared/errors'
import { safeResourceHref } from '../../../../shared/urls'
import table from '../../shared/AdminTable.module.css'
import layout from '../../shared/EditorLayout.module.css'
import { emptyFlagEditorDraft, flagEditorDraft, type FlagEditorDraft, validateFlagEditorDraft } from './flagEditorModel'

export function FlagEditorDialog({
  dynamicAttachment,
  flag,
  nextOrderIndex,
  onClose,
  onSubmit,
  open,
}: {
  dynamicAttachment: boolean
  flag: FlagInfoModel | null
  nextOrderIndex: number
  onClose: () => void
  onSubmit: (draft: FlagEditorDraft, file: File | null) => Promise<void>
  open: boolean
}) {
  const formId = useId()
  const [draft, setDraft] = useState<FlagEditorDraft>(() => emptyFlagEditorDraft(nextOrderIndex))
  const [file, setFile] = useState<File | null>(null)
  const [issues, setIssues] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const editing = Boolean(flag?.id)

  useEffect(() => {
    if (!open) return
    const next = flag ? flagEditorDraft(flag) : emptyFlagEditorDraft(nextOrderIndex)
    if (!flag && dynamicAttachment) next.attachmentType = FileType.Local
    setDraft(next)
    setFile(null)
    setIssues([])
    setSubmitting(false)
  }, [dynamicAttachment, flag, nextOrderIndex, open])

  const update = <Key extends keyof FlagEditorDraft>(field: Key, value: FlagEditorDraft[Key]) => {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const validation = validateFlagEditorDraft(draft, {
      dynamicAttachment,
      existingAttachment: editing,
      hasLocalFile: Boolean(file),
    })
    if (validation.length) {
      setIssues(validation)
      return
    }
    setSubmitting(true)
    setIssues([])
    try {
      await onSubmit(draft, file)
      onClose()
    } catch (requestError) {
      setIssues([errorMessage(requestError, editing ? 'Flag 保存失败。' : 'Flag 添加失败。')])
    } finally {
      setSubmitting(false)
    }
  }

  const attachmentUrl = safeResourceHref(flag?.attachment?.url)

  return (
    <VNextDialog
      footer={
        <>
          <ActionButton disabled={submitting} onClick={onClose} type="button">
            取消
          </ActionButton>
          <ActionButton loading={submitting} disabled={submitting} form={formId} tone="primary" type="submit">
            {submitting ? '正在保存' : editing ? '保存 Flag' : '添加 Flag'}
          </ActionButton>
        </>
      }
      onClose={() => {
        if (!submitting) onClose()
      }}
      open={open}
      title={editing ? '编辑 Flag' : '添加 Flag'}
      wide
    >
      <form className={layout.stack} id={formId} onSubmit={(event) => void submit(event)}>
        {issues.length ? <InlineFeedback tone="danger">{issues.join(' ')}</InlineFeedback> : null}
        <div className={layout.pair}>
          <TextField
            label={draft.answerType === AnswerType.Flag ? 'Flag' : '判定值'}
            maxLength={127}
            onValueChange={(value) => update('flag', value)}
            required
            value={draft.flag}
          />
          <TextField
            hint="用于多阶段题目区分不同检查点。"
            label="显示名称"
            maxLength={64}
            onValueChange={(value) => update('customName', value)}
            value={draft.customName}
          />
          <NumericField
            hint="0 表示自动排在现有 Flag 末尾。"
            label="显示顺序"
            onValueChange={(value) => update('orderIndex', Number(value))}
            placeholder="自动"
            value={draft.orderIndex || ''}
          />
          <NumericField
            hint="0 表示不限制。"
            label="最大尝试次数"
            onValueChange={(value) => update('maxAttempts', Number(value))}
            placeholder="不限"
            value={draft.maxAttempts || ''}
          />
          <PopoverField
            label="计分方式"
            onChange={(value) => update('scoreMode', value as FlagScoreMode)}
            value={draft.scoreMode}
            options={[
              { value: FlagScoreMode.InheritDecay, label: '继承题目动态分值' },
              { value: FlagScoreMode.FixedScore, label: '固定分值' },
            ]}
          />
          {draft.scoreMode === FlagScoreMode.FixedScore ? (
            <NumericField
              label="固定分值"
              onValueChange={(value) => update('fixedScore', Number(value))}
              placeholder="0"
              value={draft.fixedScore || ''}
            />
          ) : null}
          <PopoverField
            label="答案类型"
            onChange={(value) => update('answerType', value as AnswerType)}
            value={draft.answerType}
            options={[
              { value: AnswerType.Flag, label: 'Flag 文本' },
              { value: AnswerType.File, label: '文件内容' },
              { value: AnswerType.Custom, label: '自定义文本' },
            ]}
          />
          {draft.answerType === AnswerType.File ? (
            <TextField
              hint="选手提交文件内容的 SHA256，用于判定答案。"
              label="答案文件 SHA256"
              maxLength={64}
              onValueChange={(value) => update('attachmentHash', value)}
              value={draft.attachmentHash}
            />
          ) : null}
        </div>
        <TextAreaField
          label="Flag 描述"
          maxLength={512}
          onValueChange={(value) => update('description', value)}
          rows={4}
          value={draft.description}
        />

        {dynamicAttachment ? (
          <EditorSection title="队伍附件" description="附件供选手下载，文件答案按 SHA256 判分。">
            {editing ? (
              <>
                <ToolbarGroup>
                  <span>{attachmentUrl ? '当前 Flag 已绑定附件' : '当前 Flag 未绑定附件'}</span>
                  {attachmentUrl ? (
                    <a className={table.entry} href={attachmentUrl} rel="noreferrer" target="_blank">
                      检查附件
                    </a>
                  ) : null}
                </ToolbarGroup>
                <span className={layout.note}>无提交记录时，可删除此 Flag 并添加新附件。</span>
              </>
            ) : (
              <div className={layout.pair}>
                <PopoverField
                  label="附件来源"
                  onChange={(value) => update('attachmentType', value as FileType)}
                  value={draft.attachmentType}
                  options={[
                    { value: FileType.Local, label: '本地上传' },
                    { value: FileType.Remote, label: '外部链接' },
                  ]}
                />
                {draft.attachmentType === FileType.Local ? (
                  <FileField file={file} label="选择附件" onChange={setFile} />
                ) : (
                  <TextField
                    label="附件 URL"
                    onValueChange={(value) => update('remoteUrl', value)}
                    placeholder="https://..."
                    type="url"
                    value={draft.remoteUrl}
                  />
                )}
              </div>
            )}
          </EditorSection>
        ) : null}
      </form>
    </VNextDialog>
  )
}
