import type { ReactNode } from 'react'
import styles from './TableIdentity.module.css'

export function TableIdentity({ title, detail, leading }: { title: string; leading?: ReactNode; detail?: ReactNode }) {
  const identity = (
    <div className={styles.identity}>
      <strong className={styles.title} title={title}>
        {title}
      </strong>
      {detail && (
        <span className={styles.detail} title={typeof detail === 'string' ? detail : undefined}>
          {detail}
        </span>
      )}
    </div>
  )
  return leading ? (
    <div className={styles.withAvatar}>
      {leading}
      {identity}
    </div>
  ) : (
    identity
  )
}
