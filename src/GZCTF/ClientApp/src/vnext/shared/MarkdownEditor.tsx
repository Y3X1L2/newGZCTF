import { TextAreaField } from './FormControls'
import { MarkdownContent } from './MarkdownContent'
import styles from './MarkdownEditor.module.css'

interface MarkdownEditorProps {
  label: string
  value?: string
  onValueChange: (value: string) => void
  emptyPreview: string
  placeholder?: string
  required?: boolean
  rows?: number
}

export function MarkdownEditor({ emptyPreview, value = '', rows = 16, ...field }: MarkdownEditorProps) {
  return (
    <div className={styles.editor}>
      <TextAreaField {...field} className={styles.source} rows={rows} value={value} />
      <div className={styles.output}>
        <span className={styles.label}>实时预览</span>
        <article aria-label="实时预览" className={styles.preview} tabIndex={0}>
          <MarkdownContent source={value || emptyPreview} />
        </article>
      </div>
    </div>
  )
}
