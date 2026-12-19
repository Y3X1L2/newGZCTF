import type { TheoryQuestionEditModel } from '@Api'
import useSWR from 'swr'
import { THEORY_LIMIT, theoryAdminApi, theoryAdminKeys } from '../api'

export type TheoryCommands = {
  createQuestion: (draft: TheoryQuestionEditModel) => Promise<unknown>
  updateQuestion: (id: number, draft: TheoryQuestionEditModel) => Promise<unknown>
  removeQuestion: (id: number) => Promise<unknown>
}

function validGameId(gameId: number) {
  return Number.isInteger(gameId) && gameId > 0
}

export function useTheoryQuestions() {
  return useSWR(
    theoryAdminKeys.questions({ count: THEORY_LIMIT }),
    () => theoryAdminApi.listQuestions({ count: THEORY_LIMIT }),
    { revalidateOnFocus: false }
  )
}

export function useTheoryPaper(gameId: number) {
  const result = useSWR(
    validGameId(gameId) ? theoryAdminKeys.paper(gameId) : null,
    () => theoryAdminApi.getPaper(gameId),
    { revalidateOnFocus: false }
  )
  return {
    paper: result.data,
    error: result.error,
    isLoading: result.isLoading,
    isRefreshing: result.isValidating,
    mutate: result.mutate,
  }
}

export function useTheoryResults(gameId: number) {
  const result = useSWR(
    validGameId(gameId) ? theoryAdminKeys.results(gameId) : null,
    () => theoryAdminApi.getResults(gameId),
    { revalidateOnFocus: false }
  )
  return {
    results: result.data,
    error: result.error,
    isLoading: result.isLoading,
    isRefreshing: result.isValidating,
    mutate: result.mutate,
  }
}
