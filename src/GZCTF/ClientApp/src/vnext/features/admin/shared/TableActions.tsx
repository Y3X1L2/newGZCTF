import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { IconButton, ToolbarGroup } from '../../../shared'

export function EditDeleteActions({ name, onEdit, onDelete, disabled, deleteDisabled, children }: {
  name: string
  onEdit: () => void
  onDelete: () => void
  disabled?: boolean
  deleteDisabled?: boolean
  children?: ReactNode
}) {
  return (
    <ToolbarGroup inline>
      {children}
      <IconButton label={'编辑 ' + name} size="sm" shape="rounded" tone="ghost" disabled={disabled} onClick={onEdit}>
        <Pencil size={16} />
      </IconButton>
      <IconButton label={'删除 ' + name} size="sm" shape="rounded" tone="ghost" data-danger
        disabled={disabled || deleteDisabled} onClick={onDelete}>
        <Trash2 size={16} />
      </IconButton>
    </ToolbarGroup>
  )
}

export function ReorderButtons({ name, index, count, disabled, onMove }: {
  name: string
  index: number
  count: number
  disabled?: boolean
  onMove: (direction: -1 | 1) => void
}) {
  return (
    <>
      <IconButton label={'上移 ' + name} size="sm" tone="ghost" disabled={disabled || index === 0}
        onClick={() => onMove(-1)}><ArrowUp size={15} /></IconButton>
      <IconButton label={'下移 ' + name} size="sm" tone="ghost" disabled={disabled || index === count - 1}
        onClick={() => onMove(1)}><ArrowDown size={15} /></IconButton>
    </>
  )
}
