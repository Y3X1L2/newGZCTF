import { StatusBadge } from '../../../shared'
import { gameLifecycleMeta, type GameLifecycle } from './gamePresentation'

export function GameStatus({ status, hidden }: { status: GameLifecycle; hidden?: boolean }) {
  const meta = gameLifecycleMeta(status)
  return (
    <>
      <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
      {hidden && <StatusBadge tone="warning">隐藏</StatusBadge>}
    </>
  )
}
