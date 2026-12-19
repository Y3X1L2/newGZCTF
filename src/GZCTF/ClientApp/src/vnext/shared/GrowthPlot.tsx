import { useMemo, useState } from 'react'
import styles from './GrowthPlot.module.css'
import { buildTrendGeometry, type TrendSample } from './chartGeometry'

const dateFormat = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
const shortDate = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', timeZone: 'UTC' })
const day = (date: string) => new Date(date + 'T00:00:00Z')

type GrowthSample = TrendSample & { event?: { label: string; onSelect: () => void } }

export function GrowthPlot({
  trend,
  metric = '累计个人解题',
  monthly = false,
}: {
  trend: GrowthSample[]
  metric?: string
  monthly?: boolean
}) {
  const geometry = useMemo(() => buildTrendGeometry(trend), [trend])
  const [cursor, setCursor] = useState<number | null>(null)
  const last = trend.length - 1
  const index = cursor === null ? last : Math.min(last, cursor)
  const active = geometry.points[index]
  if (!active) return null
  const event = trend[index].event
  const reading = (monthly && !event ? shortDate : dateFormat).format(day(active.point.date))
  const hasEvents = trend.some((sample) => sample.event)
  return (
    <div className={styles.trendLayout} data-monthly={monthly || undefined}>
      <div className={styles.plot}>
        <svg
          aria-label={`${metric}趋势，当前 ${reading} 共 ${active.point.cumulativeSolved} 题`}
          aria-keyshortcuts={event ? 'ArrowLeft ArrowRight Enter' : 'ArrowLeft ArrowRight'}
          className={styles.trendChart}
          role={hasEvents ? 'group' : 'img'}
          tabIndex={0}
          viewBox="0 0 720 220"
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect()
            const ratio = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width))
            setCursor(Math.round(ratio * last))
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && event.target === event.currentTarget) trend[index].event?.onSelect()
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            setCursor(Math.max(0, Math.min(last, index + (event.key === 'ArrowLeft' ? -1 : 1))))
          }}
        >
          {[50, 100, 150, 196].map((y) => (
            <line className={styles.trendGrid} key={y} x1="0" x2="720" y1={y} y2={y} />
          ))}
          {last > 0 && <polygon className={styles.trendArea} points={geometry.area} />}
          <polyline className={styles.trendLine} points={geometry.line} />
          <line className={styles.trendCursor} x1={active.x} x2={active.x} y1="16" y2="196" />
          {monthly &&
            geometry.points.map(({ x, y, point }, i) => {
              const marker = trend[i].event
              if (!marker) return <circle key={i} className={styles.pin} cx={x} cy={y} r="4.5" />
              const label = point.date + ' · ' + marker.label
              return (
                <g
                  key={i}
                  className={styles.marker}
                  transform={`translate(${x} ${y})`}
                  role="button"
                  aria-label={label}
                  tabIndex={0}
                  onFocus={() => setCursor(i)}
                  onPointerMove={(e) => {
                    e.stopPropagation()
                    setCursor(i)
                  }}
                  onClick={marker.onSelect}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      marker.onSelect()
                    }
                  }}
                >
                  <title>{label}</title>
                  <rect x="-15" y="-32" width="34" height="44" fill="transparent" />
                  <path d="M0 -28 L17 -28 L13 -22 L17 -16 H0Z" className={styles.flag} />
                  <line y2="-28" className={styles.pole} />
                  <circle r="6" className={styles.pin} />
                </g>
              )
            })}
          {!event && <circle className={styles.trendDot} cx={active.x} cy={active.y} r="5" />}
        </svg>
        {monthly && last > 0 && (
          <div className={styles.axisDates} aria-hidden="true">
            <span>{shortDate.format(day(trend[0].date))}</span>
            <span>{shortDate.format(day(trend[last].date))}</span>
          </div>
        )}
      </div>
      <div className={styles.trendReading} aria-live="polite">
        <span>{reading}</span>
        <strong className={styles.count}>{active.point.cumulativeSolved}</strong>
        <small>{metric}</small>
        {event ? (
          <button className={styles.event} type="button" onClick={event.onSelect}>
            {event.label}
          </button>
        ) : (
          <span className={styles.delta}>
            {monthly ? '当月新增' : '当日新增'} {active.point.delta}
          </span>
        )}
      </div>
    </div>
  )
}
