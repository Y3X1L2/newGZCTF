import { ChevronDown, Crown, UserMinus } from 'lucide-react'
import type { Ref } from 'react'
import { Link } from 'react-router'
import type { TeamInfoModel } from '@Api'
import { ActionMenu, DataState } from '../../shared'
import { MemberAvatar } from './TeamAvatar'
import type { TeamConfirmation } from './TeamConfirmationDialog'
import styles from './TeamMembersPanel.module.css'
import type { MemberSpecialties } from './teamStatistics'

export function TeamMembersPanel({
  team,
  isCaptain,
  insights,
  sectionRef,
  onConfirm,
}: {
  team: TeamInfoModel
  isCaptain: boolean
  insights: Record<string, MemberSpecialties>
  sectionRef: Ref<HTMLElement>
  onConfirm: (confirmation: TeamConfirmation) => void
}) {
  return (
    <section aria-label="战队成员" className={styles.roster} ref={sectionRef}>
      {team.members?.length ? (
        team.members.map((member) => {
          const name = member.userName || '未命名用户'
          const id = member.id
          const insight = id ? insights[id] : undefined
          const specialty = insight?.directions.join(' · ')
          const facts = (
            <>
              {specialty && <span>{specialty}</span>}
              {insight?.solvedCount != null && <span>近一年解出 {insight.solvedCount} 题</span>}
            </>
          )
          return (
            <article aria-label={name} key={id ?? name} className={styles.member}>
              <MemberAvatar name={name} src={member.avatar} />
              <div className={styles.copy}>
                <div className={styles.identity}>
                  <h2 className={styles.name}>
                    {id ? (
                      <Link className={styles.link} to={`/users/${id}`}>
                        {name}
                      </Link>
                    ) : (
                      name
                    )}
                    {member.captain && (
                      <span className={styles.role}>
                        <Crown aria-hidden size={14} />
                        队长
                      </span>
                    )}
                  </h2>
                  {isCaptain && id && !member.captain && (
                    <ActionMenu
                      quiet
                      label={`${name}的成员操作`}
                      items={[
                        {
                          label: '移交队长',
                          icon: <Crown size={15} />,
                          onSelect: () => onConfirm({ kind: 'transfer', userId: id, memberName: name }),
                        },
                        {
                          label: '移出战队',
                          icon: <UserMinus size={15} />,
                          danger: true,
                          onSelect: () => onConfirm({ kind: 'kick', userId: id, memberName: name }),
                        },
                      ]}
                    />
                  )}
                </div>
                {member.bio ? (
                  <details className={styles.details}>
                    <summary className={styles.toggle}>
                      <span className={styles.facts}>
                        {!specialty && insight?.solvedCount == null ? '个人简介' : facts}
                      </span>
                      <ChevronDown size={13} aria-hidden className={styles.arrow} />
                    </summary>
                    <p className={styles.bio}>{member.bio}</p>
                  </details>
                ) : (
                  <div className={styles.facts}>{facts}</div>
                )}
              </div>
            </article>
          )
        })
      ) : (
        <DataState title="暂无成员资料" />
      )}
    </section>
  )
}
