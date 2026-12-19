import { X } from 'lucide-react'
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react'
import { ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { errorMessage } from './errors'
import { ActionButton, InlineFeedback, type ActionTone } from './Actions'
import { TextField } from './FormControls'
import overlayStyles from './Overlay.module.css'
import paperStyles from './PaperDialog.module.css'

export { ActionButton, ActionLink, InlineFeedback, RefreshButton, type ActionTone } from './Actions'

export type DrawerSide = 'left' | 'right'
export type DrawerSize = 'narrow' | 'medium' | 'wide'
export type DrawerRequestClose = (afterClose?: () => void) => void
type DrawerContent = ReactNode | ((requestClose: DrawerRequestClose) => ReactNode)

const drawerCloseFallbackMs = 1000
let bodyScrollLockCount = 0
let bodyOverflowBeforeLock = ''

export function acquireBodyScrollLock() {
  if (bodyScrollLockCount === 0) {
    bodyOverflowBeforeLock = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }
  bodyScrollLockCount += 1
  return () => {
    bodyScrollLockCount = Math.max(0, bodyScrollLockCount - 1)
    if (bodyScrollLockCount === 0) document.body.style.overflow = bodyOverflowBeforeLock
  }
}

function wrapDialogTab(event: React.KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== 'Tab' || event.defaultPrevented) return
  if (event.target instanceof Element && event.target.closest('dialog') !== event.currentTarget) return
  const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
    'button, a[href], input, select, textarea, [tabindex], [contenteditable="true"], summary'
  )).filter((el) => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') && el.checkVisibility())
  const first = controls[0]
  const last = controls.at(-1)
  if (first && last && document.activeElement === (event.shiftKey ? first : last)) {
    event.preventDefault()
    const target = event.shiftKey ? last : first
    target.focus()
  }
}

interface DialogProps {
  open: boolean
  eyebrow?: ReactNode
  title: ReactNode
  headingAside?: ReactNode
  description?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  className?: string
  wide?: boolean
  closeDisabled?: boolean
  paperTransition?: boolean
  onAfterClose?: () => void
}

export function VNextDialog(props: DialogProps) {
  if (!props.paperTransition) return <DialogSurface {...props} />
  return <AnimatePresence>{props.open && <DialogSurface key="paper" {...props} />}</AnimatePresence>
}

function DialogSurface({
  open, eyebrow, title, headingAside, description, onClose, children, footer, className,
  wide, closeDisabled, paperTransition, onAfterClose,
}: DialogProps) {
  const present = useIsPresent()
  const reduceMotion = useReducedMotion()
  const afterCloseRef = useRef(onAfterClose)
  const closeButton = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => { afterCloseRef.current = onAfterClose }, [onAfterClose])
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      if (paperTransition) closeButton.current?.focus({ preventScroll: true })
    }
    if (!open && dialog.open) dialog.close()
    return () => {
      if (dialog.open) {
        // AnimatePresence retains the native modal and its contents until the paper has settled.
        dialog.close()
        if (paperTransition) afterCloseRef.current?.()
      }
    }
  }, [open, paperTransition])

  useLayoutEffect(() => {
    const dialog = ref.current
    if (paperTransition && present && dialog?.open && !dialog.contains(document.activeElement)) {
      closeButton.current?.focus({ preventScroll: true })
    }
  }, [paperTransition, present])

  useEffect(() => {
    if (!open) return undefined
    return acquireBodyScrollLock()
  }, [open])

  const Surface = paperTransition ? motion.dialog : 'dialog'
  const motionProps = paperTransition ? {
    initial: reduceMotion ? false as const : { opacity: 0, scale: 0.96, y: 10 },
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: { opacity: 0, scale: 0.96, y: 10 },
    transition: { duration: reduceMotion ? 0 : 0.24, ease: [0.16, 1, 0.3, 1] as const },
  } : {}
  const blockClose = closeDisabled || (paperTransition && !present)

  return createPortal(
    <Surface
      {...motionProps}
      data-exiting={paperTransition && !present ? true : undefined}
      aria-describedby={description ? descriptionId : undefined}
      aria-labelledby={titleId}
      className={[overlayStyles.dialog, wide && overlayStyles.dialogWide, paperTransition && paperStyles.paper, className].filter(Boolean).join(' ')}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        if (!blockClose) onClose()
      }}
      onClick={(event) => {
        if (!blockClose && event.currentTarget === event.target) onClose()
      }}
      onKeyDown={wrapDialogTab}
      ref={ref}
    >
      <div className={overlayStyles.dialogPanel} inert={paperTransition && !present}>
        <header className={overlayStyles.dialogHeader}>
          <div className={overlayStyles.dialogHeadingCopy}>
            {eyebrow ? <span className={overlayStyles.dialogEyebrow}>{eyebrow}</span> : null}
            <h2 className={overlayStyles.dialogTitle} id={titleId}>
              {title}
            </h2>
            {description ? (
              <p className={overlayStyles.dialogDescription} id={descriptionId}>
                {description}
              </p>
            ) : null}
          </div>
          {headingAside}
          <button
            ref={closeButton}
            aria-label="关闭"
            className={overlayStyles.dialogClose}
            disabled={blockClose}
            onClick={onClose}
            type="button"
          >
            <X size={19} />
          </button>
        </header>
        <div className={overlayStyles.dialogBody}>{children}</div>
        {footer ? <footer className={overlayStyles.dialogFooter}>{footer}</footer> : null}
      </div>
    </Surface>,
    document.body
  )
}

export function VNextConfirmDialog({
  open,
  title,
  description,
  message,
  confirmLabel = '确认',
  confirmationText,
  onClose,
  onConfirm,
  tone = 'danger',
}: {
  open: boolean
  title: string
  description?: string
  message: ReactNode
  confirmLabel?: string
  confirmationText?: string
  onClose: () => void
  onConfirm: () => boolean | void | Promise<boolean | void>
  tone?: Extract<ActionTone, 'primary' | 'danger'>
}) {
  const [input, setInput] = useState('')
  const [failure, setFailure] = useState('')
  const [confirming, setConfirming] = useState(false)
  const accepted = !confirmationText || input === confirmationText

  useEffect(() => {
    if (!open) {
      setInput('')
      setFailure('')
    }
  }, [open])

  const confirm = async () => {
    if (!accepted || confirming) return
    setFailure('')
    setConfirming(true)
    try {
      const result = await onConfirm()
      if (result !== false) onClose()
    } catch (error) {
      setFailure(errorMessage(error, '操作失败，请重试。'))
    } finally {
      setConfirming(false)
    }
  }

  return (
    <VNextDialog
      closeDisabled={confirming}
      description={description}
      footer={
        <>
          <ActionButton disabled={confirming} onClick={onClose} type="button">
            取消
          </ActionButton>
          <ActionButton disabled={!accepted} loading={confirming} onClick={confirm} tone={tone} type="button">
            {confirming ? '正在处理' : confirmLabel}
          </ActionButton>
        </>
      }
      onClose={() => {
        if (!confirming) onClose()
      }}
      open={open}
      title={title}
    >
      <div className={overlayStyles.confirmContent}>
        <p className={overlayStyles.confirmMessage}>{message}</p>
        {failure && <InlineFeedback tone="danger">{failure}</InlineFeedback>}
        {confirmationText ? (
          <TextField
            autoComplete="off"
            label={`请输入“${confirmationText}”确认`}
            onValueChange={setInput}
            value={input}
          />
        ) : null}
      </div>
    </VNextDialog>
  )
}

export function VNextDrawer({
  open,
  eyebrow,
  title,
  description,
  onClose,
  children,
  footer,
  side = 'right',
  size = 'wide',
  bodyPadding = 'default',
}: {
  open: boolean
  eyebrow?: string
  title: string
  description?: string
  onClose: () => void
  children: DrawerContent
  footer?: DrawerContent
  side?: DrawerSide
  size?: DrawerSize
  bodyPadding?: 'default' | 'none'
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const closeTimeoutRef = useRef<number | null>(null)
  const closeRequestedRef = useRef(false)
  const afterCloseRef = useRef<(() => void) | null>(null)
  const titleId = useId()
  const descriptionId = useId()
  const [drawerState, setDrawerState] = useState<'closed' | 'opening' | 'open' | 'closing'>('closed')

  const finishClose = () => {
    if (!closeRequestedRef.current) return
    closeRequestedRef.current = false
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
    const afterClose = afterCloseRef.current
    afterCloseRef.current = null
    const drawer = ref.current
    if (drawer?.open) drawer.close()
    setDrawerState('closed')
    onClose()
    afterClose?.()
    requestAnimationFrame(() => returnFocusRef.current?.focus())
  }

  const requestClose: DrawerRequestClose = (afterClose) => {
    if (drawerState === 'closing') return
    afterCloseRef.current = afterClose ?? null
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose()
      afterCloseRef.current = null
      afterClose?.()
      return
    }
    closeRequestedRef.current = true
    if (closeTimeoutRef.current !== null) window.clearTimeout(closeTimeoutRef.current)
    setDrawerState('closing')
    closeTimeoutRef.current = window.setTimeout(() => {
      closeTimeoutRef.current = null
      finishClose()
    }, drawerCloseFallbackMs)
  }

  useLayoutEffect(() => {
    const drawer = ref.current
    if (!drawer) return
    if (open) {
      closeRequestedRef.current = false
      if (closeTimeoutRef.current !== null) {
        window.clearTimeout(closeTimeoutRef.current)
        closeTimeoutRef.current = null
      }
      if (!drawer.open) {
        returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        drawer.showModal()
      }
      setDrawerState(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'open' : 'opening')
      return
    }
    if (!open && drawer.open) {
      closeRequestedRef.current = false
      afterCloseRef.current = null
      if (closeTimeoutRef.current !== null) {
        window.clearTimeout(closeTimeoutRef.current)
        closeTimeoutRef.current = null
      }
      drawer.close()
      setDrawerState('closed')
      requestAnimationFrame(() => returnFocusRef.current?.focus())
    }
  }, [open])

  useLayoutEffect(() => {
    const drawer = ref.current
    return () => {
      if (closeTimeoutRef.current !== null) window.clearTimeout(closeTimeoutRef.current)
      if (drawer?.open) drawer.close()
    }
  }, [])

  useEffect(() => {
    if (!open) return undefined
    return acquireBodyScrollLock()
  }, [open])

  return (
    <dialog
      aria-describedby={description ? descriptionId : undefined}
      aria-labelledby={titleId}
      className={`${overlayStyles.drawer} ${overlayStyles[`drawer_${side}`]} ${overlayStyles[`drawer_${size}`]} ${
        drawerState === 'opening'
          ? overlayStyles.drawerOpening
          : drawerState === 'open'
            ? overlayStyles.drawerOpen
            : drawerState === 'closing'
              ? overlayStyles.drawerClosing
              : ''
      }`}
      onCancel={(event) => {
        // 由 portal 打开的内层弹窗也会沿 React 树冒泡取消事件。
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        requestClose()
      }}
      onClick={(event) => {
        if (event.currentTarget === event.target) requestClose()
      }}
      ref={ref}
    >
      <div
        className={`${overlayStyles.drawerPanel} ${
          drawerState === 'opening'
            ? overlayStyles.drawerPanelOpening
            : drawerState === 'closing'
              ? overlayStyles.drawerPanelClosing
              : ''
        }`}
        onAnimationEnd={(event) => {
          if (event.currentTarget !== event.target) return
          if (closeRequestedRef.current) {
            finishClose()
            return
          }
          if (drawerState === 'opening') setDrawerState('open')
        }}
      >
        <header className={overlayStyles.dialogHeader}>
          <div className={overlayStyles.dialogHeadingCopy}>
            {eyebrow ? <span className={overlayStyles.dialogEyebrow}>{eyebrow}</span> : null}
            <h2 className={overlayStyles.dialogTitle} id={titleId}>
              {title}
            </h2>
            {description ? (
              <p className={overlayStyles.dialogDescription} id={descriptionId}>
                {description}
              </p>
            ) : null}
          </div>
          <button
            aria-label="关闭"
            className={overlayStyles.dialogClose}
            onClick={() => requestClose()}
            type="button"
          >
            <X size={19} />
          </button>
        </header>
        <div className={`${overlayStyles.drawerBody} ${bodyPadding === 'none' ? overlayStyles.drawerBodyFlush : ''}`}>
          {typeof children === 'function' ? children(requestClose) : children}
        </div>
        {footer ? (
          <footer className={overlayStyles.dialogFooter}>
            {typeof footer === 'function' ? footer(requestClose) : footer}
          </footer>
        ) : null}
      </div>
    </dialog>
  )
}

/** 通用实体详情侧抽屉：前后台详情预览共用，默认不强制渲染英文 eyebrow。 */
export function DetailDrawer({
  open,
  title,
  description,
  eyebrow,
  onClose,
  children,
  footer,
}: {
  open: boolean
  title: string
  description?: string
  eyebrow?: string
  onClose: () => void
  children: DrawerContent
  footer?: DrawerContent
}) {
  return (
    <VNextDrawer
      description={description}
      eyebrow={eyebrow}
      footer={footer}
      onClose={onClose}
      open={open}
      size="wide"
      title={title}
    >
      {children}
    </VNextDrawer>
  )
}
