import { useMemo } from 'react'
import { Link } from 'react-router'
import { TrainingCourseEnrollmentStatus, TrainingCourseModel, TrainingCourseProgressStatus } from '@Api'
import { DataState, SectionHeader, SurfaceCard } from '../../shared'
import { PosterImage } from '../../shared/Primitives'
import { GamePoster } from '../games/GamePosterArt'
import { formatGameRange, GameCatalogItem, participationLabel, useGameCatalog } from '../games/gameCatalog'
import { useHomeCourses, useParticipatedGames } from './homeApi'
import styles from './HomeRecentProjects.module.css'

const PROJECT_LIMIT = 3
const GAME_CHECK_LIMIT = 12

interface RecentProject {
  id: string
  art: { seed: number; src?: string | null; tags?: string[] | null; status?: GameCatalogItem['status'] }
  live: boolean
  label: string
  title: string
  subtitle: string
  route: string
  recency: number
  progress?: { done: number; total: number }
}

function remainingLabel(target: number, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((target - now) / 60_000))
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  if (days) return `${days} 天 ${hours} 时`
  if (hours) return `${hours} 时 ${minutes % 60} 分`
  return `${minutes} 分`
}

function courseState(course: TrainingCourseModel) {
  if (course.progressStatus === TrainingCourseProgressStatus.Completed) return '已完成'
  if (course.progressStatus === TrainingCourseProgressStatus.Learning) return '学习中'
  return course.canLearn ? '未开始' : '查看简介'
}

function gameProject(game: GameCatalogItem, now: number): RecentProject {
  const live = game.status === 'ongoing'
  return {
    id: `game-${game.id}`,
    art: { seed: game.id, src: game.poster, status: game.status },
    live,
    label: live ? '赛事 · 进行中' : '赛事 · 已结束',
    title: game.title || `赛事 ${game.id}`,
    subtitle: live
      ? `剩余 ${remainingLabel(game.endsAt, now)} · ${participationLabel(game.limit)}`
      : formatGameRange(game),
    route: `/games/${game.id}`,
    recency: live ? now : game.endsAt,
  }
}

function courseProject(course: TrainingCourseModel): RecentProject {
  const total = course.totalChapterCount ?? course.chapterCount ?? 0
  return {
    id: `course-${course.id}`,
    art: { seed: course.id ?? 0, src: course.coverUrl, tags: course.tags },
    live: false,
    label: `课程 · ${courseState(course)}`,
    title: course.title || `课程 ${course.id}`,
    subtitle: course.summary || '',
    route: `/training/courses/${course.id}`,
    recency: course.lastStudiedAt ?? course.updatedAt ?? 0,
    progress: total > 0 ? { done: course.completedChapterCount ?? 0, total } : undefined,
  }
}

/**
 * 最近参加的项目：报名通过的进行中或已结束赛事（进行中按当前时间，已结束按结束时间），
 * 以及选课通过的课程（按最近学习时间），合并后取最近 3 个。
 */
function useRecentProjects(userId?: string) {
  const gameCatalog = useGameCatalog()
  const courses = useHomeCourses(true)
  const candidates = useMemo(
    () => (gameCatalog.games ?? []).filter((game) => game.status !== 'upcoming').slice(0, GAME_CHECK_LIMIT),
    [gameCatalog.games]
  )
  const participation = useParticipatedGames(
    userId,
    candidates.map((game) => game.id),
    PROJECT_LIMIT
  )
  const items = useMemo(() => {
    const now = Date.now()
    const joined = new Set(participation.data ?? [])
    const games = candidates.filter((game) => joined.has(game.id)).map((game) => gameProject(game, now))
    const enrolled = (courses.data ?? [])
      .filter((course) => course.id && course.enrollmentStatus === TrainingCourseEnrollmentStatus.Approved)
      .map(courseProject)
    return [...games, ...enrolled].sort((left, right) => right.recency - left.recency).slice(0, PROJECT_LIMIT)
  }, [candidates, courses.data, participation.data])

  return {
    items,
    error: gameCatalog.error || participation.error || courses.error,
    loading: gameCatalog.isLoading || participation.isLoading || courses.isLoading,
  }
}

function ChapterProgress({ done, total }: { done: number; total: number }) {
  const completed = Math.max(0, Math.min(total, done))
  return (
    <>
      <span
        className={styles.progress}
        role="progressbar"
        aria-label="已完成章节"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={completed}
      >
        <span
          className={styles.progressFill}
          ref={(fill) => {
            if (fill) fill.style.width = (completed / total) * 100 + '%'
          }}
        />
      </span>
      已完成 {done} / {total} 章
    </>
  )
}

/** 最近参加的项目最多展示三张横卡；左侧封面与对应赛事或课程目录一致。 */
export function HomeRecentProjects({ userId }: { userId?: string }) {
  const projects = useRecentProjects(userId)
  const ready = !projects.loading || Boolean(projects.error)
  const items = ready ? projects.items : []

  return (
    <SurfaceCard className={styles.panel}>
      <SectionHeader title="最近参加的项目" />
      {items.length ? (
        <ul aria-label="最近参加的项目" className={styles.projects}>
          {items.map((item) => (
            <li key={item.id}>
              <Link className={styles.project} to={item.route}>
                <span aria-hidden="true" className={styles.tile}>
                  {item.art.status ? (
                    <GamePoster seed={item.art.seed} src={item.art.src} status={item.art.status} title={item.title} />
                  ) : (
                    <PosterImage alt="" seed={item.art.seed} src={item.art.src} tags={item.art.tags} title={item.title} />
                  )}
                </span>
                <span className={styles.copy}>
                  <span className={styles.title}>{item.title}</span>
                  <span className={styles.details}>
                    <span className={styles.label} data-live={item.live || undefined}>{item.label}</span>
                    {(item.progress || item.subtitle) && <span aria-hidden="true"> · </span>}
                    {item.progress ? <ChapterProgress {...item.progress} /> : item.subtitle}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {items.length && projects.error ? (
        <p className={styles.note} role="status">
          部分项目加载失败，请稍后刷新重试。
        </p>
      ) : null}
      {items.length ? null : projects.error ? (
        <DataState error={projects.error} title="最近参加的项目加载失败" />
      ) : !ready ? (
        <DataState loading title="正在加载最近参加的项目" />
      ) : (
        <p className={styles.empty}>没有最近参加的项目</p>
      )}
    </SurfaceCard>
  )
}
