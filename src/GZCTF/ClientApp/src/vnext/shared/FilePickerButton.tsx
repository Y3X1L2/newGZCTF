import { useRef, type ReactNode } from 'react'
import { FileInput } from './FormControls'
import { ActionButton } from './Interaction'

/** 适合带预览的上传区。文件由调用方持有，允许再次选择同一个文件。 */
export function FilePickerButton({
  accept,
  label,
  disabled,
  icon,
  children,
  onChange,
}: {
  accept: string
  label: string
  disabled?: boolean
  icon?: ReactNode
  children: ReactNode
  onChange: (file: File) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <FileInput hidden ref={input} accept={accept} disabled={disabled} aria-label={label} onPick={onChange} />
      <ActionButton type="button" disabled={disabled} icon={icon} onClick={() => input.current?.click()}>
        {children}
      </ActionButton>
    </>
  )
}
