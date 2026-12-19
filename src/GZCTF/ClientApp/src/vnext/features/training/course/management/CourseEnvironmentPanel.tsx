import { Database, HardDriveUpload, PackagePlus, Trash2, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { TrainingCourseImageTemplateModel } from '@Api'
import { DataTable, RefreshButton, ToolbarGroup } from '../../../../shared'
import { ActionButton, InlineFeedback } from '../../../../shared/Interaction'
import { DataState, StatusPill } from '../../../../shared/Primitives'
import { FilterBar, IconButton, SearchInput } from '../../../../shared/Toolbar'
import { errorMessage } from '../../../../shared/errors'
import { imageOsLabel, imageStatusMeta, imageTypeLabel } from '../../../admin/shared/imageDisplay'
import { TableIdentity } from '../../../admin/shared/TableIdentity'
import { useCourseRegistry, courseEnvironmentApi } from '../../api/courseEnvironmentApi'
import { useTrainingAdminImageTemplates } from '../../api/trainingAdminApi'
import { formatFileSize, formatTrainingDate } from '../../training'
import type { ManagedCourse } from '../courseRoutes'
import { CourseEnvironmentDialog, EnvironmentTemplateDialog } from './CourseEnvironmentDialogs'
import styles from './CourseManagement.module.css'

export function CourseEnvironmentPanel({ course }: { course: ManagedCourse }) {
  const courseId = course.id
  const templatesRequest = useTrainingAdminImageTemplates(courseId, Boolean(course.canEdit && courseId))
  const registry = useCourseRegistry(courseId)
  const [query, setQuery] = useState('')
  const [dialog, setDialog] = useState<CourseEnvironmentDialog | null>(null)
  const [detaching, setDetaching] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)

  const templates = useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase('zh-CN')
    return (templatesRequest.data ?? []).filter((template) => {
      if (!keyword) return true
      return [template.name, template.registryUrl, template.imageHash, template.description, template.id]
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase('zh-CN').includes(keyword))
    })
  }, [query, templatesRequest.data])

  const detach = async (template: TrainingCourseImageTemplateModel) => {
    if (!template.id || detaching) return
    setDetaching(true)
    try {
      await courseEnvironmentApi.detach(courseId, template)
      await templatesRequest.mutate()
      setFeedback({ tone: 'success', message: '环境模板已从当前课程解除。' })
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, '环境模板解除失败。') })
    } finally {
      setDetaching(false)
    }
  }

  if (!course.canEdit)
    return <DataState description="只有课程教师和管理员可以管理课程环境模板。" title="无法管理环境模板" />

  return (
    <section className={styles.panel}>
      <ToolbarGroup>
        <ActionButton icon={<PackagePlus size={16} />} onClick={() => setDialog('register')} type="button">
          注册 Docker
        </ActionButton>
        <ActionButton icon={<Upload size={16} />} onClick={() => setDialog('docker')} type="button">
          上传 Docker 包
        </ActionButton>
        <ActionButton icon={<HardDriveUpload size={16} />} onClick={() => setDialog('vm')} type="button">
          上传 VM
        </ActionButton>
        <ActionButton icon={<Database size={16} />} onClick={() => setDialog('local')} type="button">
          服务器导入
        </ActionButton>
      </ToolbarGroup>
      <div className={styles.registryBar}>
        {registry.error ? (
          <span>镜像仓库状态读取失败。</span>
        ) : registry.isLoading ? (
          <span>正在读取镜像仓库状态</span>
        ) : registry.data?.enabled ? (
          <span>
            {registry.data.address ?? '镜像仓库'}
            {registry.data.namespace ? `/${registry.data.namespace}` : ''}
          </span>
        ) : (
          <span>未检测到可用的镜像仓库，注册和上传 Docker 镜像可能失败。</span>
        )}
        <RefreshButton onRefresh={() => Promise.all([templatesRequest.mutate(), registry.mutate()])} />
      </div>
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      <FilterBar>
        <SearchInput
          label="搜索课程模板"
          onValueChange={setQuery}
          placeholder="名称、镜像地址、Hash 或编号"
          value={query}
        />
      </FilterBar>
      {!templatesRequest.data && !templatesRequest.error ? (
        <DataState loading title="环境模板加载中" />
      ) : templatesRequest.error ? (
        <DataState description="请稍后刷新重试。" title="环境模板加载失败" />
      ) : (
        <DataTable
          caption="课程环境模板"
          rows={templates}
          rowKey={(item) => item.id!}
          emptyTitle={query ? '没有符合条件的模板' : '暂无课程环境模板'}
          columns={[
            {
              id: 'name',
              header: '模板',
              render: (item) => (
                <TableIdentity
                  title={item.name || '模板 ' + item.id}
                  detail={item.errorMessage || item.description || item.registryUrl || item.imageHash}
                />
              ),
            },
            {
              id: 'type',
              header: '格式',
              visibility: 'tablet',
              render: (item) =>
                imageTypeLabel(item.imageType) + ' · ' + imageOsLabel(item.osType),
            },
            { id: 'size', header: '大小', visibility: 'desktop', render: (item) => formatFileSize(item.fileSize) },
            {
              id: 'time',
              header: '添加时间',
              visibility: 'desktop',
              render: (item) => formatTrainingDate(item.uploadedAt),
            },
            {
              id: 'status',
              header: '状态',
              width: 'compact',
              render: (item) => {
                const status = imageStatusMeta(item.status)
                return <StatusPill tone={status.tone}>{status.label}</StatusPill>
              },
            },
            {
              id: 'actions',
              header: '操作',
              width: 'compact',
              align: 'right',
              render: (item) => (
                <IconButton size="sm" label="解除课程模板" disabled={detaching} onClick={() => void detach(item)}>
                  <Trash2 size={16} />
                </IconButton>
              ),
            },
          ]}
        />
      )}

      {dialog && (
        <EnvironmentTemplateDialog
          courseId={courseId}
          dialog={dialog}
          onSaved={(message) => {
            setDialog(null)
            setFeedback({ tone: 'success', message })
            void templatesRequest.mutate()
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  )
}
