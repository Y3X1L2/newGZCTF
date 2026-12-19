import { ClipboardCheck, LockKeyhole, LogOut, Plus, Search, Settings2, Ticket, UserPlus } from 'lucide-react'
import type { TeamInfoModel } from '@Api'
import { ActionButton, ActionMenu, type ActionMenuItem, PageHeader } from '../../shared'
import { PopoverSelect } from '../../shared/PopoverSelect'
import { TeamAvatar } from './TeamAvatar'
import styles from './TeamDetailHeader.module.css'
import type { useTeamWorkspaceController } from './useTeamWorkspaceController'

export function TeamDetailHeader({
  team,
  controller: c,
}: {
  team: TeamInfoModel
  controller: ReturnType<typeof useTeamWorkspaceController>
}) {
  const choices = (c.teams ?? []).flatMap(({ id, name }) =>
    id == null ? [] : [{ value: String(id), label: name || `战队 ${id}` }]
  )
  const actions: ActionMenuItem[] = []
  if (c.isCaptain) {
    actions.push({ label: '战队设置', icon: <Settings2 size={15} />, onSelect: () => c.setTab('settings') })
  }
  actions.push(
    { label: '创建战队', icon: <Plus size={15} />, onSelect: () => c.setEntryAction('create') },
    { label: '搜索公开战队', icon: <Search size={15} />, onSelect: () => c.setEntryAction('search') },
    { label: '邀请码加入', icon: <Ticket size={15} />, onSelect: () => c.setEntryAction('code') }
  )
  if (c.isMember && !c.isCaptain) {
    actions.push({
      label: '退出战队',
      danger: true,
      separator: true,
      icon: <LogOut size={15} />,
      onSelect: () => c.setConfirmation({ kind: 'leave' }),
    })
  }

  return (
    <div className={styles.masthead}>
      <TeamAvatar large team={team} />
      <PageHeader
        border={false}
        title={team.name || `战队 ${team.id}`}
        titleAccessory={
          <>
            {team.locked && (
              <span className={styles.lock}>
                <LockKeyhole size={13} aria-hidden />
                已锁定
              </span>
            )}
            {choices.length > 1 && (
              <PopoverSelect
                label="切换战队"
                triggerLabel={<span className={styles.switchLabel}>切换战队</span>}
                options={choices}
                value={String(team.id)}
                onChange={(id) => c.selectTeam(Number(id))}
              />
            )}
          </>
        }
        description={
          team.bio?.trim() ? (
            <span className={styles.manifesto}>{team.bio}</span>
          ) : c.isCaptain ? (
            <button className={styles.write} onClick={() => c.setTab('settings')} type="button">
              写下战队宣言 →
            </button>
          ) : undefined
        }
      />
      <div className={styles.actions}>
        {c.isCaptain && (
          <>
            <ActionButton
              icon={<UserPlus size={15} />}
              shape="pill"
              size="sm"
              tone="primary"
              onClick={() => c.setTab('invite')}
            >
              邀请队员
            </ActionButton>
            <ActionButton
              icon={<ClipboardCheck size={15} />}
              shape="pill"
              size="sm"
              onClick={() => c.setTab('requests')}
            >
              入队申请{c.pendingRequestCount != null && ` (${c.pendingRequestCount})`}
            </ActionButton>
          </>
        )}
        <ActionMenu label="更多战队操作" items={actions} />
      </div>
    </div>
  )
}
