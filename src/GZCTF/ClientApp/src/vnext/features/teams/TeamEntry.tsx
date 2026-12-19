import { KeyRound, Plus, Search } from 'lucide-react'
import { ActionButton, ActionLink, GuidanceBanner } from '../../shared'
import styles from './TeamsPage.module.css'
import type { TeamEntryAction } from './teamTypes'

const entryActions = [
  { id: 'search', label: '搜索公开战队', Icon: Search },
  { id: 'code', label: '邀请码加入', Icon: KeyRound },
  { id: 'create', label: '创建战队', Icon: Plus },
] as const

export function TeamEntry({ onAction }: { onAction?: (action: TeamEntryAction) => void }) {
  return (
    <GuidanceBanner
      label="组建或加入战队"
      illustration="paper-plane"
      actions={entryActions.map(({ id, label, Icon }) => {
        const icon = <Icon aria-hidden size={16} />
        const tone = id === 'search' ? 'primary' : 'secondary'
        return onAction ? (
          <ActionButton key={id} icon={icon} onClick={() => onAction(id)} shape="pill" tone={tone}>
            {label}
          </ActionButton>
        ) : (
          <ActionLink
            key={id}
            icon={icon}
            shape="pill"
            tone={tone}
            to={`/account/login?returnUrl=${encodeURIComponent(`/teams?action=${id}`)}`}
          >
            {label}
          </ActionLink>
        )
      })}
    >
      <h2 className={styles.entryTitle}>组建或加入战队</h2>
      <p className={styles.entryDescription}>
        {onAction
          ? '你还没有加入战队。可以寻找队友、使用收到的邀请码，或组建自己的队伍。'
          : '登录后可以组建参赛队伍、寻找公开战队，或使用队长提供的邀请码加入。'}
      </p>
    </GuidanceBanner>
  )
}
