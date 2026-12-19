import type { KnowledgePoint } from '../../shared'
import type { ExerciseCatalogPageDto } from './api/practiceApi'

export function publicTags(tags?: string[] | null) {
  return [...new Set((tags ?? []).map((tag) => tag.trim()).filter((tag) => tag && !/^training:/i.test(tag)))]
}

export function exerciseKnowledge(data?: ExerciseCatalogPageDto): KnowledgePoint[] {
  if (!data) return []
  // 分页时只展示接口返回的索引，避免把本页数量当成全部题数。
  if (data.items.length !== data.total) {
    return publicTags(data.tags).sort((a, b) => a.localeCompare(b, 'zh-CN')).map(name => ({ name }))
  }

  const rows = new Map<string, { categories: Set<string>; count: number }>()
  for (const item of data.items) {
    for (const tag of publicTags(item.tags)) {
      const row = rows.get(tag) ?? { categories: new Set<string>(), count: 0 }
      row.count++
      if (item.category) row.categories.add(item.category)
      rows.set(tag, row)
    }
  }
  return [...rows].sort(([a], [b]) => a.localeCompare(b, 'zh-CN')).map(([name, row]) => ({
    name, detail: [[...row.categories].join('、'), row.count + ' 题'].filter(Boolean).join('　'),
  }))
}
