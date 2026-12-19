import { ChevronRight } from 'lucide-react'
import { motion } from 'motion/react'
import { type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from 'react'
import { Link } from 'react-router'
import { DataState } from './Primitives'
import styles from './DataView.module.css'

export type ColumnWidth = 'compact' | 'medium' | 'wide'
export type ColumnVisibility = 'always' | 'tablet' | 'desktop' | 'wide'

export interface DataColumn<T> {
  id: string
  header: ReactNode
  render: (row: T) => ReactNode
  cellClassName?: string
  width?: ColumnWidth
  visibility?: ColumnVisibility
  align?: 'left' | 'right'
}

/**
 * 开放画布发丝线列表：默认无背景填充与外框圆角，仅以 1px 暖灰横线分隔。
 * dimSiblings 开启后在支持悬停的设备上呈现 Anthropic 同级退让焦点效果。
 */
export function HairlineList({
  children,
  dimSiblings = true,
  className,
  ...props
}: {
  children: ReactNode
  dimSiblings?: boolean
  className?: string
} & React.HTMLAttributes<HTMLUListElement>) {
  return (
    <ul
      {...props}
      className={className ? `${styles.hairlineList} ${className}` : styles.hairlineList}
      data-dim-siblings={dimSiblings ? 'true' : undefined}
    >
      {children}
    </ul>
  )
}

export function HairlineItem({
  to,
  onClick,
  leading,
  meta,
  title,
  summary,
  trailing,
  layout,
  children,
  className,
}: {
  to?: string
  onClick?: () => void
  leading?: ReactNode
  meta?: ReactNode
  title?: ReactNode
  summary?: ReactNode
  trailing?: ReactNode
  layout?: 'position'
  children?: ReactNode
  className?: string
}) {
  const Row = layout ? motion.li : 'li'
  const interactive = Boolean(to || onClick)
  const content = children ?? (
    <>
      {leading ? <div className={styles.hairlineLeading}>{leading}</div> : null}
      <div className={styles.hairlineBody}>
        {title ? <div className={styles.hairlineTitle}>{title}</div> : null}
        {summary ? <p className={styles.hairlineSummary}>{summary}</p> : null}
        {meta ? <div className={styles.hairlineMeta}>{meta}</div> : null}
      </div>
      <div className={styles.hairlineTrailing}>
        {trailing ?? (interactive ? <ChevronRight aria-hidden="true" className={styles.hairlineArrow} size={18} /> : null)}
      </div>
    </>
  )

  return (
    <Row
      className={className ? `${styles.hairlineRow} ${className}` : styles.hairlineRow}
      data-interactive={interactive || undefined}
      layout={layout}
    >
      {to ? (
        <Link className={styles.hairlineAction} to={to}>
          {content}
        </Link>
      ) : onClick ? (
        <button className={styles.hairlineAction} onClick={onClick} type="button">
          {content}
        </button>
      ) : (
        <div className={styles.hairlineStatic}>{content}</div>
      )}
    </Row>
  )
}

function interactiveTarget(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest('a, button, input, select, textarea, label'))
}

/** 统一工程数据表：前后台共用，支持 compact/comfortable 密度、响应式隐藏列、同级退让与键盘行激活。 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  rowRef,
  rowClassName,
  onRowClick,
  onRowHover,
  emptyTitle = '暂无数据',
  emptyDescription = '当前条件下没有可展示的记录。',
  density = 'compact',
  dimSiblings = false,
}: {
  caption: string
  columns: DataColumn<T>[]
  rows: T[]
  rowKey: (row: T) => string | number
  rowRef?: (row: T) => Ref<HTMLTableRowElement> | undefined
  rowClassName?: (row: T) => string | undefined
  onRowClick?: (row: T) => void
  onRowHover?: (row: T | null) => void
  emptyTitle?: string
  emptyDescription?: string
  density?: 'compact' | 'comfortable'
  dimSiblings?: boolean
}) {
  if (!rows.length) return <DataState description={emptyDescription} title={emptyTitle} />

  const activate = (row: T, event: MouseEvent<HTMLTableRowElement>) => {
    if (!onRowClick || interactiveTarget(event.target)) return
    onRowClick(row)
  }

  const activateWithKeyboard = (row: T, event: KeyboardEvent<HTMLTableRowElement>) => {
    if (event.target !== event.currentTarget || !onRowClick || (event.key !== 'Enter' && event.key !== ' ')) return
    event.preventDefault()
    onRowClick(row)
  }

  return (
    <div className={styles.tableFrame}>
      <table
        className={styles.dataTable}
        data-density={density}
        data-dim-siblings={dimSiblings ? 'true' : undefined}
      >
        <caption className={styles.tableCaption}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                className={styles.tableHeadCell}
                data-align={column.align}
                data-visibility={column.visibility ?? 'always'}
                data-width={column.width ?? 'medium'}
                key={column.id}
                scope="col"
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              className={[styles.tableRow, rowClassName?.(row)].filter(Boolean).join(' ')}
              data-clickable={Boolean(onRowClick) || undefined}
              key={rowKey(row)}
              ref={rowRef?.(row)}
              onClick={(event) => activate(row, event)}
              onPointerEnter={onRowHover && (() => onRowHover(row))}
              onPointerLeave={onRowHover && (() => onRowHover(null))}
              onFocus={onRowHover && (() => onRowHover(row))}
              onBlur={onRowHover && (() => onRowHover(null))}
              onKeyDown={(event) => activateWithKeyboard(row, event)}
              tabIndex={onRowClick || onRowHover ? 0 : undefined}
            >
              {columns.map((column) => (
                <td
                  className={[styles.tableCell, column.cellClassName].filter(Boolean).join(' ')}
                  data-align={column.align}
                  data-visibility={column.visibility ?? 'always'}
                  data-width={column.width ?? 'medium'}
                  key={column.id}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
