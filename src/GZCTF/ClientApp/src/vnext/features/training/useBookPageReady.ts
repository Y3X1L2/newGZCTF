import { useEffect, type RefObject } from 'react'
import { useLocation, useOutletContext } from 'react-router'

export type BookPageListener = (pathname: string) => void

// 等本次路由的内容提交后再拍第二帧，忽略旧页面的数据刷新。
export function useBookPageReady(ready: boolean) {
  const { pathname } = useLocation()
  const listener = useOutletContext<RefObject<BookPageListener | null> | null>()
  useEffect(() => {
    if (ready) listener?.current?.(pathname)
  }, [listener, pathname, ready])
}
