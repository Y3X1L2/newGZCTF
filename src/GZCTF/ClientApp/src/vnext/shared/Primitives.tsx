import { ArrowRight } from 'lucide-react'
import { ReactNode, useState } from 'react'
import { Link } from 'react-router'
import styles from './Primitives.module.css'
import stateStyles from './StatePrimitives.module.css'
import { SchematicPlate, type SchematicKind } from './art/SchematicPlate'
import { posterSeed, type PosterTheme } from './art/spot'
import { CraftedSpot, type CraftedSpotKind } from './art/CraftedSpot'
import { coursePoster } from './art/coursePoster'

/** 统一页面刊头：支持叙事大图版与紧凑工程态，eyebrow 可选（禁止机械英文装饰标签）。 */
export function PageHeader({
  eyebrow,
  title,
  titleAccessory,
  description,
  actions,
  illustration,
  density = 'editorial',
  placement,
  border = true,
}: {
  eyebrow?: ReactNode
  title: ReactNode
  titleAccessory?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  illustration?: ReactNode
  density?: 'editorial' | 'compact'
  placement?: 'module'
  border?: boolean
}) {
  return (
    <header
      className={styles.pageHeading}
      data-border={border ? 'true' : 'false'}
      data-density={density}
      data-placement={placement}
      data-illustrated={illustration ? 'true' : undefined}
    >
      <div className={styles.pageCopy}>
        {eyebrow ? <span className={styles.eyebrow}>{eyebrow}</span> : null}
        {titleAccessory ? (
          <div className={styles.titleGroup}>
            <h1 className={styles.pageTitle}>{title}</h1>
            {titleAccessory}
          </div>
        ) : (
          <h1 className={styles.pageTitle}>{title}</h1>
        )}
        {description ? <p className={styles.pageDescription}>{description}</p> : null}
      </div>
      {actions ? <div className={styles.pageActions}>{actions}</div> : null}
      {illustration ? <div className={styles.pageIllustration}>{illustration}</div> : null}
    </header>
  )
}

export const PageHeading = PageHeader

/** 统一分节标题：支持可选副标题、右置跳转链接或自定义操作。 */
export function SectionHeader({
  eyebrow,
  title,
  description,
  actions,
  route,
  routeLabel,
}: {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  route?: string
  routeLabel?: string
}) {
  return (
    <header className={styles.sectionHeading}>
      <div className={styles.sectionCopy}>
        {eyebrow ? <span className={styles.eyebrow}>{eyebrow}</span> : null}
        <h2 className={styles.sectionTitle}>{title}</h2>
        {description ? <p className={styles.sectionDescription}>{description}</p> : null}
      </div>
      {actions ? (
        <div className={styles.sectionActions}>{actions}</div>
      ) : route && routeLabel ? (
        <Link className={styles.sectionLink} to={route}>
          {routeLabel}
          <ArrowRight size={16} />
        </Link>
      ) : null}
    </header>
  )
}

export const SectionHeading = SectionHeader

export type StatusTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral' | 'accent'

/** 统一状态徽章：前后台共用，语义色彩克制，支持可选图标与轻量脉冲指示。 */
export function StatusBadge({
  children,
  tone = 'neutral',
  icon,
  pulse = false,
  className,
}: {
  children: ReactNode
  tone?: StatusTone
  icon?: ReactNode
  pulse?: boolean
  className?: string
}) {
  return (
    <span
      className={className ? `${stateStyles.statusPill} ${className}` : stateStyles.statusPill}
      data-icon={Boolean(icon) || undefined}
      data-pulse={pulse || undefined}
      data-tone={tone}
    >
      {icon ? (
        <i aria-hidden="true" className={stateStyles.statusIcon}>
          {icon}
        </i>
      ) : null}
      {children}
    </span>
  )
}

export const StatusPill = StatusBadge

export function DataState<T>({
  title,
  description,
  loading = false,
  spot,
  data,
  error,
  action,
  children,
}: {
  title?: string
  description?: string
  loading?: boolean
  spot?: Extract<CraftedSpotKind, 'unlock-key' | 'scan-sheet' | 'node-cursor'>
  data?: T | null
  error?: unknown
  /** 空状态或受限状态下的下一步操作，例如登录。 */
  action?: ReactNode
  children?: ReactNode
}) {
  if (data) return <>{children}</>
  const stateTitle = title ?? (error ? '加载失败' : loading ? '正在加载' : '暂无数据')
  const stateDescription = description ?? (error ? '数据暂时无法读取，请稍后重试。' : '当前没有可显示的内容。')
  return (
    <div
      aria-label={loading ? undefined : stateTitle}
      className={stateStyles.dataState}
      role={loading ? 'status' : 'group'}
    >
      {loading ? (
        <span aria-hidden="true" className={stateStyles.loadingMark}>
          <i className={stateStyles.loadingDot} />
          <i className={stateStyles.loadingDot} />
          <i className={stateStyles.loadingDot} />
        </span>
      ) : (
        <CraftedSpot className={stateStyles.stateArt} kind={spot ?? 'node-cursor'} />
      )}
      <strong className={stateStyles.dataStateTitle}>{stateTitle}</strong>
      <p className={stateStyles.dataStateDescription}>{stateDescription}</p>
      {action ? <div className={stateStyles.dataStateAction}>{action}</div> : null}
    </div>
  )
}

/** 优先展示上传的封面。无图或加载失败时使用指定的替代内容，默认按学科或赛事状态展示原理图。 */
export function PosterImage({
  src,
  alt,
  seed,
  theme = 'course',
  title,
  plate,
  tags,
  fallback,
}: {
  src?: string | null
  alt: string
  seed?: number | null
  title?: string | null
  plate?: SchematicKind
  theme?: PosterTheme
  fallback?: ReactNode
  tags?: readonly string[] | null
}) {
  const [failedSrc, setFailedSrc] = useState<string>()

  if (src && src !== failedSrc) {
    return (
      <img alt={alt} className={stateStyles.posterImage} loading="lazy" onError={() => setFailedSrc(src)} src={src} />
    )
  }

  if (fallback !== undefined) return fallback
  const subject = title ?? alt
  const id = seed ?? posterSeed(subject)
  const kind = plate ?? (theme === 'game' ? 'bracket' : coursePoster(tags, subject, id))
  return <SchematicPlate kind={kind} seed={id} />
}
