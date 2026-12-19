import { LogIn, Play, Settings, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ProfileUserInfoModel } from '@Api'
import { ActionLink, DataState, EditorialPlate, PageHeader, PageShell } from '../../shared'
import { useVNextPageTitle } from '../../shared/useVNextPageTitle'
import { useCurrentAccount } from '../account/useCurrentAccount'
import { HomeFootprint } from './HomeFootprint'
import { HomeHeroArt } from './HomeHeroArt'
import { HomeRecentProjects } from './HomeRecentProjects'
import styles from './HomePage.module.css'
import { quoteForDate } from './dailyQuote'
import { useHomeAccountSummary } from './homeApi'
import { greetingFor, greetingSize } from './homeGreeting'

/** 按本地时间问候，每分钟校准一次，跨时段时自动切换。 */
function useGreeting() {
  const [hour, setHour] = useState(() => new Date().getHours())
  useEffect(() => {
    const timer = window.setInterval(() => setHour(new Date().getHours()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  return greetingFor(hour)
}

function internalRoute(route?: string | null) {
  return route && route.startsWith('/') && !route.startsWith('//') ? route : undefined
}

/** 后端账户摘要的第一个站内继续入口；没有时不显示按钮。 */
function useResumeRoute(enabled: boolean) {
  const summary = useHomeAccountSummary(enabled)
  return summary.data?.continueItems?.map((item) => internalRoute(item.route)).find(Boolean)
}

function HomeIdentity({ user }: { user?: ProfileUserInfoModel }) {
  const greeting = useGreeting()
  const resumeRoute = useResumeRoute(Boolean(user))
  const name = user?.userName?.trim() || '当前用户'
  const title = user ? `${greeting}，${name}` : '个人主页'
  const quote = quoteForDate(new Date())

  return (
    <div className={styles.hero} data-size={greetingSize(title)}>
      <PageHeader
        actions={
          user ? (
            <>
              {resumeRoute && (
                <ActionLink icon={<Play size={16} />} shape="pill" to={resumeRoute} tone="primary">
                  从上次的地方开始
                </ActionLink>
              )}
              <ActionLink icon={<UserRound size={16} />} shape="pill" to="/users/me">
                个人档案
              </ActionLink>
              <ActionLink icon={<Settings size={16} />} shape="pill" to="/settings/security">
                账户设置
              </ActionLink>
            </>
          ) : (
            <ActionLink icon={<LogIn size={16} />} shape="pill" to="/account/login?returnUrl=%2F" tone="primary">
              登录
            </ActionLink>
          )
        }
        border={false}
        description={
          user ? (
            <span className={styles.quote}>
              <span className={styles.note}>每日一言</span>
              <span className={styles.quoteText}>{quote.text}</span>
              <cite className={styles.quoteSource}>—— {quote.source}</cite>
            </span>
          ) : (
            '登录后查看赛事预约、课程进度和学习足迹。'
          )
        }
        illustration={
          <EditorialPlate alt="夺旗游戏的演变" slot="home-hero">
            <HomeHeroArt />
          </EditorialPlate>
        }
        title={title}
      />
    </div>
  )
}

function PersonalDashboard({ user }: { user: ProfileUserInfoModel }) {
  return (
    <>
      <HomeIdentity user={user} />
      <div className={styles.dashboard}>
        <HomeRecentProjects userId={user.userId} />
        <HomeFootprint userId={user.userId} />
      </div>
    </>
  )
}

export function HomePage() {
  const account = useCurrentAccount()
  useVNextPageTitle('个人主页')

  return (
    <PageShell className={styles.page}>
      {account.user ? (
        <PersonalDashboard key={account.user.userId} user={account.user} />
      ) : account.isLoading ? (
        <DataState loading title="正在加载个人主页" />
      ) : (
        <HomeIdentity />
      )}
    </PageShell>
  )
}
