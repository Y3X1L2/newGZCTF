import { MarkdownEditor, TextAreaField } from '../../../shared'
import { AdminEditorSection } from '../shared/AdminWorkbench'
import layout from '../shared/EditorLayout.module.css'

export function ChallengeStatement({ draft, update }: {
  draft: { content: string; hintsText: string }
  update: (patch: { content?: string; hintsText?: string }) => void
}) {
  return (
    <AdminEditorSection title="题面与提示">
      <div className={layout.stack}>
        <MarkdownEditor
          label="题目说明 Markdown"
          onValueChange={(value) => update({ content: value })}
          rows={22}
          value={draft.content}
          emptyPreview="暂无题目说明。"
        />
        <TextAreaField
          hint="每行一条提示。"
          label="题目提示"
          onValueChange={(value) => update({ hintsText: value })}
          rows={6}
          value={draft.hintsText}
        />
      </div>
    </AdminEditorSection>
  )
}
