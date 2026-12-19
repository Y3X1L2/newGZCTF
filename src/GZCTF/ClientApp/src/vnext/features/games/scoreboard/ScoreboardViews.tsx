import { useLayoutEffect, useMemo, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { SurfaceCard } from '../../../shared'
import styles from './ScoreboardViews.module.css'
import { formatStamp, scoreAt, type ScoreSeries } from './scoreboardData'

const clock = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
const day = new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit' })

function tickLabel(time: number, span: number) {
  if (span >= 4 * 86400000) return day.format(time)
  if (span >= 86400000) return formatStamp(time)
  const label = clock.format(time)
  if (span >= 300000) return label.slice(0, 5)
  if (span >= 5000) return label
  return label + '.' + String(new Date(time).getMilliseconds()).padStart(3, '0')
}

function scoreScale(series: ScoreSeries[]) {
  let low = 0,
    high = 0
  for (const line of series) {
    for (const point of line.points) {
      low = Math.min(low, point.score)
      high = Math.max(high, point.score)
    }
  }
  const rawStep = Math.max(1, (high - low) / 4)
  const power = 10 ** Math.floor(Math.log10(rawStep))
  const step = ([1, 2, 5, 10].find((factor) => factor * power >= rawStep) ?? 10) * power
  const min = Math.floor(low / step) * step
  const max = Math.max(min + step, Math.ceil(high / step) * step)
  return Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step)
}

function nearestTimeIndex(times: number[], time: number) {
  let lo = 0,
    hi = times.length - 1
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (times[mid] < time) lo = mid + 1
    else hi = mid
  }
  return lo > 0 && time - times[lo - 1] < times[lo] - time ? lo - 1 : lo
}

function TrendPlot({ series, myTeamId, start }: { series: ScoreSeries[]; myTeamId?: number; start?: number | null }) {
  const [frame, setFrame] = useState<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(720)
  const [cursor, setCursor] = useState<number | null>(null)
  useLayoutEffect(() => {
    if (!frame) return
    if (frame.clientWidth > 0) setWidth(frame.clientWidth)
    if (!window.ResizeObserver) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(Math.round(entry.contentRect.width))
    })
    observer.observe(frame)
    return () => observer.disconnect()
  }, [frame])

  const { times, ticks } = useMemo(
    () => ({
      times: [...new Set(series.flatMap(({ points }) => points.map((point) => point.time)))].sort((a, b) => a - b),
      ticks: scoreScale(series),
    }),
    [series]
  )

  if (!times.length) return <p className={styles.noData}>尚无得分时间记录。</p>
  const first = times[0],
    last = times[times.length - 1]
  // Frame the scoring interval. A long idle period must not squash several real events into a single pixel.
  const pad = first === last ? 30000 : Math.max(1, Math.round((last - first) * 0.025))
  const begin =
    first === last && start && start < first ? start : Math.max(start && start <= first ? start : 0, first - pad)
  const end = last + pad
  const span = end - begin
  const height = width < 500 ? 184 : 214
  const left = 12 + Math.max(...ticks.map((tick) => String(tick).length)) * 7
  const right = width - 9,
    top = 14,
    bottom = height - 29
  const x = (time: number) => left + ((time - begin) / span) * (right - left)
  const y = (score: number) => bottom - ((score - ticks[0]) / (ticks[ticks.length - 1] - ticks[0])) * (bottom - top)
  const selectedIndex = Math.min(cursor ?? times.length - 1, times.length - 1)
  const at = times[selectedIndex]
  const axisCount = width < 520 ? 3 : 5
  const getColor = (line: ScoreSeries, i: number) => (line.team.id === myTeamId ? 'mine' : String(i))
  const lines = series.map((line, i) => ({ ...line, tone: getColor(line, i) }))
  const focusTime = (event: PointerEvent<HTMLDivElement>) => {
    const xx = event.clientX - event.currentTarget.getBoundingClientRect().left
    setCursor(nearestTimeIndex(times, begin + ((xx - left) / (right - left)) * span))
  }
  const keyTime = (event: KeyboardEvent<HTMLDivElement>) => {
    let next = selectedIndex
    switch (event.key) {
      case 'Home':
        next = 0
        break
      case 'End':
        next = times.length - 1
        break
      case 'ArrowLeft':
      case 'ArrowDown':
        next--
        break
      case 'ArrowRight':
      case 'ArrowUp':
        next++
        break
      default:
        return
    }
    event.preventDefault()
    setCursor(Math.min(times.length - 1, Math.max(0, next)))
  }
  const selection = lines.map(({ team, points }) => `${team.name} ${scoreAt(points, at)} 分`).join('，')
  return (
    <div className={styles.plotLayout}>
      <div
        ref={setFrame}
        className={styles.plot}
        role="slider"
        tabIndex={0}
        aria-label="查看各时点队伍得分"
        aria-valuemin={1}
        aria-valuemax={times.length}
        aria-valuenow={selectedIndex + 1}
        aria-valuetext={`${tickLabel(at, span)}，${selection}`}
        onPointerMove={focusTime}
        onPointerDown={focusTime}
        onPointerLeave={() => setCursor(null)}
        onFocus={() => setCursor((current) => current ?? times.length - 1)}
        onBlur={() => setCursor(null)}
        onKeyDown={keyTime}
      >
        <svg aria-hidden="true" focusable="false" className={styles.chart} viewBox={`0 0 ${width} ${height}`}>
          {ticks.map((score) => (
            <g key={score}>
              <line className={styles.guide} x1={left} x2={right} y1={y(score)} y2={y(score)} />
              <text className={styles.axis} x={left - 10} y={y(score) + 4} textAnchor="end">
                {score}
              </text>
            </g>
          ))}
          {Array.from({ length: axisCount }, (_, i) => {
            const time = begin + (i * span) / (axisCount - 1)
            return (
              <text
                className={styles.axis}
                key={i}
                x={x(time)}
                y={height - 6}
                textAnchor={i === 0 ? 'start' : i === axisCount - 1 ? 'end' : 'middle'}
              >
                {tickLabel(time, span)}
              </text>
            )
          })}
          {[...lines]
            .sort((a, b) => Number(a.team.id === myTeamId) - Number(b.team.id === myTeamId))
            .map(({ team, points, tone }) => {
              const path = [
                `M ${left} ${y(0)}`,
                ...points.map((p) => `H ${x(p.time)} V ${y(p.score)}`),
                `H ${right}`,
              ].join(' ')
              return (
                <g key={team.id} data-tone={tone} className={styles.series}>
                  <path className={styles.curve} d={path} />
                  {team.id === myTeamId &&
                    (points.length <= 24 ? points : points.slice(-1)).map((point) => (
                      <circle
                        className={styles.point}
                        key={point.time}
                        cx={x(point.time)}
                        cy={y(point.score)}
                        r={3.5}
                      />
                    ))}
                  {cursor !== null && (
                    <circle
                      className={styles.point}
                      cx={x(at)}
                      cy={y(scoreAt(points, at))}
                      r={team.id === myTeamId ? 4 : 3}
                    />
                  )}
                </g>
              )
            })}
          {cursor !== null && <line className={styles.tracker} x1={x(at)} x2={x(at)} y1={top} y2={bottom} />}
        </svg>
      </div>
      <div className={styles.key} role={cursor !== null ? 'tooltip' : undefined}>
        <div className={styles.keyHead}>
          <span>{cursor === null ? '最后计分' : '时点得分'}</span>
          <span>{tickLabel(at, span)}</span>
        </div>
        <ul className={styles.legend} aria-label="战队图例与时点分数">
          {lines.map(({ team, points, tone, ctfOnly }) => (
            <li key={team.id} className={styles.legendItem} data-tone={tone}>
              <span className={styles.swatch} aria-hidden="true" />
              <span className={styles.legendName}>
                {team.name}
                {ctfOnly ? ' · CTF' : ''}
              </span>
              <strong className={styles.legendScore}>{scoreAt(points, at)}</strong>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export function ScoreTrends({
  series,
  myTeamId,
  start,
  ongoing,
  lastUpdate,
}: {
  series: ScoreSeries[]
  myTeamId?: number
  start?: number | null
  ongoing: boolean
  lastUpdate: number
}) {
  return (
    <SurfaceCard aria-label="前十强得分趋势" className={styles.card}>
      <div className={styles.chartHead}>
        <h2 className={styles.title}>得分走势</h2>
        {ongoing && (
          <span
            className={styles.live}
            role="img"
            aria-label="计分进行中"
            title={lastUpdate > 0 ? '最近更新 ' + formatStamp(lastUpdate) : '计分进行中'}
          />
        )}
      </div>
      <TrendPlot series={series} myTeamId={myTeamId} start={start} />
    </SurfaceCard>
  )
}
