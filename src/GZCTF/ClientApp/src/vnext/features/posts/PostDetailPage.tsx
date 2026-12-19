import { ChevronDown } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useParams } from 'react-router'
import { PageShell } from '../../shared/Layout'
import { MarkdownContent, type MarkdownOutlineItem } from '../../shared/MarkdownContent'
import { DataState, PageHeader } from '../../shared/Primitives'
import { useVNextPageTitle } from '../../shared/useVNextPageTitle'
import styles from './PostDetailPage.module.css'
import { PostMeta } from './PostMeta'
import { usePost } from './postsApi'

function ReaderOutline({ items }: { items: MarkdownOutlineItem[] }) {
  const disclosure = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const wide = window.matchMedia('(min-width: 981px)')
    const sync = () => {
      if (disclosure.current) disclosure.current.open = wide.matches
    }
    sync()
    wide.addEventListener('change', sync)
    return () => wide.removeEventListener('change', sync)
  }, [])

  return (
    <aside className={styles.rail}>
      <details className={styles.outline} ref={disclosure}>
        <summary className={styles.toggle}>
          本文目录
          <ChevronDown aria-hidden className={styles.chevron} size={16} />
        </summary>
        <nav aria-label="本文目录" className={styles.links}>
          {items.map(({ id, label, level }) => (
            <a className={styles.link} data-level={level} href={`#${id}`} key={id}>
              {label}
            </a>
          ))}
        </nav>
      </details>
    </aside>
  )
}

export function PostDetailPage() {
  const { postId = '' } = useParams()
  const { data: post, error } = usePost(postId, Boolean(postId))
  const article = useRef<HTMLElement>(null)
  useVNextPageTitle(post?.title || '公告详情')

  // A bookmarked heading may not exist until the asynchronous article has rendered.
  useEffect(() => {
    if (!post || !window.location.hash) return
    let id: string
    try {
      id = decodeURIComponent(window.location.hash.slice(1))
    } catch {
      return
    }
    const target = document.getElementById(id)
    if (target && article.current?.contains(target)) target.scrollIntoView()
  }, [post?.id, post?.content])

  if (error || !post) {
    return (
      <PageShell variant="reading">
        {error ? (
          <DataState description="公告不存在或暂时无法访问。" error={error} title="公告加载失败" />
        ) : (
          <DataState description="正在读取正文。" loading title="公告加载中" />
        )}
      </PageShell>
    )
  }

  return (
    <PageShell className={styles.page} key={postId}>
      <MarkdownContent
        source={post.content}
        renderLayout={(body, outline) => (
          <div className={styles.reader} data-outlined={outline.length > 0 || undefined}>
            <div className={styles.masthead}>
              <PageHeader border={false} description={post.summary} title={post.title} />
              <PostMeta author={post.authorName} pinned={post.isPinned} tags={post.tags} time={post.time} />
            </div>
            {outline.length > 0 && <ReaderOutline items={outline} />}
            <article aria-label="公告正文" className={styles.article} ref={article}>
              {body}
            </article>
          </div>
        )}
      />
    </PageShell>
  )
}
