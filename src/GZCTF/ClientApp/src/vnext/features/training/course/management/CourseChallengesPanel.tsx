import { Link2, Plus, Unlink } from 'lucide-react'
import { useState } from 'react'
import type { TrainingCourseChallengeModel as Lab } from '@Api'
import {
  ActionButton,
  ActionLink,
  DataTable,
  DetailDrawer,
  SearchInput,
  ToolbarGroup,
  VNextConfirmDialog,
} from '../../../../shared'
import { errorMessage } from '../../../../shared/errors'
import { EditDeleteActions } from '../../../admin/shared/TableActions'
import { TableIdentity } from '../../../admin/shared/TableIdentity'
import { trainingAdminApi } from '../../api/trainingAdminApi'
import { courseLabs } from '../../training'
import { useAdminListNavigation } from '../../../admin/shared/useAdminListNavigation'
import { courseRoot, type ManagedCourse } from '../courseRoutes'

export function CourseChallengesPanel({
  course,
  onCourseChanged,
  chapterId,
}: {
  course: ManagedCourse
  onCourseChanged: () => Promise<unknown>
  chapterId?: number
}) {
  const id = course.id
  const list = useAdminListNavigation('labs')
  const [target, setTarget] = useState<Lab | null>(null)
  const [failure, setFailure] = useState('')
  const [picker, setPicker] = useState(false)
  const [query, setQuery] = useState('')
  const base = courseRoot(id) + '/bank/'
  const search = chapterId ? '?chapter=' + chapterId : ''
  const all = [...courseLabs(course)].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const rows = chapterId ? all.filter((item) => item.chapterId === chapterId) : all
  const free = all.filter(
    (item) =>
      !item.chapterId && [item.title, item.displayTitle].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  )
  function edit(item: Lab) {
    if (item.exerciseChallengeId) list.open(base + item.exerciseChallengeId + search, item.exerciseChallengeId)
  }
  const name = (item: Lab) => item.displayTitle || item.title || '未命名实操题'
  const identity = (item: Lab) => <TableIdentity title={name(item)} detail={item.category} />

  return (
    <>
      <ToolbarGroup>
        {chapterId && (
          <ActionButton icon={<Link2 size={16} />} onClick={() => setPicker(true)}>
            关联实操题
          </ActionButton>
        )}
        <ActionLink tone="primary" icon={<Plus size={16} />} state={list.origin} to={base + 'new' + search}>
          新建实操题
        </ActionLink>
      </ToolbarGroup>
      <DataTable
        caption="课程实操题列表"
        rows={rows}
        rowKey={(item) => item.exerciseChallengeId!}
        emptyTitle={chapterId ? '本章尚未关联实验' : '暂无实操题'}
        emptyDescription="可在课程中创建实操题，并选择绑定章节。"
        rowRef={item => list.rowRef(item.exerciseChallengeId)}
        onRowClick={edit}
        columns={[
          { id: 'name', header: '实操题', render: identity },
          {
            id: 'chapter',
            header: '绑定章节',
            visibility: 'tablet',
            render: (item) =>
              item.chapterId
                ? course.chapters?.find((ch) => ch.id === item.chapterId)?.title || '#' + item.chapterId
                : '未绑定',
          },
          { id: 'required', header: '要求', width: 'compact', render: (item) => (item.isRequired ? '必做' : '选做') },
          {
            id: 'actions',
            header: '操作',
            align: 'right',
            width: 'compact',
            render: (item) =>
              chapterId ? (
                <ActionButton
                  size="sm"
                  tone="ghost"
                  icon={<Unlink size={15} />}
                  onClick={() => {
                    setFailure('')
                    setTarget(item)
                  }}
                >
                  解除关联
                </ActionButton>
              ) : (
                <EditDeleteActions
                  name={name(item)}
                  onEdit={() => edit(item)}
                  onDelete={() => {
                    setFailure('')
                    setTarget(item)
                  }}
                />
              ),
          },
        ]}
      />
      <DetailDrawer title="关联实操题" open={picker} onClose={() => setPicker(false)}>
        <SearchInput
          label="搜索未绑定的实操题"
          placeholder="搜索未绑定的实操题"
          value={query}
          onValueChange={setQuery}
        />
        <DataTable
          caption="未绑定的实操题"
          rows={free}
          rowKey={(item) => item.exerciseChallengeId!}
          emptyTitle="没有可关联的实操题"
          emptyDescription="仅显示本课程中尚未绑定章节的题目。"
          columns={[
            { id: 'name', header: '实操题', render: identity },
            {
              id: 'link',
              header: '',
              width: 'compact',
              render: (item) => (
                <ActionButton
                  onClick={() => {
                    setPicker(false)
                    setFailure('')
                    setTarget(item)
                  }}
                >
                  选择
                </ActionButton>
              ),
            },
          ]}
        />
      </DetailDrawer>
      <VNextConfirmDialog
        open={!!target}
        onClose={() => setTarget(null)}
        title={!chapterId ? '删除课程实操题' : target?.chapterId ? '解除关联' : '关联实操题'}
        tone={chapterId ? 'primary' : 'danger'}
        confirmLabel={chapterId ? '确认' : '删除题目'}
        message={target ? name(target) : ''}
        description={
          failure ||
          (!chapterId
            ? '删除后本课程将无法再使用这道题。'
            : target?.chapterId
              ? '保留题目，仅从本章移除。'
              : '将这道题加入当前章节。')
        }
        onConfirm={async () => {
          if (!target?.exerciseChallengeId) return false
          try {
            if (chapterId)
              await trainingAdminApi.bindChallenge(
                id,
                target.exerciseChallengeId,
                target.chapterId ?? null,
                target.chapterId ? null : chapterId
              )
            else await trainingAdminApi.removeChallenge(id, target.exerciseChallengeId)
            await onCourseChanged()
            return true
          } catch (err) {
            setFailure(errorMessage(err, '题目更新失败。'))
            return false
          }
        }}
      />
    </>
  )
}
