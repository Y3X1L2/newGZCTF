import { ArrowLeft, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, Outlet } from 'react-router'
import { useConfig } from '@Hooks/useConfig'
import { getPlatformName } from '@Utils/Brand'
import { useVNextTheme } from '../../app/VNextThemeProvider'
import { ActionLink, InlineFeedback } from '../../shared/Interaction'
import { SurfaceCard } from '../../shared/Layout'
import { PageHeader } from '../../shared/Primitives'
import { IconButton } from '../../shared/Toolbar'
import { EditorialPlate } from '../../shared/art/EditorialPlate'
import { ModulePageArt } from '../../shared/art/ModulePageArt'
import styles from './AuthShell.module.css'

export function AuthShell() {
  const { config } = useConfig()
  const { theme, toggleTheme } = useVNextTheme()
  const platformName = getPlatformName(config.title)
  const inscription = config.slogan?.split(/\r?\n/).find((line) => line.trim()) || platformName

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link aria-label={`${platformName} 首页`} className={styles.wordmark} to="/">
          {config.logoUrl && <img alt="" className={styles.logo} src={config.logoUrl} />}
          <strong className={styles.brandName}>{platformName}</strong>
          <span aria-hidden="true" className={styles.suffix}>/ctf</span>
        </Link>
        <div className={styles.tools}>
          <ActionLink icon={<ArrowLeft aria-hidden="true" size={16} />} shape="pill" to="/">返回首页</ActionLink>
          <IconButton label={theme === 'dark' ? '切换到日间主题' : '切换到夜间主题'} onClick={toggleTheme}>
            {theme === 'dark' ? <Sun aria-hidden="true" size={17} /> : <Moon aria-hidden="true" size={17} />}
          </IconButton>
        </div>
      </header>
      <main className={styles.spread}>
        <aside aria-label="平台简介" className={styles.frontispiece}>
          <p className={styles.inscription}>{inscription}</p>
          <p className={styles.description}>{config.description || '赛事、培训与攻防演练的统一身份入口。'}</p>
          <EditorialPlate aspect="20/13" className={styles.plate} slot="auth-emblem">
            <ModulePageArt kind="training" />
          </EditorialPlate>
        </aside>
        <Outlet />
      </main>
    </div>
  )
}

export function AuthPanel({
  title,
  description,
  children,
  footer,
}: {
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <SurfaceCard className={styles.letter} padding="lg">
      <PageHeader border={false} description={description} title={title} />
      {children}
      {footer && <footer className={styles.footer}>{footer}</footer>}
    </SurfaceCard>
  )
}

export function AuthMessage({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'info' | 'success' }) {
  return <InlineFeedback tone={tone === 'error' ? 'danger' : tone === 'info' ? 'neutral' : 'success'}>{children}</InlineFeedback>
}
