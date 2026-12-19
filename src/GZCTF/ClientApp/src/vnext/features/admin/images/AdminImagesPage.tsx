import { Box, FileArchive, Plus } from 'lucide-react'
import { useState } from 'react'
import { ImageType } from '@Api'
import {
  ActionButton,
  PageBackNav,
  DataTable,
  FilterBar,
  InlineFeedback,
  PageShell,
  PopoverSelect,
  SearchInput,
  type DataColumn,
} from '../../../shared'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import type { ImageTemplateSummary } from '../api'
import styles from '../shared/AdminTable.module.css'
import { AdminListState, AdminPageHeader } from '../shared/AdminWorkbench'
import { TableDate, TableText } from '../shared/TableCells'
import { TableIdentity } from '../shared/TableIdentity'
import { formatBytes } from '../shared/adminFormat'
import {
  imageOsLabel,
  imageOsOptions,
  imageStatusOptions,
  imageTypeLabel,
  imageTypeOptions,
} from '../shared/imageDisplay'
import { positiveInteger, useAdminLocalPage, useAdminQueryState } from '../shared/useAdminQueryState'
import { ImageActionDialog } from './ImageActionDialog'
import { ImageDetailDrawer, ImageStatusBadge } from './ImageDetailDrawer'
import { useAdminImages } from './useAdminImages'

const columns: DataColumn<ImageTemplateSummary>[] = [
  {
    id: 'name',
    header: '模板',
    cellClassName: styles.name,
    render: (image) => (
      <TableIdentity
        leading={image.imageType === ImageType.Docker ? <Box size={18} /> : <FileArchive size={18} />}
        title={image.name}
        detail={'#' + image.id + ' · ' + imageTypeLabel(image.imageType)}
      />
    ),
  },
  { id: 'os', header: '操作系统', visibility: 'tablet', render: (image) => imageOsLabel(image.osType) },
  {
    id: 'source',
    header: '镜像来源',
    visibility: 'wide',
    cellClassName: styles.detail,
    render: (image) => <TableText value={image.registryUrl || image.imageHash} />,
  },
  { id: 'size', header: '文件大小', cellClassName: styles.compact, render: (image) => formatBytes(image.fileSize) },
  {
    id: 'time',
    header: '登记时间',
    visibility: 'desktop',
    render: (image) => <TableDate value={image.uploadedAt} />,
  },
  { id: 'status', header: '状态', width: 'compact', render: (image) => <ImageStatusBadge status={image.status} /> },
]

const filters = [
  { key: 'type', label: '镜像类型', all: '全部类型', options: imageTypeOptions, field: 'imageType' },
  { key: 'os', label: '操作系统', all: '全部系统', options: imageOsOptions, field: 'osType' },
  { key: 'status', label: '模板状态', all: '全部状态', options: imageStatusOptions, field: 'status' },
] as const

export function AdminImagesPage() {
  useVNextPageTitle('环境模板')
  const query = useAdminQueryState()
  const request = useAdminImages()
  const [adding, setAdding] = useState(false)
  const search = query.params.get('q') ?? ''
  const keyword = search.trim().toLowerCase()
  const selectedFilters = filters.map((filter) => ({
    ...filter,
    value: filter.options.find((option) => option.value === query.params.get(filter.key))?.value ?? '',
  }))
  const images = request.error ? undefined : request.images
  const filtered = images?.filter(
    (image) =>
      selectedFilters.every(({ field, value }) => !value || String(image[field]) === value) &&
      (!keyword ||
        [image.id, image.name, image.registryUrl, image.imageHash, image.description].some(
          (text) => text != null && String(text).toLowerCase().includes(keyword)
        ))
  )
  const page = useAdminLocalPage(filtered, query, 20)
  const templateId = positiveInteger(query.params.get('template'), 0)
  const selected = images?.find((image) => image.id === templateId)
  const returnTo = query.params.get('returnTo')
  const editAccess = query.params.get('remoteAccess') === '1'
  function select(template: number | null) {
    query.update({ template, remoteAccess: null }, { replace: true, resetPage: false })
  }

  return (
    <PageShell>
      {returnTo?.startsWith('/admin/teamlab/') && (
        <PageBackNav embedded to={returnTo} label="返回运行环境" />
      )}
      <AdminPageHeader
        title="环境模板"
        actions={
          <ActionButton icon={<Plus size={16} />} onClick={() => setAdding(true)} tone="primary">
            添加模板
          </ActionButton>
        }
      />
      <FilterBar layout="search">
        <SearchInput
          shape="rounded"
          label="搜索环境模板"
          placeholder="搜索模板名称、编号或镜像来源"
          value={search}
          onValueChange={(q) => query.update({ q }, { replace: true })}
        />
        {selectedFilters.map(({ key, label, all, value, options }) => (
          <PopoverSelect
            key={key}
            label={label}
            shape="rounded"
            value={value}
            options={[{ value: '', label: all }, ...options]}
            onChange={(next) => query.update({ [key]: next })}
          />
        ))}
      </FilterBar>
      {templateId > 0 && images && !selected && (
        <InlineFeedback tone="danger">找不到指定的镜像模板，可能已删除或当前账号无权查看。</InlineFeedback>
      )}
      <AdminListState
        name="环境模板"
        request={{ data: request.images, error: request.error, mutate: request.mutate }}
        pagination={{ page: page.page, pageCount: page.pageCount, onPageChange: query.setPage }}
      >
        <DataTable
          caption="环境模板列表"
          columns={columns}
          rows={page.rows}
          emptyTitle="没有符合条件的环境模板"
          emptyDescription="调整关键词、类型或状态后重试。"
          onRowClick={(image) => select(image.id)}
          rowKey={(image) => image.id}
        />
      </AdminListState>
      {adding && <ImageActionDialog onClose={() => setAdding(false)} onCompleted={request.mutate} />}
      {selected && (
        <ImageDetailDrawer
          key={selected.id}
          image={selected}
          editAccess={editAccess}
          onEditAccess={(open) => query.update({ remoteAccess: open ? 1 : null }, { replace: true, resetPage: false })}
          onClose={() => select(null)}
          onDeleted={request.mutate}
        />
      )}
    </PageShell>
  )
}
