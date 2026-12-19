import type { ReactNode } from 'react'
import layout from './EditorLayout.module.css'

export function AdminFact({ label, value, wide }: { label: string; value: ReactNode; wide?: boolean }) {
  if (value == null || value === '') return null
  return (
    <div className={layout.fact} data-wide={wide || undefined}>
      <dt className={layout.note}>{label}</dt>
      <dd className={layout.factValue}>{value}</dd>
    </div>
  )
}
