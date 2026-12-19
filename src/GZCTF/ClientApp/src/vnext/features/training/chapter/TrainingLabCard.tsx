import { Download } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { TrainingCourseChallengeDetailModel } from '@Api'
import { InlineFeedback } from '../../../shared/Interaction'
import { MarkdownContent } from '../../../shared/MarkdownContent'
import { DataState } from '../../../shared/Primitives'
import { safeResourceHref } from '../../../shared/urls'
import { FlagSubmission } from '../../challenge-runtime/FlagSubmission'
import { InstanceControl } from '../../challenge-runtime/InstanceControl'
import { formatFileSize } from '../training'
import styles from './TrainingLabCard.module.css'
import { TrainingLabSheet, type LabSheetProps } from './TrainingLabSheet'
import { useTrainingChallenge } from './trainingChapterApi'
import { useTrainingFlagSubmission } from './useTrainingFlagSubmission'
import { useTrainingInstance } from './useTrainingInstance'

interface TrainingLabCardProps extends LabSheetProps {
  courseId: number
  chapterId: number
  refreshProgress: () => Promise<void>
}

export function TrainingLabCard({ courseId, chapterId, challenge, refreshProgress, ...sheet }: TrainingLabCardProps) {
  const challengeId = challenge.exerciseChallengeId ?? 0
  const challengeRequest = useTrainingChallenge(courseId, chapterId, challengeId, challengeId > 0)
  const detail = challengeRequest.data
  const [flagValue, setFlagValue] = useState('')
  const [activeFlagId, setActiveFlagId] = useState<number | null>(null)

  const updateChallenge = useCallback(
    (next: TrainingCourseChallengeDetailModel) => {
      void challengeRequest.mutate(next, { revalidate: false })
    },
    [challengeRequest]
  )
  const refreshChallenge = useCallback(async () => challengeRequest.mutate(), [challengeRequest])
  const instance = useTrainingInstance({
    courseId,
    chapterId,
    challenge: detail,
    updateChallenge,
    refreshChallenge,
  })
  const flagSubmission = useTrainingFlagSubmission({
    courseId,
    chapterId,
    challenge: detail,
    updateChallenge,
    refreshChallenge,
    onAccepted: refreshProgress,
  })

  useEffect(() => {
    if (activeFlagId || !detail?.flags?.length) return
    setActiveFlagId(detail.flags[0].id ?? null)
  }, [activeFlagId, detail?.flags])

  const solvedFlagIds = useMemo(
    () => new Set(detail?.solved ? (detail.flags ?? []).map((flag, index) => flag.id ?? index + 1) : []),
    [detail?.flags, detail?.solved]
  )
  const pending = detail ? flagSubmission.isPending(detail.id ?? challengeId, activeFlagId, flagValue) : false
  const submissionLocked = detail?.limit && (detail.attempts ?? 0) >= detail.limit ? '该实验的提交次数已用完。' : null
  const attachmentUrl = safeResourceHref(detail?.context?.url)

  const solved = Boolean(detail?.solved || challenge.solved)
  return (
    <TrainingLabSheet {...sheet} challenge={challenge} solved={solved} instance={instance}>
      {!detail && !challengeRequest.error ? (
        <DataState loading title="实验加载中" />
      ) : challengeRequest.error || !detail ? (
        <DataState description="实验配置暂时无法读取，请刷新页面后重试。" title="实验加载失败" />
      ) : (
        <>
          {detail.content ? (
            <MarkdownContent compactHeadings className={styles.labDescription} source={detail.content} />
          ) : null}
          {attachmentUrl ? (
            <a className={styles.attachment} href={attachmentUrl} rel="noreferrer noopener" target="_blank">
              <span className={styles.fileCopy}>
                <Download size={16} aria-hidden />
                <span>
                  <strong>{challenge.attachmentFileName || '下载实验附件'}</strong>
                  <small className={styles.fileSize}>{formatFileSize(detail.context?.fileSize)}</small>
                </span>
              </span>
            </a>
          ) : challenge.hasAttachment ? (
            <InlineFeedback>实验已绑定附件，但当前下载地址暂不可用。</InlineFeedback>
          ) : null}
          <InstanceControl controller={instance} presentation="lab" />
          <FlagSubmission
            presentation="lab"
            activeFlagId={activeFlagId}
            challenge={detail}
            disabledReason={submissionLocked}
            feedback={flagSubmission.feedback}
            onFlagChange={setActiveFlagId}
            onSubmit={() =>
              void flagSubmission.submit({
                challengeId: detail.id ?? challengeId,
                flagId: activeFlagId,
                value: flagValue,
              })
            }
            onValueChange={setFlagValue}
            pending={pending}
            solved={solved}
            solvedFlagIds={solvedFlagIds}
            value={flagValue}
          />
        </>
      )}
    </TrainingLabSheet>
  )
}
