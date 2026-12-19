import { useEffect, useState } from 'react'
import { useSWRConfig } from 'swr'
import { instanceAdminApi, type GlobalInstanceInventory, type GlobalInstanceItem } from '../api'
import { canDestroyInstance, resourceKey } from './instancePresentation'

export function useInstanceRemoval(inventory: GlobalInstanceInventory | undefined, refresh: () => Promise<unknown>) {
  const { mutate } = useSWRConfig()
  const [pending, setPending] = useState<GlobalInstanceItem[]>([])

  // 仅在原节点返回完整的运行列表后清除等待状态。切换节点或读取失败都不能视作已销毁。
  useEffect(() => {
    if (!inventory || !pending.length) return
    const coveredNodes = inventory.source === 'legacy-containers' ? ['legacy'] : inventory.loadedNodeIds
    const active = new Set(inventory.items.filter((item) => item.isActive).map(resourceKey))
    const remaining = pending.filter((item) => !coveredNodes.includes(item.nodeId) || active.has(resourceKey(item)))
    if (remaining.length !== pending.length) setPending(remaining)
  }, [inventory, pending])

  function isPending(item: GlobalInstanceItem) {
    return pending.some((target) => resourceKey(target) === resourceKey(item))
  }

  async function remove(item: GlobalInstanceItem) {
    if (isPending(item) || !canDestroyInstance(item)) return false
    await instanceAdminApi.destroy(item)
    setPending((current) => [...current, item])
    await Promise.all([
      refresh(),
      mutate((key) => Array.isArray(key) && key[0] === 'vnext:admin:node-resources' && key[1] === item.nodeId),
    ])
  }

  return { isPending, remove }
}
