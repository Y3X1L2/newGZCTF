import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import styles from './PopoverSelect.module.css'

type Option = { value: string; label: string }
type Props = {
  label: string
  value: string | ReadonlySet<string>
  options: readonly Option[]
  onChange: (value: string) => void
  shape?: 'pill' | 'rounded'
  triggerLabel?: ReactNode
  disabled?: boolean
  required?: boolean
}

export function PopoverSelect({ label, value, options, onChange, triggerLabel, disabled, required, shape = 'pill' }: Props) {
  const listId = useId()
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(0)
  const multiple = typeof value !== 'string'
  const isSelected = (item: Option) => multiple ? value.has(item.value) : item.value === value
  const selected = options.findIndex(isSelected)
  const active = Math.min(cursor, options.length - 1)
  const expanded = open && !disabled && options.length > 0
  const show = () => {
    setCursor(Math.max(0, selected))
    setOpen(true)
  }
  const commit = (option: Option) => {
    if (!multiple) setOpen(false)
    button.current?.focus()
    onChange(option.value)
  }

  useLayoutEffect(() => {
    if (!expanded) return
    const panel = list.current!
    const anchor = button.current!
    // A top-layer popover stays inside the enclosing disclosure/dialog's DOM focus boundary.
    panel.showPopover?.()
    const place = () => {
      const box = anchor.getBoundingClientRect()
      const inset = 8
      const below = document.documentElement.clientHeight - box.bottom - inset
      const above = box.top - inset
      const flip = below < panel.scrollHeight && above > below
      panel.dataset.side = flip ? 'top' : 'bottom'
      panel.style.setProperty('--select-room', Math.max(0, (flip ? above : below) - 4) + 'px')
      panel.style.setProperty('--select-anchor-width', box.width + 'px')
      const rightBound = document.documentElement.clientWidth - panel.offsetWidth - inset
      panel.style.setProperty('--select-left', Math.max(inset, Math.min(box.left, rightBound)) + 'px')
      panel.style.setProperty('--select-top', (flip ? box.top - panel.offsetHeight - 4 : box.bottom + 4) + 'px')
    }
    place()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    observer?.observe(anchor)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [expanded, options.length])

  useLayoutEffect(() => {
    if (!expanded || !list.current) return
    const panel = list.current
    const item = panel.children[active] as HTMLElement | undefined
    if (!item) return
    const bottom = item.offsetTop + item.offsetHeight
    if (active === 0) panel.scrollTop = 0
    else if (active === panel.children.length - 1) panel.scrollTop = panel.scrollHeight - panel.clientHeight
    else if (item.offsetTop < panel.scrollTop) panel.scrollTop = item.offsetTop
    else if (bottom > panel.scrollTop + panel.clientHeight) panel.scrollTop = bottom - panel.clientHeight
  }, [expanded, active])

  useEffect(() => {
    if (!expanded) return
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [expanded])

  function keyboard(event: KeyboardEvent<HTMLButtonElement>) {
    const key = event.key
    if (key === 'Escape' && expanded) {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
    } else if (key === 'Tab') setOpen(false)
    else if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(key)) {
      event.preventDefault()
      if (!expanded) show()
      if (key === 'Home') setCursor(0)
      else if (key === 'End') setCursor(options.length - 1)
      else if (expanded && (key === 'Enter' || key === ' ')) commit(options[active])
      else if (expanded) setCursor(Math.max(0, Math.min(options.length - 1, active + (key === 'ArrowDown' ? 1 : -1))))
    }
  }
  return (
    <div className={styles.root} data-shape={shape} ref={root}>
      <button
        type="button"
        value={multiple ? undefined : value}
        role="combobox"
        aria-label={label}
        aria-expanded={expanded}
        aria-required={required}
        aria-controls={expanded ? listId : undefined}
        aria-haspopup="listbox"
        aria-activedescendant={expanded ? listId + '-' + active : undefined}
        disabled={disabled || !options.length}
        ref={button}
        onBlur={(event) => {
          if (event.relatedTarget && !root.current?.contains(event.relatedTarget)) setOpen(false)
        }}
        onClick={() => (expanded ? setOpen(false) : show())}
        onKeyDown={keyboard}
        className={styles.trigger}
      >
        <span className={styles.caption}>{triggerLabel ?? options[selected]?.label ?? label}</span>
        <ChevronDown size={15} aria-hidden className={styles.arrow} />
      </button>
      {expanded && (
        <div
          popover={typeof HTMLElement.prototype.showPopover === 'function' ? 'manual' : undefined}
          ref={list}
          id={listId}
          role="listbox"
          aria-multiselectable={multiple || undefined}
          aria-label={label}
          className={styles.panel}
        >
          {options.map((option, i) => (
            <div
              role="option"
              aria-selected={isSelected(option)}
              id={listId + '-' + i}
              key={option.value}
              className={styles.option}
              data-active={active === i || undefined}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => commit(option)}
            >
              <span>{option.label}</span>
              {isSelected(option) && <Check size={16} aria-hidden />}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
