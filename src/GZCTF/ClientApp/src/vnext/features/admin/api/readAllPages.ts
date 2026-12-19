import type { NumberPage } from './contracts'

/** 接口可能下调请求的每页条数，后续页数以首个响应为准。 */
export async function readAllPages<T>(read: (page: number) => Promise<NumberPage<T>>) {
  const first = await read(1)
  if (first.total === 0) return first.items
  if (!Number.isInteger(first.pageSize) || first.pageSize <= 0) throw new Error('列表分页大小无效。')
  const pages = Math.ceil(first.total / first.pageSize)
  const items = [...first.items]
  for (let page = 2; page <= pages; page++) {
    const next = await read(page)
    items.push(...next.items)
  }
  return items
}
