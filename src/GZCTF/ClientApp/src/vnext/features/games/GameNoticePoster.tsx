import { X } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useLayoutEffect, useRef } from 'react'
import { IconButton } from '../../shared/Toolbar'
import { LineSpotName, SpotPalette, LineSpotTile } from '../../shared/art/spot'
import styles from './GameNoticePoster.module.css'

export function GameNoticePoster({
  layoutId,
  level,
  onClose,
  text,
  time,
  timestamp,
}: {
  layoutId: string
  level: { label: string; icon: LineSpotName; palette: SpotPalette }
  onClose: () => void
  text: string
  time: number
  timestamp: string
}) {
  const closeButton = useRef<HTMLButtonElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const reducedMotion = useReducedMotion()

  useLayoutEffect(() => closeButton.current?.focus({ preventScroll: true }), [])

  return (
    <>
      <motion.div
        animate={{ opacity: 1 }}
        aria-hidden="true"
        className={styles.scrim}
        exit={{ opacity: 0 }}
        initial={{ opacity: 0 }}
        onClick={onClose}
        transition={{ duration: reducedMotion ? 0 : 0.2 }}
      />
      <motion.article
        className={styles.poster}
        layoutId={layoutId}
        onKeyDown={(event) => {
          if (event.key !== 'Tab') return
          event.preventDefault()
          const content = body.current
          if (document.activeElement === closeButton.current && content && content.scrollHeight > content.clientHeight)
            content.focus()
          else closeButton.current?.focus()
        }}
      >
        <IconButton className={styles.close} label="关闭" onClick={onClose} ref={closeButton}>
          <X aria-hidden="true" size={18} />
        </IconButton>
        <motion.div aria-hidden="true" className={styles.tile} layoutId={`${layoutId}-tile`}>
          <LineSpotTile icon={level.icon} palette={level.palette} />
        </motion.div>
        <motion.div
          animate={{ opacity: 1, y: 0 }}
          className={styles.body}
          exit={{ opacity: 0 }}
          initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
          ref={body}
          tabIndex={-1}
          transition={{ delay: reducedMotion ? 0 : 0.08, duration: reducedMotion ? 0 : 0.2 }}
        >
          <p className={styles.meta}>
            {level.label} ·{' '}
            <time className={styles.time} dateTime={new Date(time).toISOString()}>
              {timestamp}
            </time>
          </p>
          <h3 className={styles.title}>{text}</h3>
        </motion.div>
      </motion.article>
    </>
  )
}
