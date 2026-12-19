import { LineSpotTile, type LineSpotName, type SpotPalette } from './spot'
import styles from './LineStamp.module.css'

export const stampSubjects = [
  { name: 'Web', mark: 'web', palette: 'sage' },
  { name: 'Pwn', mark: 'pwn', palette: 'sand' },
  { name: 'Reverse', mark: 'reverse', palette: 'lavender' },
  { name: 'Crypto', mark: 'crypto', palette: 'peach' },
  { name: 'Misc', mark: 'misc', palette: 'sand' },
  { name: 'Forensics', mark: 'forensics', palette: 'sky' },
  { name: 'Mobile', mark: 'mobile', palette: 'peach' },
  { name: 'Blockchain', mark: 'blockchain', palette: 'lavender' },
  { name: 'Hardware', mark: 'hardware', palette: 'sage' },
  { name: 'PPC', mark: 'ppc', palette: 'sky' },
  { name: 'AI', mark: 'ai', palette: 'lavender' },
  { name: 'Pentest', mark: 'pentest', palette: 'peach' },
  { name: 'OSINT', mark: 'osint', palette: 'sand' },
  { name: 'IR', mark: 'ir', palette: 'sage' },
] satisfies { name: string; mark: LineSpotName; palette: SpotPalette }[]

export function stampSubject(category?: string | null) {
  const code = category?.trim().toLowerCase()
  return stampSubjects.find(({ mark }) => mark === code) ?? { mark: 'misc' as const, palette: 'sand' as const }
}

export function LineStamp({ category, size = 'md', className }: {
  category?: string | null
  size?: 'md' | 'sm'
  className?: string
}) {
  const { mark, palette } = stampSubject(category)
  return (
    <span aria-hidden="true" className={[styles.stamp, className].filter(Boolean).join(' ')} data-line-stamp={size}>
      <LineSpotTile icon={mark} palette={palette} />
    </span>
  )
}
