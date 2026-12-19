import { memo } from 'react'
import { CartesianGrid, Dot, Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { NodeMetricHistory } from '../api/nodeMetricHistoryApi'
import styles from './NodeTelemetryPanel.module.css'

const historyDateTime = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const shortTime = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
const shortDay = new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit' })

const margin = { top: 12, right: 40, bottom: 12, left: 0 }
const yAxisWidth = 40
const xAxisHeight = 30

function IsolatedSampleDot({
  cx,
  cy,
  stroke,
  index = 0,
  points = [],
}: {
  cx?: number
  cy?: number
  stroke?: string
  index?: number
  points?: { y: number | null }[]
}) {
  if (points[index]?.y == null || points[index - 1]?.y != null || points[index + 1]?.y != null) {
    return null
  }
  return <Dot cx={cx} cy={cy} r={2.5} fill={stroke} />
}

export const NodeHistoryChart = memo(function NodeHistoryChart({ history }: { history: NodeMetricHistory }) {
  const { fromUtc: start, toUtc: end } = history
  const points = history.points.map((point) => ({
    time: point.timestamp,
    cpu: point.cpuLoad === null ? null : point.cpuLoad * 100,
    memory: point.memoryLoad === null ? null : point.memoryLoad * 100,
    nodeCount: point.nodeCount,
  }))
  // 连续曲线无需为每个采样点挂载一个返回 null 的标记。
  const checkIsolatedDots = points.length === 1 || points.some(point => point.cpu === null || point.memory === null)
  const dailyTicks = end - start > 24 * 60 * 60 * 1000
  const intervals = dailyTicks ? 7 : 6
  return (
    <div className={styles.chart}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart
          data={points}
          accessibilityLayer
          margin={margin}
          aria-label="CPU 与内存历史负载"
          aria-description="左右方向键读取数值。"
        >
          <CartesianGrid stroke="var(--yn-color-border)" strokeDasharray="4 5" vertical={false} />
          <XAxis
            dataKey="time"
            type="number"
            domain={[start, end]}
            scale="time"
            ticks={Array.from({ length: intervals + 1 }, (_, index) => start + ((end - start) * index) / intervals)}
            height={xAxisHeight}
            className={styles.chartAxis}
            tickFormatter={dailyTicks ? shortDay.format : shortTime.format}
            minTickGap={20}
            tickLine={false}
            axisLine={{ stroke: 'var(--yn-color-border)' }}
            stroke="var(--yn-color-muted)"
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tickFormatter={(value) => `${value}%`}
            className={styles.chartAxis}
            width={yAxisWidth}
            axisLine={false}
            tickLine={false}
            stroke="var(--yn-color-muted)"
          />
          <Tooltip
            isAnimationActive={false}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className={styles.tooltip} role="status">
                  <span className={styles.tooltipMeta}>{historyDateTime.format(Number(label))}</span>
                  {payload.map((item) => (
                    <span key={item.dataKey}>
                      {item.name} {Number(item.value).toFixed(1)}%
                    </span>
                  ))}
                  <span className={styles.tooltipMeta}>{payload[0].payload.nodeCount} 个节点</span>
                </div>
              ) : null
            }
          />
          <Area
            dataKey="cpu"
            name="CPU"
            stroke="var(--yn-track-sky)"
            fill="var(--yn-track-sky)"
            fillOpacity={0.08}
            strokeWidth={2}
            type="linear"
            dot={checkIsolatedDots && <IsolatedSampleDot />}
            activeDot={{ r: 3 }}
            connectNulls={false}
            isAnimationActive={false}
          />
          <Area
            dataKey="memory"
            name="内存"
            stroke="var(--yn-track-clay)"
            fill="var(--yn-track-clay)"
            fillOpacity={0.08}
            strokeWidth={2}
            strokeDasharray="6 3"
            type="linear"
            dot={checkIsolatedDots && <IsolatedSampleDot />}
            activeDot={{ r: 3 }}
            connectNulls={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
})
