import { useMemo, useState } from 'react'
import { AnswerResult } from '@Api'
import { FlagSubmission } from '../challenge-runtime/FlagSubmission'
import type { ChallengeFeedback } from '../challenge-runtime/types'
import { submitFlag, type ExerciseDetailDto } from './api/practiceApi'

export function PracticeChallengeActions({
  detail,
  refresh,
}: {
  detail: ExerciseDetailDto
  refresh: () => Promise<ExerciseDetailDto | undefined>
}) {
  const [value, setValue] = useState('')
  const [chosenStep, setChosenStep] = useState<number | null>(null)
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState<ChallengeFeedback | null>(null)
  const solvedFlagIds = useMemo(() => new Set(detail.solvedFlagIds ?? []), [detail.solvedFlagIds])
  const flags = detail.flags.map(({ id, orderIndex, customName, description }) => ({
    id,
    orderIndex,
    description: customName || description,
  }))
  const available = flags.filter((flag) => !solvedFlagIds.has(flag.id))
  const activeFlagId = available.find((flag) => flag.id === chosenStep)?.id ?? available[0]?.id ?? flags[0]?.id ?? null

  async function submit() {
    if (!value.trim() || pending || detail.solved) return
    setPending(true)
    setFeedback(null)
    try {
      const result = await submitFlag(detail.id, value, activeFlagId ?? undefined)
      if (result?.status === 'Accepted') {
        setValue('')
        const updated = await refresh()
        if (!updated?.solved) {
          setFeedback({ tone: 'success', message: '回答正确！', result: AnswerResult.Accepted })
        }
      } else if (result?.status === 'WrongAnswer') {
        setFeedback({ tone: 'danger', message: '答案错误，请重试', result: AnswerResult.WrongAnswer })
        if (detail.limit) await refresh()
      } else {
        setFeedback({ tone: 'danger', message: '提交失败', result: 'Error' })
      }
    } catch (error) {
      setFeedback({
        tone: 'danger',
        message: error instanceof Error ? error.message : '提交异常，请稍后再试',
        result: 'Error',
      })
    } finally {
      setPending(false)
    }
  }

  return (
    <FlagSubmission
      activeFlagId={activeFlagId}
      challenge={{ flags, attempts: detail.attempts, limit: detail.limit }}
      disabledReason={detail.limit && detail.attempts >= detail.limit ? '已用完提交次数。' : null}
      feedback={feedback}
      onFlagChange={setChosenStep}
      onSubmit={submit}
      onValueChange={setValue}
      pending={pending}
      solved={detail.solved}
      solvedFlagIds={solvedFlagIds}
      value={value}
    />
  )
}
