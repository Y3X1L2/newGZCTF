import { Fragment, type ComponentProps, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { PageBackNav, PageShell } from '../../../shared/Layout'
import { AdminPageHeader } from '../../admin/shared/AdminWorkbench'
import styles from './TrainingEditorShell.module.css'

export function TrainingEditorShell({
  title,
  back,
  meta,
  actions,
  children,
}: {
  title?: string
  back?: ComponentProps<typeof PageBackNav>
  meta?: ReactNode
  actions?: ReactNode
  children: ReactNode
}) {
  const Wrapper = useParams().courseId ? Fragment : PageShell
  return (
    <Wrapper>
      {back && <PageBackNav embedded {...back} />}
      {title && <AdminPageHeader title={title} actions={actions} />}
      {meta && <div className={styles.meta}>{meta}</div>}
      {children}
    </Wrapper>
  )
}
