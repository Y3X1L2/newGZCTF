import { Plus, Trash2 } from 'lucide-react'
import { ChallengeType, FileType } from '@Api'
import { ActionButton, EditorSection, FileField, IconButton, NumericField, PopoverField, TextField } from '../../../shared'
import layout from '../shared/EditorLayout.module.css'
import { newFlag, type Attachment, type ExerciseDraft, type FlagDraft } from './exerciseModel'

const attachmentTypes = [
  { value: FileType.None, label: '无附件' },
  { value: FileType.Local, label: '本地文件' },
  { value: FileType.Remote, label: '远程链接' },
]

function AttachmentFields({ item, update }: { item: Attachment; update: (patch: Partial<Attachment>) => void }) {
  return (
    <div className={layout.pair}>
      <PopoverField label="附件类型" value={item.attachmentType} options={attachmentTypes}
        onChange={value => update({ attachmentType: value as FileType })} />
      {item.attachmentType === FileType.Local && (
        <FileField file={item.file} label="选择附件" onChange={file => update({ file })}
          hint={!item.file && item.fileHash ? '已绑定文件，留空保留原件。' : undefined} />
      )}
      {item.attachmentType === FileType.Remote && (
        <TextField label="附件地址" value={item.remoteUrl ?? ''} type="url" placeholder="https://"
          onValueChange={remoteUrl => update({ remoteUrl })} />
      )}
    </div>
  )
}

function FlagFields({ item, index, update, remove }: {
  item: FlagDraft
  index: number
  update: (patch: Partial<FlagDraft>) => void
  remove: () => void
}) {
  return (
    <div className={layout.stack}>
      <div className={layout.heading}>
        <strong>Flag {index + 1}</strong>
        <IconButton label={'删除 Flag ' + (index + 1)} size="sm" tone="ghost" onClick={remove}><Trash2 size={16} /></IconButton>
      </div>
      <div className={layout.pair}>
        <TextField label="判定值" required value={item.flag} onValueChange={flag => update({ flag })} />
        <TextField label="显示名称" value={item.customName ?? ''} onValueChange={customName => update({ customName })} />
        <TextField label="说明" value={item.description ?? ''} onValueChange={description => update({ description })} />
        <NumericField label="最大尝试次数" placeholder="不限" value={item.maxAttempts} onValueChange={maxAttempts => update({ maxAttempts })} />
      </div>
      <AttachmentFields item={item} update={update} />
    </div>
  )
}

export function ExerciseResources({ draft, update }: {
  draft: ExerciseDraft
  update: (patch: Partial<ExerciseDraft>) => void
}) {
  const { attachment, flags } = draft
  const dynamic = draft.type === ChallengeType.DynamicContainer
  return (
    <>
      <EditorSection title="题目附件">
        <AttachmentFields item={attachment} update={patch => update({ attachment: { ...attachment, ...patch } })} />
      </EditorSection>
      {dynamic ? <span>动态 Flag 模板在「运行环境」中配置。</span> : (
        <EditorSection title="判题规则" actions={
          <ActionButton icon={<Plus size={16} />} onClick={() => update({ flags: [...flags, newFlag()] })}>添加 Flag</ActionButton>
        }>
          <div className={layout.stack}>
            {flags.map((item, index) => (
              <FlagFields key={item.key} item={item} index={index}
                update={patch => update({ flags: flags.map(flag => flag === item ? { ...flag, ...patch } : flag) })}
                remove={() => update({ flags: flags.filter(flag => flag !== item) })} />
            ))}
            {!flags.length && <span>尚未添加 Flag。</span>}
          </div>
        </EditorSection>
      )}
    </>
  )
}
