import { ArrowLeft } from 'lucide-react'
import { useLocation } from 'react-router'
import { currentModule } from '../../app/shell/moduleRegistry'
import { ActionLink } from '../../shared/Interaction'
import { PageShell, SurfaceCard } from '../../shared/Layout'
import { PageHeader } from '../../shared/Primitives'
import { useVNextPageTitle } from '../../shared/useVNextPageTitle'
import styles from './PendingPage.module.css'

export function PendingPage() {
  const location = useLocation()
  const module = currentModule(location.pathname)
  const title = module.route === '/' ? '页面暂未开放' : `${module.label}暂未开放`
  useVNextPageTitle(title)

  return (
    <PageShell className={styles.page} variant="reading">
      <SurfaceCard className={styles.letter} padding="lg">
        <PageHeader border={false} title={title} />
        <div className={styles.actions}>
          <ActionLink icon={<ArrowLeft aria-hidden="true" size={16} />} shape="pill" to="/" tone="primary">
            返回首页
          </ActionLink>
          <ActionLink shape="pill" to="/games">查看赛事列表</ActionLink>
        </div>
      </SurfaceCard>
    </PageShell>
  )
}
