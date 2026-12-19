import { Suspense } from 'react'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { responseStatus } from '../../../api-client/swr'
import { useCurrentAccount } from '../../features/account/useCurrentAccount'
import { AdminLeaveGuard } from '../../features/admin/shared/useUnsavedChangesWarning'
import { AdminSection } from '../../features/admin/shell/AdminSection'
import { adminNavigation } from '../../features/admin/shell/adminNavigation'
import { ActionButton, ActionLink, DataState, PageShell, segmentedItemClassName } from '../../shared'
import { VNextRouteLoading } from '../VNextRouteLoading'
import adminStyles from './AdminShell.module.css'
import { SiteHeader } from './SiteHeader'
import { isModuleActive } from './moduleRegistry'
import styles from './PlatformShell.module.css'

export function AdminShell() {
  const { pathname, search, hash } = useLocation()
  const { user, error, isAdmin, isTeacher, mutate } = useCurrentAccount()
  const status = responseStatus(error)
  if (status === 401) {
    const returnUrl = encodeURIComponent(pathname + search + hash)
    return <Navigate replace to={`/account/login?returnUrl=${returnUrl}`} />
  }
  const courses = /^\/admin\/courses(?:\/|$)/.test(pathname)
  if (status === 403 || (user && !isAdmin && !(courses && isTeacher))) {
    return (
      <PageShell>
        <DataState
          title="没有管理权限"
          description="请使用管理员账户进入工作台。"
          action={<ActionLink to="/">返回前台</ActionLink>}
        />
      </PageShell>
    )
  }
  if (!user) {
    return error ? (
      <PageShell>
        <DataState title="无法确认账户状态" error={error} action={<ActionButton onClick={() => void mutate()}>重试</ActionButton>} />
      </PageShell>
    ) : <VNextRouteLoading />
  }

  const navigation = isAdmin ? adminNavigation : adminNavigation
    .map(group => ({ ...group, items: group.items.filter(item => item.route === '/admin/courses') }))
    .filter(group => group.items.length)
  const active = navigation.find(group => group.items.some(item => isModuleActive(pathname, item.route)))
  const content = (
    <AdminLeaveGuard>
      <Suspense fallback={<VNextRouteLoading />}>
        <Outlet key={pathname.match(/^\/admin\/(?:games|courses)\/\d+(?=\/|$)/)?.[0] ?? pathname} />
      </Suspense>
    </AdminLeaveGuard>
  )
  return (
    <div className={styles.shell}>
      <SiteHeader admin user={user}>
        {navigation.map(group => (
          <Link
            aria-current={active === group ? 'page' : undefined}
            className={segmentedItemClassName}
            key={group.label}
            to={group.items[0].route}
          >
            {group.label}
          </Link>
        ))}
      </SiteHeader>
      <main className={`${styles.main} ${adminStyles.content}`} id="yn-main" tabIndex={-1}>
        {active && active.items.length > 1 && !/^\/admin\/courses\/\d+(?:\/|$)/.test(pathname) ? (
          <AdminSection title={active.title} groups={[{ items: active.items }]}>{content}</AdminSection>
        ) : content}
      </main>
    </div>
  )
}
