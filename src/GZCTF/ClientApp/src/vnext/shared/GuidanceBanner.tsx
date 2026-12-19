import type { ReactNode } from 'react'
import { SurfaceCard } from './Layout'
import { CraftedSpot } from './art/CraftedSpot'
import styles from './GuidanceBanner.module.css'

type GuidanceBannerProps = {
  label: string
  illustration: 'writing-note' | 'paper-plane'
  children: ReactNode
  actions?: ReactNode
}

export function GuidanceBanner({ label, illustration, children, actions }: GuidanceBannerProps) {
  return (
    <SurfaceCard aria-label={label} tone="muted" padding="none">
      <div className={styles.banner} data-illustration={illustration}>
        <div className={styles.copy}>{children}</div>
        {actions && <div className={styles.actions}>{actions}</div>}
        <CraftedSpot kind={illustration} className={styles.sketch} />
      </div>
    </SurfaceCard>
  )
}
