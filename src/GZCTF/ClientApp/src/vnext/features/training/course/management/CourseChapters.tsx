import { ChevronRight, ClipboardList, FlaskConical, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ActionLink, DataTable, StatusBadge, ToolbarGroup, type DataColumn } from '../../../../shared'
import { useAdminListNavigation } from '../../../admin/shared/useAdminListNavigation'
import { AdminPageHeader } from '../../../admin/shared/AdminWorkbench'
import { chapterOutline, courseLabs } from '../../training'
import { courseRoot, type ManagedCourse } from '../courseRoutes'
import styles from './CourseManagement.module.css'

export function CourseChapters({
  course,
  quizzes,
  switcher,
}: {
  course: ManagedCourse
  quizzes: boolean
  switcher: ReactNode
}) {
  const list = useAdminListNavigation('chapters')
  const base = courseRoot(course.id) + '/chapters/'
  const rows = chapterOutline(course)
  const counts = new Map<number, number>()
  for (const { chapterId } of courseLabs(course)) {
    if (chapterId) counts.set(chapterId, (counts.get(chapterId) ?? 0) + 1)
  }
  type Row = (typeof rows)[number]
  const quizUrl = (id: number) => base + id + '?section=quiz' + (quizzes ? '&from=quizzes' : '')
  const open = (row: Row) => (quizzes ? quizUrl(row.id) : base + row.id)
  const columns: DataColumn<Row>[] = [
    {
      id: 'name',
      header: '章节名称',
      cellClassName: styles.name,
      render: (row) => (
        <Link {...list.link(row.id)} className={styles.chapter} to={open(row)}>
          <span className={row.number.includes('.') ? styles.child : styles.ribbon} data-draft={!row.isPublished}>
            {row.number.padStart(2, '0')}
          </span>
          {row.title || '未命名章节'}
        </Link>
      ),
    },
    {
      id: 'work',
      header: quizzes ? '试题与分值' : '章节实验',
      render: (row) => {
        const count = counts.get(row.id)
        if (quizzes)
          return row.theoryPaper?.questionCount
            ? row.theoryPaper.questionCount + ' 题 · ' + (row.theoryPaper.totalScore ?? '—') + ' 分'
            : '—'
        return (
          <Link {...list.link(row.id)} className={styles.entry} to={base + row.id + '?section=labs'} aria-label={row.title + ' 章节实验'}>
            {count ? (
              <FlaskConical className={styles.entryIcon} size={15} />
            ) : (
              <Plus className={styles.entryIcon} size={15} />
            )}
            {count ? count + ' 项' : '关联'}
          </Link>
        )
      },
    },
    {
      id: 'quiz',
      header: quizzes ? '通过线' : '课后测验',
      visibility: quizzes ? 'tablet' : undefined,
      render: (row) => {
        const paper = row.theoryPaper
        if (quizzes) return paper?.passRate != null ? paper.passRate + '%' : '—'
        return (
          <Link {...list.link(row.id)} className={styles.entry} to={quizUrl(row.id)} aria-label={row.title + ' 课后测验'}>
            {paper?.questionCount ? (
              <ClipboardList className={styles.entryIcon} size={15} />
            ) : (
              <Plus className={styles.entryIcon} size={15} />
            )}
            {paper?.questionCount ? paper.questionCount + ' 题' : '组卷'}
          </Link>
        )
      },
    },
    {
      id: 'status',
      header: quizzes ? '发放状态' : '状态',
      render: (row) => {
        const published = quizzes ? row.theoryPaper?.isPublished : row.isPublished
        return (
          <StatusBadge tone={published ? 'success' : 'neutral'}>
            {published ? (quizzes ? '已发放' : '已发布') : quizzes && !row.theoryPaper ? '未配置' : '草稿'}
          </StatusBadge>
        )
      },
    },
    {
      id: 'open',
      header: '',
      align: 'right',
      visibility: 'tablet',
      width: 'compact',
      render: () => <ChevronRight aria-hidden size={16} />,
    },
  ]
  return (
    <>
      <AdminPageHeader
        title="章节编排"
        actions={
          <ToolbarGroup>
            {switcher}
            {!quizzes && (
              <ActionLink icon={<Plus size={16} />} state={list.origin} to={base + 'new'} tone="primary">
                添加章节
              </ActionLink>
            )}
          </ToolbarGroup>
        }
      />
      <DataTable
        caption={quizzes ? '课后测验列表' : '章节目录'}
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        rowRef={row => list.rowRef(row.id)}
        onRowClick={row => list.open(open(row), row.id)}
        emptyTitle="暂无章节"
        emptyDescription="添加章节后即可编写讲义、关联实验和组卷。"
      />
    </>
  )
}
