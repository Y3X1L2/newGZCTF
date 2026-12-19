import { type ComponentProps, type ReactNode } from 'react'
import {
  ActionButton,
  DataState,
  CursorPaginationBar,
  DataTable,
  DetailDrawer,
  EditorActionBar,
  EditorSection,
  FilterBar,
  PageHeader,
  PaginationBar,
  ResourceMeter,
  StatusBadge,
  ToolbarGroup,
  type ColumnVisibility,
  type ColumnWidth,
  type DataColumn,
} from '../../../shared'
import styles from './AdminWorkbench.module.css'

export type AdminStatusTone = 'danger' | 'info' | 'neutral' | 'success' | 'warning'
export type AdminColumnWidth = ColumnWidth
export type AdminColumnVisibility = ColumnVisibility
export type AdminDataColumn<T> = DataColumn<T>

/** 后台统一页头：收编进 shared/PageHeader，保持 compact 工程密度与可选 eyebrow。 */
export function AdminPageHeader({
  eyebrow,
  title,
  titleAccessory,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  titleAccessory?: ReactNode
  description?: string
  actions?: ReactNode
}) {
  return <PageHeader titleAccessory={titleAccessory} border={false} actions={actions} density="compact" description={description} eyebrow={eyebrow} title={title} />
}

/** 列表只负责提供内容和页码。首次读取、重试和翻页使用同一套反馈。 */
export function AdminListState({ name, request, errorDescription, pagination, children }: {
  name: string
  errorDescription?: string
  request: { data?: unknown; error?: unknown; mutate: () => Promise<unknown> }
  pagination: ComponentProps<typeof PaginationBar>
  children: ReactNode
}) {
  if (request.error) {
    return (
      <DataState
        title={name + '列表加载失败'}
        description={errorDescription}
        error={request.error}
        action={<ActionButton onClick={() => request.mutate()}>重试</ActionButton>}
      />
    )
  }
  if (!request.data) return <DataState loading title={'正在读取' + name} />
  return (
    <>
      {children}
      <PaginationBar {...pagination} />
    </>
  )
}

export function AdminDangerRow({ title, description, children }: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <div className={styles.dangerRow}>
      <div>
        <strong>{title}</strong>
        <p className={styles.dangerCopy}>{description}</p>
      </div>
      <ToolbarGroup>{children}</ToolbarGroup>
    </div>
  )
}

export {
  CursorPaginationBar,
  DataTable,
  DetailDrawer,
  EditorActionBar as AdminEditorActionBar,
  EditorSection as AdminEditorSection,
  PaginationBar,
  ResourceMeter,
  StatusBadge,
  ToolbarGroup,
}

export function FilterToolbar({ children }: { children: ReactNode }) {
  return <FilterBar className={styles.filters}>{children}</FilterBar>
}
