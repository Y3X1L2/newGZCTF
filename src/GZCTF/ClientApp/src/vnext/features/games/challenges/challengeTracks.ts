import type { ChallengeInfo } from '@Api'
import styles from './ChallengeTracks.module.css'

export const trackTheme = styles.theme
export type ChallengeStatus = 'all' | 'unsolved' | 'solved'

export interface ChallengeGroup {
  category: string
  challenges: ChallengeInfo[]
}

const directions = [
  ['Web', 'sage'],
  ['Crypto', 'amber'],
  ['Pwn', 'clay'],
  ['Reverse', 'violet'],
  ['Forensics', 'sky'],
  ['OSINT', 'sky'],
  ['IR', 'sky'],
  ['Misc', 'oat'],
  ['Hardware', 'oat'],
  ['PPC', 'oat'],
  ['AI', 'oat'],
  ['Blockchain', 'oat'],
  ['Mobile', 'oat'],
  ['Pentest', 'oat'],
] as const

function direction(category?: string | null) {
  return directions.find(([name]) => name.toLowerCase() === category?.toLowerCase())
}

export function trackTone(category?: string | null) {
  return category ? (direction(category)?.[1] ?? 'oat') : 'all'
}

export function trackCode(category: string) {
  return direction(category)?.[0] ?? category
}

export function trackOrder(category: string) {
  const index = directions.findIndex(([name]) => name.toLowerCase() === category.toLowerCase())
  return index < 0 ? directions.length : index
}
