import { ArrowLeft, ArrowRight, Download, Paperclip, RotateCcw } from 'lucide-react'
import { useRef, useState } from 'react'
import { useParams } from 'react-router'
import {
  ActionLink,
  DataState,
  EditorSection,
  EditorialPlate,
  IconButton,
  MarkdownContent,
  PageHeader,
  PageShell,
} from '../../shared'
import { PwnedStamp } from '../../shared/art/FieldMarks'
import { safeResourceHref } from '../../shared/urls'
import { useVNextPageTitle } from '../../shared/useVNextPageTitle'
import { InstanceControl } from '../challenge-runtime/InstanceControl'
import { ChallengeArt } from '../games/challenges/ChallengeArt'
import { PracticeChallengeActions } from './PracticeChallengeActions'
import styles from './PracticeChallengePage.module.css'
import { useExerciseDetail, type ExerciseDetailDto } from './api/practiceApi'
import { publicTags } from './exerciseKnowledge'
import { practiceDifficultyLevels } from './usePracticeCatalog'
import { usePracticeInstance, type PracticeInstanceProps } from './usePracticeInstance'
import { usePracticeSheet, useSheetBar } from './usePracticeSheet'

function fileName(href: string) {
  try {
    const name = decodeURIComponent(new URL(href, window.location.origin).pathname.split('/').at(-1) ?? '')
    return name.includes('.') ? name : ''
  } catch {
    return ''
  }
}

function exerciseFiles(detail: ExerciseDetailDto) {
  return [
    { key: 'exercise', label: '题目附件', href: detail.context.url, size: detail.context.fileSize },
    ...detail.flags
      .filter((flag) => flag.attachmentUrl !== detail.context.url)
      .map((flag) => ({
        key: 'flag-' + flag.id,
        label: flag.customName || flag.description || 'Flag ' + (flag.orderIndex + 1) + ' 附件',
        href: flag.attachmentUrl,
        size: flag.attachmentFileSize,
      })),
  ].flatMap((file) => {
    const href = safeResourceHref(file.href)
    return href ? [{ ...file, href }] : []
  })
}

function ExerciseResources({ detail }: { detail: ExerciseDetailDto }) {
  const files = exerciseFiles(detail)
  if (!files.length) return null
  return (
    <ul className={styles.files} aria-label="题目附件">
      {files.map(({ key, label, href, size }) => {
        const name = fileName(href)
        const bytes = size == null ? '' : size < 1024 ? size + ' B' : Math.ceil(size / 1024) + ' KB'
        return (
          <li key={key}>
            <a
              className={styles.file}
              href={href}
              aria-label={[label, name, bytes].filter(Boolean).join(' · ')}
              download
              rel="noreferrer noopener"
              target="_blank"
            >
              <Paperclip aria-hidden size={16} />
              <span className={styles.fileName}>{key === 'exercise' && name ? name : label}</span>
              {bytes && <small className={styles.fileInfo}>{bytes}</small>}
              <Download aria-hidden className={styles.download} size={16} />
            </a>
          </li>
        )
      })}
    </ul>
  )
}

function PracticeMachine(props: PracticeInstanceProps) {
  const instance = usePracticeInstance(props)
  return <InstanceControl controller={instance} presentation="practice" />
}

function PracticeSheet({ detail, refresh, catalog, readFailed }: PracticeInstanceProps & { catalog: string }) {
  const [replay, setReplay] = useState(0)
  const tools = useSheetBar()
  const answer = useSheetBar()
  const alreadySolved = useRef(detail.solved)
  const level = practiceDifficultyLevels.findIndex(({ values }) => values.includes(detail.difficulty))
  const difficulty = practiceDifficultyLevels[level]?.label ?? detail.difficulty
  const hasMachine = detail.type === 'StaticContainer' || detail.type === 'DynamicContainer'
  return (
    <PageShell className={styles.page} gap="lg">
      <nav className={styles.navigation} aria-label="返回上级页面">
        <ActionLink to={catalog} icon={<ArrowLeft size={16} />} size="sm" shape="pill">
          返回题库
        </ActionLink>
        <div className={styles.ruler} aria-hidden data-level={level} />
        {detail.solved && (
          <IconButton label="重放盖章" tone="ghost" onClick={() => setReplay((n) => n + 1)}>
            <RotateCcw size={16} />
          </IconButton>
        )}
      </nav>
      <PageHeader
        title={detail.title}
        border={false}
        illustration={
          <EditorialPlate slot="challenge-category" className={styles.plate}>
            <ChallengeArt category={detail.category} />
          </EditorialPlate>
        }
        eyebrow={
          <span className={styles.metadata}>
            {detail.category && <span className={styles.category}>{detail.category}</span>}
            {difficulty && <span>{difficulty}</span>}
            {publicTags(detail.tags).map((tag) => (
              <span key={tag}>#{tag}</span>
            ))}
          </span>
        }
      />
      <div className={styles.resources} ref={tools}>
        <ExerciseResources detail={detail} />
        {hasMachine && <PracticeMachine readFailed={readFailed} detail={detail} refresh={refresh} />}
      </div>
      <article aria-label="题面" className={styles.article}>
        <MarkdownContent source={detail.content || '暂无题目说明。'} />
        {Boolean(detail.hints?.length) && (
          <EditorSection title="题目提示">
            <ol className={styles.hints}>
              {detail.hints?.map((hint, index) => (
                <li className={styles.hint} key={index}>
                  <MarkdownContent source={hint} />
                </li>
              ))}
            </ol>
          </EditorSection>
        )}
      </article>
      <div className={styles.answer} ref={answer}>
        {detail.solved ? (
          <div className={styles.receipt}>
            <PwnedStamp key={replay} animate={!alreadySolved.current || replay > 0} size={112} />
            <div className={styles.result} role="status">
              <h2 className={styles.solved}>已解出</h2>
              <span>
                {[detail.category, difficulty, detail.attempts > 0 && '提交 ' + detail.attempts + ' 次']
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
            <ActionLink shape="pill" to={catalog}>
              继续练习
              <ArrowRight size={16} />
            </ActionLink>
          </div>
        ) : (
          <PracticeChallengeActions detail={detail} refresh={refresh} />
        )}
      </div>
    </PageShell>
  )
}

export function PracticeChallengePage() {
  const { id } = useParams()
  const exerciseId = Number(id)
  const valid = Number.isSafeInteger(exerciseId) && exerciseId > 0
  const { data: detail, error, mutate } = useExerciseDetail(valid ? exerciseId : 0)
  const catalog = usePracticeSheet(Boolean(detail || error || !valid))
  useVNextPageTitle(detail?.title ?? '练习题目')
  if (!valid || !detail) {
    const loading = valid && !error
    return (
      <PageShell>
        <nav aria-label="返回上级页面">
          <ActionLink to={catalog} icon={<ArrowLeft size={16} />} size="sm" shape="pill">
            返回题库
          </ActionLink>
        </nav>
        <DataState
          loading={loading}
          title={loading ? '题目加载中' : '无法打开题目'}
          description={loading ? '正在读取练习题面。' : '题目不存在、尚未开放或当前账户没有查看权限。'}
        />
      </PageShell>
    )
  }
  return (
    <PracticeSheet readFailed={Boolean(error)} key={exerciseId} detail={detail} refresh={mutate} catalog={catalog} />
  )
}
