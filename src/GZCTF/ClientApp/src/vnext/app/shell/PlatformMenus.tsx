import { Bell, LogIn, LogOut, Megaphone, Settings, UserRound } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { roleLabel, useAccountLogout, type useCurrentAccount } from '../../features/account/useCurrentAccount'
import { latestNoticeTime, readNoticeSeenAt, unreadNoticeCount, writeNoticeSeenAt } from '../../features/posts/noticeSeen'
import { useLatestPosts } from '../../features/posts/postsApi'
import { VNextConfirmDialog } from '../../shared/Interaction'
import { ToolbarDisclosure } from '../../shared/ToolbarDisclosure'
import menu from './PlatformMenus.module.css'

function initials(name?: string | null) {
  const normalized = name?.trim()
  if (!normalized) return 'YY'
  return normalized.slice(0, 2).toUpperCase()
}

export function AccountMenu({ user }: { user: ReturnType<typeof useCurrentAccount>['user'] }) {
  const logout = useAccountLogout()
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const displayName = user?.userName || '当前用户'

  return (
    <>
      <ToolbarDisclosure
        label="个人菜单"
        heading={user ? displayName : undefined}
        detail={user ? roleLabel(user.role) : undefined}
        icon={
          <span aria-hidden="true" className={menu.avatar}>
            {user?.avatar ? (
              <img alt="" className={menu.avatarImage} src={user.avatar} />
            ) : user ? (
              initials(displayName)
            ) : (
              <UserRound size={16} />
            )}
          </span>
        }
      >
        {(close) =>
          user ? (
            <>
              <Link className={menu.menuAction} onClick={close} to="/users/me">
                <UserRound aria-hidden size={17} />
                个人档案
              </Link>
              <Link className={menu.menuAction} onClick={close} to="/settings/security">
                <Settings aria-hidden size={17} />
                账户设置
              </Link>
              <div className={menu.footer}>
                <button
                  className={menu.menuAction}
                  data-danger
                  onClick={() => {
                    close()
                    setLogoutConfirmOpen(true)
                  }}
                  type="button"
                >
                  <LogOut aria-hidden size={17} />
                  退出登录
                </button>
              </div>
            </>
          ) : (
            <Link className={menu.menuAction} onClick={close} to="/account/login">
              <LogIn aria-hidden size={17} />
              登录平台
            </Link>
          )
        }
      </ToolbarDisclosure>
      <VNextConfirmDialog
        confirmLabel="退出登录"
        message="当前会话和本地缓存将被清除，需要重新登录才能继续访问受限功能。"
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={logout}
        open={logoutConfirmOpen}
        title="确认退出当前账户？"
      />
    </>
  )
}

const NOTICE_LIMIT = 5
const noticeDateFormatter = new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit' })

/** 顶栏通知：最新公告的未读提示与列表；打开列表或进入公告页即视为已读。 */
export function NoticeMenu() {
  const location = useLocation()
  const [seenAt, setSeenAt] = useState(readNoticeSeenAt)
  const [highlightAfter, setHighlightAfter] = useState(seenAt)
  const { data: posts, error } = useLatestPosts()
  const unread = unreadNoticeCount(posts, seenAt)
  const items = (posts ?? []).slice(0, NOTICE_LIMIT)
  const fresh = items.filter((post) => post.time > highlightAfter).length

  const markSeen = useCallback(() => {
    const latest = latestNoticeTime(posts)
    if (latest <= seenAt) return
    writeNoticeSeenAt(latest)
    setSeenAt(latest)
  }, [posts, seenAt])

  useEffect(() => {
    if (location.pathname === '/posts' || location.pathname.startsWith('/posts/')) markSeen()
  }, [location.pathname, markSeen])

  return (
    <ToolbarDisclosure
      detail={fresh ? `${fresh} 条新公告` : '最新公告'}
      heading="通知"
      headingLayout="inline"
      icon={<Bell aria-hidden="true" size={17} />}
      indicator={unread > 0}
      label={unread ? `通知，${unread} 条未读公告` : '通知'}
      onOpen={() => {
        setHighlightAfter(seenAt)
        markSeen()
      }}
      wide
    >
      {(close) => (
        <>
          {items.length ? (
            <ul className={menu.noticeList}>
              {items.map((post) => (
                <li key={post.id}>
                  <Link className={menu.menuAction} onClick={close} to={`/posts/${post.id}`}>
                    <span className={menu.noticeTitle} data-fresh={post.time > highlightAfter || undefined}>
                      {post.title}
                    </span>
                    <time className={menu.date} dateTime={new Date(post.time).toISOString()}>
                      {noticeDateFormatter.format(post.time)}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={menu.noticeEmpty}>{error ? '公告暂时无法加载' : posts ? '暂无公告' : '正在加载公告'}</p>
          )}
          <Link className={menu.menuAction} onClick={close} to="/posts">
            <Megaphone aria-hidden size={17} />
            查看全部公告
          </Link>
        </>
      )}
    </ToolbarDisclosure>
  )
}
