import { describe, expect, it } from 'vitest'
import { readAllPages } from './readAllPages'

describe('资源列表翻页', () => {
  it('按服务端返回的分页大小读取到最后一页', async () => {
    const values = [1, 2, 3, 4, 5]
    const result = await readAllPages(async (page) => ({
      page,
      pageSize: 2,
      total: values.length,
      items: values.slice((page - 1) * 2, page * 2),
    }))
    expect(result).toEqual(values)
  })

  it('分页大小无效时中止读取', async () => {
    await expect(readAllPages(async (page) => ({ page, pageSize: 0, total: 3, items: [] }))).rejects.toThrow(
      '分页大小无效'
    )
  })

  it('后续页加载失败时不返回残缺列表', async () => {
    await expect(
      readAllPages(async (page) => {
        if (page === 2) throw new Error('加载失败')
        return { page, pageSize: 1, total: 2, items: [1] }
      })
    ).rejects.toThrow('加载失败')
  })
})
