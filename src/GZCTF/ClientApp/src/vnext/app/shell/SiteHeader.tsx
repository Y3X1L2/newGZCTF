import { ArrowLeft, Moon, Sun } from 'lucide-react'
import { type ReactNode, useLayoutEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { getPlatformName } from '@Utils/Brand'
import { useConfig } from '@Hooks/useConfig'
import type { useCurrentAccount } from '../../features/account/useCurrentAccount'
import { SegmentedControl } from '../../shared/SegmentedControl'
import { IconButton } from '../../shared/Toolbar'
import { ToolbarDisclosureGroup } from '../../shared/ToolbarDisclosure'
import { useVNextTheme } from '../VNextThemeProvider'
import { AccountMenu, NoticeMenu } from './PlatformMenus'
import styles from './PlatformShell.module.css'

interface SiteHeaderProps {
  admin?: boolean
  user: ReturnType<typeof useCurrentAccount>['user']
  children: ReactNode
}

export function SiteHeader({ admin = false, user, children }: SiteHeaderProps) {
  const { pathname } = useLocation()
  const { config } = useConfig()
  const { theme, toggleTheme } = useVNextTheme()
  const name = getPlatformName(config.title)

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0 })
  }, [pathname])

  return (
    <>
      <a className={styles.skipLink} href="#yn-main">跳到主要内容</a>
      <header className={styles.topBar}>
        <Link
          aria-label={`${name} ${admin ? '管理工作台' : '首页'}`}
          className={styles.wordmark}
          to={admin ? '/admin/dashboard' : '/'}
        >
          <strong className={styles.brandName}>{name}</strong>
          <span aria-hidden="true" className={styles.brandSuffix}>{admin ? '/admin' : '/ctf'}</span>
        </Link>
        <SegmentedControl activeKey={pathname} aria-label={admin ? '管理模块' : '主要模块'} as="nav" className={styles.primaryNav}>
          {children}
        </SegmentedControl>
        <ToolbarDisclosureGroup className={styles.accountTools}>
          {admin && (
            <Link className={styles.returnLink} aria-label="返回前台" title="返回前台" to="/">
              <ArrowLeft aria-hidden size={16} /><span className={styles.returnText}>返回前台</span>
            </Link>
          )}
          <IconButton
            label={theme === 'light' ? '切换夜间主题' : '切换日间主题'}
            tone="ghost"
            onClick={toggleTheme}
            type="button"
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </IconButton>
          {!admin && <NoticeMenu />}
          <AccountMenu user={user} />
        </ToolbarDisclosureGroup>
      </header>
    </>
  )
}
