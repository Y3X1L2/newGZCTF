import { ChevronDown } from 'lucide-react'
import { LayoutGroup, motion } from 'motion/react'
import { useId, useState } from 'react'
import { Link, useLocation } from 'react-router'
import type { MarkdownOutlineItem } from '../../../shared/MarkdownContent'
import styles from './TrainingChapterOutline.module.css'

export function TrainingChapterOutline({
  sections,
  active,
  onSelect,
}: {
  sections: MarkdownOutlineItem[]
  active?: string
  onSelect?: () => void
}) {
  const group = useId()
  const { pathname, search } = useLocation()
  const [showLabs, setShowLabs] = useState(true)
  const hasLabs = sections.some(({ id }) => id.startsWith('chapter-lab-'))
  const current = !showLabs && active?.startsWith('chapter-lab-') ? 'chapter-labs' : active
  if (!sections.length) return null
  return (
    <LayoutGroup id={group}>
      <nav className={styles.outline} aria-label="本章小节">
        <h2 className={styles.title}>本章小节</h2>
        <ol className={styles.items}>
          {sections.map(({ id, level, label }) => (
            <li key={id} className={styles.item} hidden={!showLabs && id.startsWith('chapter-lab-')}>
              <Link
                className={styles.link}
                data-level={level}
                aria-current={id === current ? 'location' : undefined}
                to={{ pathname, search, hash: '#' + encodeURIComponent(id) }}
                preventScrollReset
                onClick={onSelect}
              >
                {id === current && (
                  <motion.span
                    layoutId="chapter-toc-active"
                    className={styles.marker}
                    aria-hidden
                    transition={{ type: 'spring', stiffness: 420, damping: 38 }}
                  />
                )}
                {label}
              </Link>
              {hasLabs && id === 'chapter-labs' && (
                <button
                  type="button"
                  className={styles.disclosure}
                  aria-label="实验目录"
                  aria-expanded={showLabs}
                  onClick={() => setShowLabs(!showLabs)}
                >
                  <ChevronDown className={styles.arrow} size={15} aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </LayoutGroup>
  )
}
