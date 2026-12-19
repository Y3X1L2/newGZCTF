import { useLayoutEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useCurrentAccount } from '../../features/account/useCurrentAccount'
import { trainingPageFor } from '../../features/training/bookMotion'
import { PageBackNav } from '../../shared/Layout'
import { segmentedItemClassName } from '../../shared/SegmentedControl'
import { SiteHeader } from './SiteHeader'
import styles from './PlatformShell.module.css'
import { isHomeSection, managementModule, parentRouteFor, publicModules } from './moduleRegistry'

export function PlatformShell() {
  const location = useLocation()
  const { user, isAdmin } = useCurrentAccount()
  // 画册、课程、讲义共用阅读区域，编辑和测验保留独立路由帧。
  const courseReader = trainingPageFor(location.pathname)?.page
  const catalogSearch = useRef('')
  const practice = /^\/practice(?:\/browse|\/challenge\/[^/]+)?\/?$/.test(location.pathname)
  const routeFrameKey =
    courseReader ? '/training' : practice ? '/practice' : location.pathname.match(/^\/games\/\d+(?=\/)|^\/settings(?=\/|$)/)?.[0] ?? location.pathname
  const homeActive = isHomeSection(location.pathname, user?.userId)
  const parentRoute = parentRouteFor(location.pathname, user?.userId)
  const gameSearch = location.state?.gameSearch
  const backTo =
    parentRoute?.to === '/games' && typeof gameSearch === 'string' && gameSearch.startsWith('?')
      ? { pathname: '/games', search: gameSearch }
      : parentRoute?.to === '/training' && courseReader && catalogSearch.current
        ? { pathname: '/training', search: catalogSearch.current }
        : parentRoute?.to

  useLayoutEffect(() => {
    if (!courseReader) catalogSearch.current = ''
    else if (courseReader === 'catalog') catalogSearch.current = location.search
  }, [courseReader, location.search])

  return (
    <div className={styles.shell}>
      <SiteHeader user={user}>
        {publicModules.map((module) =>
          module.id === 'home' ? (
            <Link
              aria-current={homeActive ? 'page' : undefined}
              className={segmentedItemClassName}
              key={module.id}
              to="/"
            >
              {module.shortLabel}
            </Link>
          ) : (
            <NavLink className={segmentedItemClassName} key={module.id} to={module.route}>
              {module.shortLabel}
            </NavLink>
          )
        )}
        {isAdmin ? (
          <NavLink className={segmentedItemClassName} to={managementModule.route}>
            {managementModule.shortLabel}
          </NavLink>
        ) : null}
      </SiteHeader>

      <main className={styles.main} id="yn-main" tabIndex={-1}>
        <div className={styles.routeFrame} key={routeFrameKey}>
          {parentRoute && backTo && !practice ? (
            <PageBackNav to={backTo} label={parentRoute.label} />
          ) : null}
          <Outlet />
        </div>
      </main>
    </div>
  )
}
