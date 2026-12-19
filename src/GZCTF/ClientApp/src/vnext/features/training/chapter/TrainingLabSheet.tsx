import { ArrowRight, Check, ChevronDown } from 'lucide-react'
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ChallengeType, EnvironmentType, type TrainingCourseChallengeModel } from '@Api'
import { phaseLabels, RemainingTime } from '../../challenge-runtime/InstanceControl'
import type { RuntimeInstanceController } from '../../challenge-runtime/types'
import styles from './TrainingLabCard.module.css'
import { labAnchor, labTitle } from './trainingChapterDomain'

function challengeTypeLabel(type?: ChallengeType) {
  if (type === ChallengeType.DynamicContainer) return '动态容器'
  if (type === ChallengeType.StaticContainer) return '静态容器'
  if (type === ChallengeType.DynamicAttachment) return '动态附件'
  if (type === ChallengeType.StaticAttachment) return '静态附件'
  return null
}

function environmentLabel(environment?: EnvironmentType) {
  if (environment === EnvironmentType.WindowsVM) return 'Windows'
  if (environment === EnvironmentType.Docker) return 'Docker'
  return null
}

export interface LabSheetProps {
  challenge: TrainingCourseChallengeModel
  index: number
  expanded: boolean
  onToggle?: () => void
  next?: TrainingCourseChallengeModel
}

export function TrainingLabSheet({
  challenge,
  index,
  expanded,
  onToggle,
  next,
  instance,
  solved,
  children,
}: LabSheetProps & { instance: RuntimeInstanceController; solved: boolean; children: ReactNode }) {
  const panelId = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const fold = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const button = trigger.current
    const panel = fold.current
    if (!expanded || !button || !panel || document.activeElement !== button) return
    // A long preceding sheet can pull the focused heading behind the sticky navigation.
    const margin = parseFloat(getComputedStyle(button).scrollMarginTop) || 0
    let frame = 0
    const keepVisible = () => {
      if (document.activeElement !== button) return
      const offset = button.getBoundingClientRect().top - margin
      if (offset < -1) window.scrollBy({ top: offset, behavior: 'instant' })
      if (panel.getAnimations?.().some((a) => a.playState === 'running')) frame = requestAnimationFrame(keepVisible)
    }
    keepVisible()
    return () => cancelAnimationFrame(frame)
  }, [expanded])
  const facts = [
    challenge.isRequired ? '必做' : '选做',
    challenge.category,
    challengeTypeLabel(challenge.type),
    environmentLabel(challenge.environment),
  ]
    .filter(Boolean)
    .join(' · ')
  const running = instance.phase === 'running' || instance.phase === 'extending'
  const header = (
    <>
      <span className={styles.number} data-solved={solved || undefined}>
        {solved ? <Check role="img" aria-label="已完成实验" size={20} /> : String(index + 1).padStart(2, '0')}
      </span>
      <span className={styles.copy}>
        <span className={styles.title}>{labTitle(challenge)}</span>
        <span className={styles.facts}>
          {facts}
          {!expanded && instance.kind !== 'none' && instance.phase !== 'idle' && (
            <span className={styles.runtime}>
              {phaseLabels[instance.phase]}
              {running && instance.closeTime && (
                <>
                  {' '}
                  · <RemainingTime ticking target={instance.closeTime} />
                </>
              )}
            </span>
          )}
        </span>
      </span>
      {onToggle && <ChevronDown aria-hidden size={18} className={styles.arrow} />}
    </>
  )
  return (
    <article className={styles.labItem} data-open={expanded}>
      <h3 className={styles.heading}>
        {onToggle ? (
          <button
            ref={trigger}
            type="button"
            id={labAnchor(challenge)}
            className={styles.labHeader}
            aria-expanded={expanded}
            aria-controls={panelId}
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true })
              onToggle()
            }}
          >
            {header}
          </button>
        ) : (
          <span className={styles.labHeader}>{header}</span>
        )}
      </h3>
      <div ref={fold} id={panelId} className={styles.fold} inert={!expanded} aria-hidden={!expanded}>
        <div className={styles.clip}>
          <div className={styles.content}>
            {children}
            {solved && next && (
              <Link className={styles.next} to={'#' + labAnchor(next)} preventScrollReset>
                下一项实验 · {labTitle(next)} <ArrowRight size={16} aria-hidden />
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
