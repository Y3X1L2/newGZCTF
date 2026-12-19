import { Pin } from 'lucide-react'
import { StatusBadge } from '../../shared/Primitives'
import styles from './PostMeta.module.css'

const stamp = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function PinnedBadge() {
  return (
    <StatusBadge className={styles.pin} icon={<Pin size={12} />} tone="warning">
      置顶
    </StatusBadge>
  )
}

export function PostMeta({
  author,
  tags,
  time,
  pinned,
}: {
  author?: string | null
  tags?: string[] | null
  time: number
  pinned?: boolean
}) {
  return (
    <span className={styles.byline}>
      {pinned && <PinnedBadge />}
      <span>{author || '平台管理员'}</span>
      <time className={styles.stamp} dateTime={new Date(time).toISOString()}>
        {stamp.format(time)}
      </time>
      {tags?.map((tag, index) => (
        <span className={styles.tag} key={`${index}-${tag}`}>
          {tag}
        </span>
      ))}
    </span>
  )
}
