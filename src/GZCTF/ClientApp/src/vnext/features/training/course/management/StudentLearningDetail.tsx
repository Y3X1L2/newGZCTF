import { memo } from 'react'
import { TheoryAnswerSheetStatus, TrainingCourseStudentLearningDetailModel } from '@Api'
import { SectionHeader } from '../../../../shared/Primitives'
import styles from './StudentLearningDetail.module.css'

export const StudentLearningDetail = memo(function StudentLearningDetail({
  detail,
}: {
  detail: TrainingCourseStudentLearningDetailModel
}) {
  return (
    <div className={styles.learningDetail}>
      <p className={styles.summary}>
        章节完成 {detail.completedChapterCount ?? 0} / {detail.totalChapterCount ?? 0}
        {' · '}实验完成 {detail.challengeSolvedCount ?? 0} / {detail.challengeTotalCount ?? 0}
        {' · '}理论通过 {detail.theoryPassedCount ?? 0} / {detail.theoryTotalCount ?? 0}
        {' · '}理论得分 {detail.theoryScore ?? 0} / {detail.theoryMaxScore ?? 0}
      </p>
      <div className={styles.chapterDetails}>
        {(detail.chapters ?? []).map((chapter) => (
          <article className={styles.chapter} key={chapter.chapterId}>
            <SectionHeader
              title={chapter.title || `章节 ${chapter.chapterId}`}
              description={`阅读进度 ${chapter.readPercent ?? 0}%`}
              actions={
                <span>
                  {chapter.completedAt ? '已完成' : '未完成'}
                </span>
              }
            />
            {chapter.theory ? (
              <section>
                <h4>理论作业</h4>
                <p>
                  {chapter.theory.status === TheoryAnswerSheetStatus.Submitted
                    ? `得分 ${chapter.theory.score ?? 0} / ${chapter.theory.totalScore ?? 0}`
                    : '尚未最终提交'}
                </p>
                {(chapter.theory.answers ?? []).length ? (
                  <div className={styles.answerList}>
                    {chapter.theory.answers?.map((answer, index) => (
                      <div className={styles.answer} key={answer.questionId ?? index}>
                        <span>
                          {index + 1}. {answer.title || answer.content || '未命名题目'}
                        </span>
                        <span>
                          {answer.isCorrect ? '正确' : '错误'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}
            {(chapter.challenges ?? []).length ? (
              <section>
                <h4>实例题</h4>
                <div className={styles.answerList}>
                  {chapter.challenges?.map((challenge) => (
                    <div className={styles.answer} key={challenge.exerciseChallengeId}>
                      <span>
                        {challenge.displayTitle || challenge.title || `题目 ${challenge.exerciseChallengeId}`}
                      </span>
                      <span>
                        {challenge.solved ? '已完成' : '未完成'}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  )
})
