import { createContext, useCallback, useContext, useLayoutEffect, useState, type ReactNode } from 'react'
import { useBlocker } from 'react-router'
import { VNextConfirmDialog } from '../../../shared'

// 章节和课后测验可同时有草稿，整个管理端只向路由注册一次拦截。
const Drafts = createContext<Set<symbol> | null>(null)

export function AdminLeaveGuard({ children }: { children: ReactNode }) {
  const [drafts] = useState(() => new Set<symbol>())
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (!drafts.size) return false
    if (currentLocation.pathname !== nextLocation.pathname) return true
    // 练习题编辑与列表共用路径。切换编辑器内的分区不会卸载草稿。
    return new URLSearchParams(currentLocation.search).get('edit') !== new URLSearchParams(nextLocation.search).get('edit')
  })

  return (
    <Drafts.Provider value={drafts}>
      {children}
      {blocker.state === 'blocked' && (
        <VNextConfirmDialog
          open
          title="放弃更改？"
          message="离开将丢弃尚未保存的更改和待上传文件。"
          confirmLabel="放弃更改"
          onClose={blocker.reset}
          onConfirm={() => {
            blocker.proceed()
            // 路由会卸载弹窗，避免确认后再次调用 reset。
            return false
          }}
        />
      )}
    </Drafts.Provider>
  )
}

/** 保存或删除成功后若需立即跳转，先解除当前编辑器的拦截。 */
export function useUnsavedChangesWarning(dirty: boolean) {
  const drafts = useContext(Drafts)
  const [id] = useState(() => Symbol())
  const release = useCallback(() => {
    if (drafts?.delete(id) && !drafts.size) window.removeEventListener('beforeunload', warn)
  }, [drafts, id])

  useLayoutEffect(() => {
    if (!dirty || !drafts) return
    if (!drafts.size) window.addEventListener('beforeunload', warn)
    drafts.add(id)
    return release
  }, [dirty, drafts, id, release])
  return release
}

function warn(event: BeforeUnloadEvent) {
  event.preventDefault()
}
