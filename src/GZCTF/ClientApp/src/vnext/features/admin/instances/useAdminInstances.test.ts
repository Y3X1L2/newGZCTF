import { describe, expect, it } from 'vitest'
import { adminInstancesKey } from './useAdminInstances'

describe('实例查询范围', () => {
  it('等待节点列表，历史记录还需选定节点', () => {
    expect(adminInstancesKey(undefined, { status: 'active' }, false)).toBeNull()
    expect(adminInstancesKey([], { status: 'history' }, false)).toBeNull()
  })

  it('节点列表读取失败时，只有全部运行实例可使用传统容器列表', () => {
    expect(adminInstancesKey(undefined, { status: 'active' }, true)).toContain('legacy')
    expect(adminInstancesKey(undefined, { status: 'active', nodeId: '2' }, true)).toBeNull()
    expect(adminInstancesKey(undefined, { status: 'history', nodeId: '2' }, true)).toBeNull()
  })
})
