import { Check, Flag, Send } from 'lucide-react'
import { FormEvent, useId } from 'react'
import { ActionButton, InlineFeedback } from '../../shared/Interaction'
import { SectionHeader } from '../../shared/Primitives'
import styles from './FlagSubmission.module.css'
import { ChallengeFeedback, FlagChallengeState, FlagStep } from './types'

function flagLabel(flag: FlagStep, index: number) {
  return flag.description?.trim() || `Flag ${flag.orderIndex ?? index + 1}`
}

export function FlagSubmission({
  challenge,
  presentation = 'default',
  value,
  activeFlagId,
  solvedFlagIds,
  solved,
  disabledReason,
  pending,
  feedback,
  onValueChange,
  onFlagChange,
  onSubmit,
}: {
  challenge: FlagChallengeState
  presentation?: 'default' | 'workbench' | 'lab'
  value: string
  activeFlagId: number | null
  solvedFlagIds: Set<number>
  solved: boolean
  disabledReason: string | null
  pending: boolean
  feedback: ChallengeFeedback | null
  onValueChange: (value: string) => void
  onFlagChange: (flagId: number) => void
  onSubmit: () => void
}) {
  const titleId = useId()
  const flags = challenge.flags ?? []
  const hasMultipleFlags = flags.length > 1
  const attempts = challenge.attempts ?? 0
  const remaining = challenge.limit ? Math.max(0, challenge.limit - attempts) : null

  const compact = presentation !== 'default'
  const locked = solved || Boolean(disabledReason) || pending
  const canSubmit = Boolean(value.trim()) && !locked

  const submitForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (canSubmit) onSubmit()
  }

  return (
    <section aria-label={compact ? '作答' : undefined}
      aria-labelledby={presentation === 'default' ? titleId : undefined}
      className={styles.flagSection} data-presentation={presentation}>
      {remaining !== null && <small className={styles.attempts}>剩余 {remaining} 次</small>}

      {hasMultipleFlags ? (
        <div aria-label="Flag 步骤" className={styles.steps} role="group">
          {flags.map((flag, index) => {
            const id = flag.id ?? index + 1
            const isSolved = solvedFlagIds.has(id)
            return (
              <button
                aria-label={isSolved ? flagLabel(flag, index) + '，已解出' : undefined}
                aria-pressed={activeFlagId === id}
                className={styles.step}
                data-solved={isSolved || undefined}
                disabled={isSolved}
                key={id}
                onClick={() => onFlagChange(id)}
                type="button"
              >
                {isSolved ? (
                  <Check aria-hidden="true" className={styles.stepIcon} size={15} />
                ) : (
                  <Flag aria-hidden="true" className={styles.stepIcon} size={15} />
                )}
                <span className={styles.stepText}>{flagLabel(flag, index)}</span>
              </button>
            )
          })}
        </div>
      ) : null}

      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      {solved ? <InlineFeedback tone="success">该题目已经完成。</InlineFeedback> : null}
      {disabledReason ? <InlineFeedback>{disabledReason}</InlineFeedback> : null}

      <form className={styles.form} onSubmit={submitForm}>
        {!compact && (
          <div className={styles.formTitle}>
            <SectionHeader title={<span id={titleId}>提交 Flag</span>} />
          </div>
        )}
        <label className={styles.field}>
          <span aria-hidden="true" className={styles.prompt}>
            $
          </span>
          <input
            aria-label="Flag 内容"
            autoComplete="off"
            autoCapitalize="none"
            className={styles.input}
            disabled={locked}
            onChange={(event) => onValueChange(event.currentTarget.value)}
            placeholder="flag{...}"
            spellCheck={false}
            type="text"
            value={value}
          />
        </label>
        <ActionButton
          className={
            presentation === 'workbench' ? styles.workbenchSubmit : presentation === 'lab' ? styles.labSubmit : undefined
          }
          disabled={!canSubmit}
          shape={presentation === 'lab' ? 'rounded' : 'pill'}
          icon={<Send size={16} />}
          loading={pending}
          tone="primary"
          type="submit"
        >
          {pending ? '判题中' : compact ? '提交 Flag' : '提交'}
        </ActionButton>
      </form>
    </section>
  )
}
