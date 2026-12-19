import type { ReactNode } from 'react'
import { Link } from 'react-router'
import styles from './AuthForm.module.css'

export function AuthForm({ children, onSubmit }: { children: ReactNode; onSubmit: () => void | Promise<void> }) {
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault()
        void onSubmit()
      }}
    >
      {children}
    </form>
  )
}

export function AuthTextLink({ children, to }: { children: ReactNode; to: string }) {
  return <Link className={styles.textLink} to={to}>{children}</Link>
}

export function AuthDivider({ children }: { children: ReactNode }) {
  return <div className={styles.divider}>{children}</div>
}
