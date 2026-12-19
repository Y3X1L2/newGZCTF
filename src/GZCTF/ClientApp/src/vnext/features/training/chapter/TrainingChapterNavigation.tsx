import { Check, List } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { TrainingCourseProgressStatus, type TrainingCourseChapterModel } from '@Api'
import { ActionButton, VNextDrawer } from '../../../shared'
import ribbon from '../ReadingRibbon.module.css'
import styles from './TrainingChapterNavigation.module.css'
import { chapterDepth } from './trainingChapterDomain'

interface NavigationProps {
  courseId: number
  currentChapterId: number
  chapters: TrainingCourseChapterModel[]
}

function ChapterLinks({ courseId, currentChapterId, chapters, onSelect }: NavigationProps & { onSelect?: () => void }) {
  return (
    <nav aria-label="课程章节">
      <ol className={styles.entries}>
        {chapters.map((item, index) => {
          const active = item.id === currentChapterId
          const completed =
            item.progressStatus === TrainingCourseProgressStatus.Completed || Boolean(item.completedAt)
          return (
            <li key={item.id}>
              <Link
                className={styles.entry}
                data-depth={chapterDepth(item, chapters)}
                aria-current={active ? 'page' : undefined}
                to={`/training/courses/${courseId}/chapters/${item.id}`}
                state={{ focusChapterHeading: true }}
                onClick={onSelect}
              >
                {active && <span aria-hidden className={styles.activePill} data-reading-highlight="" />}
                <span className={styles.ordinal}>
                  {active && <span aria-hidden className={ribbon.bookmark} data-reading-ribbon="" />}
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>{item.title || `章节 ${index + 1}`}</span>
                {completed && <Check className={styles.done} aria-label="已完成" role="img" size={15} />}
              </Link>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export function TrainingChapterNavigation({
  drawerOutline,
  ...props
}: NavigationProps & { drawerOutline: (onSelect: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const rail = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const container = rail.current
    const link = container?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!container || !link) return
    const delta = link.getBoundingClientRect().top - container.getBoundingClientRect().top
    if (delta < 0) container.scrollTop += delta
    else if (delta + link.offsetHeight > container.clientHeight) {
      container.scrollTop += delta + link.offsetHeight - container.clientHeight
    }
  }, [props.currentChapterId, props.chapters])
  const opener = useRef<HTMLButtonElement | null>(null)
  const dismiss = () => {
    setOpen(false)
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }))
  }
  useEffect(() => {
    if (!open) return
    const media = window.matchMedia('(min-width: 961px)')
    const closeOnDesktop = () => {
      if (media.matches) setOpen(false)
    }
    media.addEventListener('change', closeOnDesktop)
    return () => media.removeEventListener('change', closeOnDesktop)
  }, [open])

  return (
    <>
      <div ref={rail} className={styles.rail} data-book-index="">
        <h2 className={styles.railTitle}>课程章节</h2>
        <ChapterLinks {...props} />
      </div>
      <div className={styles.mobile} data-book-index="">
        <span aria-hidden className={ribbon.bookmark} data-reading-ribbon="" />
        <ActionButton
          shape="pill"
          size="sm"
          icon={<List size={16} aria-hidden />}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={(event) => {
            opener.current = event.currentTarget
            setOpen(true)
          }}
        >
          章节目录
        </ActionButton>
      </div>
      {open && (
        <VNextDrawer open title="章节目录" onClose={dismiss} side="left" size="narrow">
          <ChapterLinks {...props} onSelect={() => setOpen(false)} />
          {drawerOutline(() => setOpen(false))}
        </VNextDrawer>
      )}
    </>
  )
}
