import { useRef, useState, type PointerEvent } from 'react'
import { practiceDifficultyLevels, type PracticeCatalog } from './usePracticeCatalog'
import styles from './PracticeDifficultyPicker.module.css'

const last = practiceDifficultyLevels.length - 1
const subdivisions = 8
const ticks = Array.from({ length: last * subdivisions + 1 }, (_, i) => i)

export function PracticeDifficultyPicker({ catalog }: { catalog: PracticeCatalog }) {
  const { level, difficulties, setDifficulty } = catalog
  const range = useRef<HTMLInputElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const cursor = useRef<HTMLElement>(null)
  const pointer = useRef<{ id: number; startX: number; dragging: boolean } | null>(null)
  const [preview, setPreview] = useState<number | null>(null)
  const nearest = preview === null ? level : Math.round(preview)
  const selected = practiceDifficultyLevels.map(({ values }, i) =>
    nearest === i || (nearest === -1 && values.some((value) => difficulties.includes(value))))
  const first = selected.indexOf(true)
  const current = Math.max(0, first)
  const names = practiceDifficultyLevels.filter((_, i) => selected[i]).map(({ label }) => label)
  const tick = preview === null ? null : Math.round(preview * subdivisions)

  // 直接量取两端主刻线的跨度，游标跟手，只有松开时才改变 URL 和题目请求。
  function position(clientX: number) {
    const { left, width } = track.current!.getBoundingClientRect()
    return Math.min(last, Math.max(0, (clientX - left) * last / width))
  }

  function move(event: PointerEvent<HTMLInputElement>) {
    const gesture = pointer.current
    if (gesture?.id !== event.pointerId) return
    // 点击保留滑动过渡，移动超过手指轻微抖动的距离才切换到跟手预览。
    if (!gesture.dragging && Math.abs(event.clientX - gesture.startX) < 3) return
    gesture.dragging = true
    const next = position(event.clientX)
    cursor.current?.style.setProperty('--cursor-index', String(next))
    setPreview(next)
  }

  function finish(commit?: number) {
    pointer.current = null
    cursor.current?.style.removeProperty('--cursor-index')
    setPreview(null)
    if (commit !== undefined && commit !== level) setDifficulty(commit)
  }

  return (
    <div className={styles.scale} data-level={current} data-dragging={preview !== null || undefined}>
      <div className={styles.track} aria-hidden="true" ref={track}>
        {ticks.map((i) => (
          <i className={styles.tick} key={i} data-distance={tick !== null && Math.abs(i - tick) <= 2 ? Math.abs(i - tick) : undefined} />
        ))}
      </div>
      <div className={styles.positions} aria-hidden="true">
        {practiceDifficultyLevels.map(({ label }, i) => (
          <span key={label} className={styles.position}>
            {i !== first && selected[i] && <i className={styles.pointer} />}
          </span>
        ))}
        <i className={styles.cursor} ref={cursor} hidden={first < 0}><i className={styles.pointer} /></i>
      </div>
      <input
        aria-label="题目难度"
        aria-valuetext={nearest < 0 ? '自定义 ' + names.join('、') : practiceDifficultyLevels[current].label}
        className={styles.slider}
        max={last}
        min={0}
        onPointerDown={(event) => {
          if (event.button !== 0 || !event.isPrimary) return
          event.preventDefault()
          event.currentTarget.focus({ preventScroll: true })
          event.currentTarget.setPointerCapture(event.pointerId)
          pointer.current = { id: event.pointerId, startX: event.clientX, dragging: false }
        }}
        onPointerMove={move}
        onPointerUp={(event) => {
          if (pointer.current?.id === event.pointerId) finish(Math.round(position(event.clientX)))
        }}
        onLostPointerCapture={(event) => {
          if (pointer.current?.id === event.pointerId) finish()
        }}
        onKeyDown={(event) => {
          if (pointer.current === null) return
          event.preventDefault()
          if (event.key === 'Escape') finish()
        }}
        onChange={(event) => {
          if (pointer.current === null) setDifficulty(event.currentTarget.valueAsNumber)
        }}
        ref={range}
        step={1}
        type="range"
        value={current}
      />
      {practiceDifficultyLevels.map(({ label }, i) => (
        <button
          aria-pressed={selected[i]}
          className={styles.label}
          key={label}
          onClick={() => {
            range.current?.focus()
            setDifficulty(i)
          }}
          tabIndex={-1}
          type="button"
        >
          {label}
        </button>
      ))}
    </div>
  )
}
