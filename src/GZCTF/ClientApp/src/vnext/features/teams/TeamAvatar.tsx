import { Aperture, Compass, Orbit, Waypoints } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { TeamInfoModel } from '@Api'
import styles from './TeamAvatar.module.css'

const emblems = [Compass, Aperture, Orbit, Waypoints]

function AvatarMedia({ src, fallback }: { src?: string | null; fallback: ReactNode }) {
  const [failed, setFailed] = useState(false)
  if (src && !failed) return <img className={styles.image} alt="" onError={() => setFailed(true)} src={src} />
  return <>{fallback}</>
}

export function TeamAvatar({ team, large = false }: { team: TeamInfoModel; large?: boolean }) {
  const Emblem = emblems[Math.abs(team.id ?? 0) % emblems.length]
  return (
    <span aria-hidden="true" className={styles.avatar} data-large={large || undefined}>
      <AvatarMedia key={team.avatar} fallback={<Emblem size={large ? 50 : 20} strokeWidth={1.4} />} src={team.avatar} />
    </span>
  )
}

export function MemberAvatar({ name, src }: { name?: string | null; src?: string | null }) {
  return (
    <span aria-hidden="true" className={styles.avatar} data-member>
      <AvatarMedia key={src} fallback={name?.trim().slice(0, 2).toUpperCase() || 'YY'} src={src} />
    </span>
  )
}
