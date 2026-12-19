import { SegmentedControl, segmentedItemClassName } from '../../../shared'
import { useAdminQueryState } from './useAdminQueryState'
import layout from './EditorLayout.module.css'

type Section<T extends string> = { id: T; label: string; ariaLabel?: string }

export function useAdminSection<T extends string>(sections: readonly Section<T>[], fallback: T, key: 'tab' | 'section' = 'tab') {
  const { params, update } = useAdminQueryState()
  const section = sections.find(item => item.id === params.get(key))?.id ?? fallback
  const select = (value: T | null) => update({ [key]: value }, { replace: true, resetPage: false })
  return { section, select }
}

export function AdminSections<T extends string>({ label, sections, section, onChange }: {
  label: string
  sections: readonly Section<T>[]
  section: T
  onChange: (section: T) => void
}) {
  return (
    <SegmentedControl className={layout.sections} aria-label={label} role="group" size="sm" activeKey={section}>
      {sections.map(item => (
        <button key={item.id} type="button" className={segmentedItemClassName}
          aria-label={item.ariaLabel} aria-pressed={section === item.id} onClick={() => onChange(item.id)}>
          {item.label}
        </button>
      ))}
    </SegmentedControl>
  )
}
