import { LoaderCircle, RefreshCw } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link, type LinkProps } from 'react-router'
import { IconButton } from './Toolbar'
import styles from './Interaction.module.css'

export type ActionTone = 'primary' | 'secondary' | 'danger' | 'ghost'

interface ActionAppearance {
  tone?: ActionTone
  shape?: 'rounded' | 'pill'
  size?: 'sm' | 'md' | 'field'
  icon?: ReactNode
}

function actionClasses(tone: ActionTone, className?: string) {
  return [styles.actionButton, styles[`actionButton_${tone}`], className].filter(Boolean).join(' ')
}

export function ActionLink({
  tone = 'secondary', shape = 'rounded', size = 'md', icon, className, children, ...props
}: LinkProps & ActionAppearance) {
  return (
    <Link {...props} className={actionClasses(tone, className)} data-shape={shape} data-size={size}>
      {icon}{children}
    </Link>
  )
}

type ButtonAction = (event: React.MouseEvent<HTMLButtonElement>) => unknown

function useButtonAction(onClick?: ButtonAction, disabled?: boolean, loading = false) {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const pendingRef = useRef(false)
  const busy = loading || pending
  const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || loading || pendingRef.current) {
      event.preventDefault()
      return
    }
    setFailed(false)
    try {
      const result = onClick?.(event)
      if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
        pendingRef.current = true
        setPending(true)
        await result
      }
    } catch {
      // Feature controllers own domain errors. Keep an uncaught action failure visible too.
      setFailed(true)
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  const feedback = (
    <>
      {busy ? (
        <span className={styles.actionAnnouncement} role="status">
          正在处理，请稍候
        </span>
      ) : null}
      {failed ? (
        <span className={styles.actionError} role="alert">
          操作未完成，请重试。
        </span>
      ) : null}
    </>
  )
  return { busy, handleClick, feedback }
}

export function ActionButton({
  children,
  tone = 'secondary',
  shape = 'rounded',
  size = 'md',
  icon,
  className,
  loading = false,
  loadingLabel,
  disabled,
  onClick,
  ...props
}: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & ActionAppearance & {
  loading?: boolean
  loadingLabel?: string
  onClick?: ButtonAction
}) {
  const { busy, handleClick, feedback } = useButtonAction(onClick, disabled, loading)
  return (
    <>
      <button
        {...props}
        aria-busy={busy || undefined}
        className={actionClasses(tone, className)}
        data-shape={shape}
        data-size={size}
        disabled={disabled || busy}
        onClick={handleClick}
      >
        {busy ? (
          <LoaderCircle
            aria-hidden="true"
            className={`${styles.actionSpinner} ${!icon && !loadingLabel ? styles.actionSpinnerOverlay : ''}`}
            size={16}
          />
        ) : (
          icon
        )}
        <span className={busy && !icon && !loadingLabel ? styles.actionLabelPending : undefined}>
          {busy && loadingLabel ? loadingLabel : children}
        </span>
      </button>
      {feedback}
    </>
  )
}

export function RefreshButton({
  label = '刷新', onRefresh, disabled, iconOnly, size = 'md', shape = 'rounded', ...attributes
}: {
  label?: string
  onRefresh: () => unknown
  disabled?: boolean
  iconOnly?: boolean
  size?: 'sm' | 'md'
  shape?: 'rounded' | 'pill'
  'data-autofocus'?: boolean
}) {
  const [turning, setTurning] = useState(false)
  const { busy, handleClick, feedback } = useButtonAction(() => {
    setTurning(true)
    return onRefresh()
  }, disabled)

  // 减少动效时没有旋转事件，只短暂保持高亮。请求锁始终跟随实际请求。
  useEffect(() => {
    if (!turning) return
    const finish = () => setTurning(false)
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches) {
      const timer = window.setTimeout(finish, 240)
      return () => window.clearTimeout(timer)
    }
    // 中途切换系统偏好会取消当前动画，不再触发 animationiteration。
    motion.addEventListener('change', finish)
    return () => motion.removeEventListener('change', finish)
  }, [turning])

  const refreshing = turning || busy
  const props = {
    ...attributes,
    'data-refreshing': refreshing || undefined,
    'aria-busy': busy || undefined,
    'aria-disabled': busy || undefined,
    disabled: disabled && !busy,
    onClick: handleClick,
  }
  const icon = (
    <RefreshCw
      aria-hidden
      size={size === 'sm' ? 15 : 16}
      className={refreshing ? styles.refreshSpin : undefined}
      onAnimationIteration={busy ? undefined : () => setTurning(false)}
    />
  )
  return (
    <>
      {iconOnly ? (
        <IconButton {...props} className={styles.refresh} label={label} size={size} tone="ghost">{icon}</IconButton>
      ) : (
        <button {...props} className={actionClasses('secondary', styles.refresh)} data-shape={shape} data-size={size} type="button">
          {icon}{label}
        </button>
      )}
      {feedback}
    </>
  )
}

export function InlineFeedback({
  tone = 'neutral',
  children,
}: {
  tone?: 'success' | 'danger' | 'neutral'
  children: ReactNode
}) {
  return (
    <div
      aria-live={tone === 'danger' ? 'assertive' : 'polite'}
      className={`${styles.feedback} ${styles[`feedback_${tone}`]}`}
      role={tone === 'danger' ? 'alert' : 'status'}
    >
      {children}
    </div>
  )
}
