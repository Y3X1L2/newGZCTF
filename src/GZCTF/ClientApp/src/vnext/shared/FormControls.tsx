import { ChevronDown, Eye, EyeOff, Paperclip } from 'lucide-react'
import {
  ChangeEventHandler,
  type ComponentProps,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
  useId,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import fileStyles from './FileField.module.css'
import { PopoverSelect } from './PopoverSelect'
import choiceStyles from './ChoiceControl.module.css'
import styles from './FormControls.module.css'

export function ChoiceControl(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'> & {
  type?: 'checkbox' | 'radio'
}) {
  return <input type="checkbox" {...props} className={choiceStyles.choice} />
}

type FieldChromeProps = {
  label: string
  hint?: string
  error?: string | null
  required?: boolean
}

function FieldChrome({
  label,
  hint,
  error,
  required,
  children,
  hideLabel,
  as: Element = 'label',
}: FieldChromeProps & { children: ReactNode; hideLabel?: boolean; as?: 'div' | 'label' }) {
  return (
    <Element className={styles.field}>
      <span className={hideLabel ? styles.hiddenLabel : styles.label}>
        {label}
        {required ? <span aria-hidden="true" className={styles.requiredMark}>*</span> : null}
      </span>
      {children}
      {error ? (
        <small className={styles.error}>{error}</small>
      ) : hint ? (
        <small className={styles.hint}>{hint}</small>
      ) : null}
    </Element>
  )
}

export function PopoverField({ label, required, hint, error, ...props }: FieldChromeProps & Omit<ComponentProps<typeof PopoverSelect>, 'shape'>) {
  return (
    <FieldChrome as="div" label={label} required={required} hint={hint} error={error}>
      <PopoverSelect label={label} required={required} shape="rounded" {...props} />
    </FieldChrome>
  )
}

export function TextField({
  label,
  hideLabel,
  hint,
  error,
  required,
  onChange,
  onValueChange,
  className,
  ...props
}: FieldChromeProps &
  InputHTMLAttributes<HTMLInputElement> & {
    hideLabel?: boolean
    onValueChange?: (value: string) => void
  }) {
  const handleChange: ChangeEventHandler<HTMLInputElement> | undefined =
    onChange || onValueChange
      ? (event) => {
          onChange?.(event)
          onValueChange?.(event.currentTarget.value)
        }
      : undefined

  return (
    <FieldChrome error={error} hideLabel={hideLabel} hint={hint} label={label} required={required}>
      <input
        aria-invalid={Boolean(error)}
        className={className ? `${styles.input} ${className}` : styles.input}
        onChange={handleChange}
        required={required}
        {...props}
      />
    </FieldChrome>
  )
}

/** 保留编辑中的空串和小数点，数值范围由表单在提交前校验。 */
export function NumericField({ decimal = false, value, onValueChange, ...field }: FieldChromeProps & {
  hideLabel?: boolean
  decimal?: boolean
  value: string | number
  placeholder?: string
  disabled?: boolean
  onValueChange: (value: string) => void
}) {
  return (
    <TextField
      {...field}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      value={value}
      onValueChange={text => {
        const next = text.normalize('NFKC').trim()
        if ((decimal ? /^\d*\.?\d*$/ : /^\d*$/).test(next)) onValueChange(next)
      }}
    />
  )
}

export function PasswordField({
  label,
  hint,
  error,
  required,
  onChange,
  onValueChange,
  className,
  ...props
}: FieldChromeProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
    onValueChange?: (value: string) => void
  }) {
  const [visible, setVisible] = useState(false)
  const handleChange: ChangeEventHandler<HTMLInputElement> | undefined =
    onChange || onValueChange
      ? (event) => {
          onChange?.(event)
          onValueChange?.(event.currentTarget.value)
        }
      : undefined

  return (
    <FieldChrome error={error} hint={hint} label={label} required={required}>
      <span className={styles.passwordControl}>
        <input
          aria-invalid={Boolean(error)}
          className={
            className
              ? `${styles.input} ${styles.passwordInput} ${className}`
              : `${styles.input} ${styles.passwordInput}`
          }
          onChange={handleChange}
          required={required}
          type={visible ? 'text' : 'password'}
          {...props}
        />
        <button
          aria-label={visible ? '隐藏密码' : '显示密码'}
          className={styles.passwordToggle}
          onClick={() => setVisible((current) => !current)}
          type="button"
        >
          {visible ? <EyeOff aria-hidden="true" size={17} /> : <Eye aria-hidden="true" size={17} />}
        </button>
      </span>
    </FieldChrome>
  )
}

export function TextAreaField({
  label,
  hint,
  error,
  required,
  onChange,
  onValueChange,
  className,
  ...props
}: FieldChromeProps &
  TextareaHTMLAttributes<HTMLTextAreaElement> & {
    onValueChange?: (value: string) => void
  }) {
  const handleChange: ChangeEventHandler<HTMLTextAreaElement> | undefined =
    onChange || onValueChange
      ? (event) => {
          onChange?.(event)
          onValueChange?.(event.currentTarget.value)
        }
      : undefined

  return (
    <FieldChrome error={error} hint={hint} label={label} required={required}>
      <textarea
        aria-invalid={Boolean(error)}
        className={className ? `${styles.textarea} ${className}` : styles.textarea}
        onChange={handleChange}
        required={required}
        {...props}
      />
    </FieldChrome>
  )
}

export function SelectControl({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  const dropdown = !props.multiple && !(props.size && props.size > 1)
  return (
    <span className={styles.select}>
      <select
        className={[styles.input, dropdown && styles.selectInput, className].filter(Boolean).join(' ')}
        {...props}
      />
      {dropdown && <ChevronDown aria-hidden="true" className={styles.chevron} size={16} />}
    </span>
  )
}

export function SelectField({
  label,
  hideLabel,
  hint,
  error,
  required,
  children,
  onChange,
  onValueChange,
  className,
  ...props
}: FieldChromeProps &
  SelectHTMLAttributes<HTMLSelectElement> & {
    hideLabel?: boolean
    onValueChange?: (value: string) => void
  }) {
  const handleChange: ChangeEventHandler<HTMLSelectElement> | undefined =
    onChange || onValueChange
      ? (event) => {
          onChange?.(event)
          onValueChange?.(event.currentTarget.value)
        }
      : undefined

  return (
    <FieldChrome error={error} hint={hint} label={label} hideLabel={hideLabel} required={required}>
      <SelectControl
        aria-invalid={Boolean(error)}
        className={className}
        onChange={handleChange}
        required={required}
        {...props}
      >
        {children}
      </SelectControl>
    </FieldChrome>
  )
}

/** 选中的文件由表单持有。读取后即可清空原生控件，允许再次选择同一文件。 */
export function FileInput({ onPick, ...props }: Omit<ComponentProps<'input'>, 'onChange' | 'type' | 'value'> & {
  onPick: (file: File) => void
}) {
  return (
    <input
      {...props}
      type="file"
      onChange={event => {
        const next = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        if (next) onPick(next)
      }}
    />
  )
}

export function FileField({
  label,
  hint,
  accept,
  disabled,
  file,
  onChange,
}: {
  label: string
  hint?: string
  accept?: string
  disabled?: boolean
  file?: File | null
  onChange: (file: File | null) => void
}) {
  const { t } = useTranslation('common')
  const filename = useId()
  return (
    <FieldChrome hint={hint} label={label}>
      <span className={fileStyles.picker} aria-disabled={disabled} title={file?.name}>
        <Paperclip aria-hidden size={16} />
        <span id={filename} className={fileStyles.name}>
          {file?.name || t('button.select_file', '选择文件')}
        </span>
        <FileInput
          aria-label={label}
          aria-describedby={filename}
          accept={accept}
          disabled={disabled}
          className={fileStyles.input}
          onPick={onChange}
        />
      </span>
    </FieldChrome>
  )
}

export function ToggleField({
  checked,
  label,
  description,
  disabled,
  onChange,
}: {
  checked: boolean
  label: string
  description?: string
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className={styles.toggleField}>
      <span className={styles.toggleCopy}>
        <strong className={styles.toggleLabel}>{label}</strong>
        {description ? <small className={styles.toggleDescription}>{description}</small> : null}
      </span>
      <input
        checked={checked}
        className={styles.toggleInput}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.checked)}
        type="checkbox"
      />
      <i aria-hidden="true" className={styles.toggleTrack} />
    </label>
  )
}
