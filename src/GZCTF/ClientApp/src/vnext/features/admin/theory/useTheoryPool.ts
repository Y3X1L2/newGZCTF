import { useMemo } from 'react'
import type { TheoryQuestionBankItemModel as Question } from '@Api'
import { DEFAULT_THEORY_BANK } from '../../theory/questionModel'

export const bankOf = (item: Question) => item.bankName || DEFAULT_THEORY_BANK
const byName = (a: string, b: string) => a.localeCompare(b, 'zh-CN')

function theoryKnowledge(questions: Question[]) {
  const counts = new Map<string, number>()
  for (const item of questions) {
    for (const tag of new Set(item.tags)) {
      if (tag) counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }
  return [...counts.keys()].sort(byName).map(name => ({ name, detail: counts.get(name) + ' 题' }))
}

export function useTheoryPool(
  questions: Question[] | undefined, query: string, type: string | null, bank: string | Set<string> | null, tag: string | null
) {
  const keyword = query.trim().toLowerCase()
  const banks = useMemo(() => [...new Set(questions?.map(bankOf))].sort(byName)
    .map(value => ({ value, label: value })), [questions])
  const pool = useMemo(() => questions?.filter(item =>
    (!type || item.type === type) && (!bank || (typeof bank === 'string' ? bankOf(item) === bank : bank.has(bankOf(item))))
  ) ?? [], [questions, type, bank])
  const points = useMemo(() => theoryKnowledge(pool), [pool])
  const filtered = useMemo(() => pool.filter(item =>
    (!tag || item.tags?.includes(tag))
    && (!keyword || ['#' + item.id, item.title, item.content, bankOf(item), ...(item.tags ?? [])].join(' ').toLowerCase().includes(keyword))
  ), [pool, tag, keyword])
  return { banks, points, filtered }
}
