import { LogOut } from 'lucide-react'
import { useLocation, useSearchParams } from 'react-router'
import { ActionButton, ActionLink } from '../../shared/Interaction'
import { useVNextPageTitle } from '../../shared/useVNextPageTitle'
import { useAccountLogout, useCurrentAccount } from '../account/useCurrentAccount'
import { AuthPanel } from './AuthShell'
import { pendingReason, safeReturnUrl } from './authDomain'

const pendingCopy = {
  approval: {
    title: '等待管理员审核',
    description: '账户申请已经提交。审核通过后，可使用注册时的用户名和密码登录。',
  },
  'email-verification': {
    title: '检查验证邮件',
    description: '验证邮件已经发出。完成邮箱验证后即可进入平台。',
  },
  unknown: {
    title: '账户状态待确认',
    description: '当前账户尚未完成认证，请返回登录页重新检查状态。',
  },
}

export function PendingPage() {
  useVNextPageTitle('账户待确认')
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const account = useCurrentAccount()
  const logout = useAccountLogout()
  const reason = pendingReason(searchParams.get('reason'))
  const copy = pendingCopy[reason]
  const returnUrl = safeReturnUrl(searchParams.get('returnUrl'))
  const state = location.state as { userName?: string } | null
  const loginUrl = `/account/login?returnUrl=${encodeURIComponent(returnUrl)}${
    state?.userName ? `&userName=${encodeURIComponent(state.userName)}` : ''
  }`

  return (
    <AuthPanel
      description={copy.description}
      title={copy.title}
    >
      <ActionLink replace shape="pill" to={loginUrl} tone="primary">重新登录检查</ActionLink>
      {account.isAuthenticated ? (
        <ActionButton icon={<LogOut aria-hidden="true" size={17} />} onClick={() => void logout({ redirectTo: '/account/login' })} shape="pill" type="button">
          退出当前账户
        </ActionButton>
      ) : null}
    </AuthPanel>
  )
}
