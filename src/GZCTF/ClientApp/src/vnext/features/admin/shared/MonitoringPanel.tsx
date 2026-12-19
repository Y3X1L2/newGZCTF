import type { ComponentProps, ReactNode } from 'react'
import { SectionHeader, SurfaceCard } from '../../../shared'
import styles from './MonitoringPanel.module.css'

type PanelProps = Pick<ComponentProps<typeof SectionHeader>, 'actions' | 'route' | 'routeLabel'> & {
  title: string
  children: ReactNode
}

export function MonitoringPanel({ title, children, ...header }: PanelProps) {
  return (
    <SurfaceCard aria-label={title} className={styles.panel}>
      <SectionHeader {...header} title={<span className={styles.title}>{title}</span>} />
      {children}
    </SurfaceCard>
  )
}

export function MonitoringRow({ children, primaryFirst = false }: { children: ReactNode; primaryFirst?: boolean }) {
  return (
    <div className={styles.row} data-primary-first={primaryFirst}>
      {children}
    </div>
  )
}
