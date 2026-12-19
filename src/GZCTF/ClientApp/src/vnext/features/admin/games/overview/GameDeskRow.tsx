import { ChevronRight } from 'lucide-react'
import { HairlineItem } from '../../../../shared'
import styles from './GameDesk.module.css'

interface GameDeskRowProps {
  title: string
  summary: string
  action: string
  to: string
  request?: { error?: unknown; isLoading: boolean }
}

export function GameDeskRow({ title, summary, action, to, request }: GameDeskRowProps) {
  const detail = request?.error ? '读取失败' : request?.isLoading ? '正在读取…' : summary
  return (
    <HairlineItem
      to={to}
      title={<span className={styles.label}>{title}</span>}
      meta={<span className={request?.error ? styles.failure : styles.detail}>{detail}</span>}
      trailing={<span className={styles.action}>{action}<ChevronRight aria-hidden size={15} /></span>}
    />
  )
}
