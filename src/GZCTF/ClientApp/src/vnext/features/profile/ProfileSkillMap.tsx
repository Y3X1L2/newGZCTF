import { useMemo, useState } from 'react'
import { DataTable, SectionHeader, SurfaceCard } from '../../shared'
import { SkillRadar } from '../../shared/SkillRadar'
import styles from './ProfileSkillMap.module.css'
import layout from './UserProfilePage.module.css'
import type { UserSkillDimension } from './api/userProfileApi'
import { orderedDimensions, profileDimensionLabel } from './profileDomain'
import { dimensionDefinition } from './skillDimensionRegistry'

export function ProfileSkillMap({
  dimensions,
  failed = false,
}: {
  dimensions?: UserSkillDimension[]
  failed?: boolean
}) {
  const ordered = useMemo(() => orderedDimensions(dimensions ?? []), [dimensions])

  return (
    <SurfaceCard>
      <SectionHeader title="分类解题画像" description="按平台 P90 基准归一化" />
      {ordered.length ? (
        <RadarAndTable ordered={ordered} />
      ) : (
        <p className={layout.panelStatus} role="status">
          {failed ? '分类画像暂时无法读取。' : dimensions ? '当前还没有分类画像。' : '正在读取分类画像…'}
        </p>
      )}
    </SurfaceCard>
  )
}

function RadarAndTable({ ordered }: { ordered: UserSkillDimension[] }) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const axes = ordered.map((dimension) => ({ ...dimension, label: profileDimensionLabel(dimension.id) }))

  return (
    <div className={styles.skillLayout}>
      <div className={styles.radarWrap}>
        <SkillRadar activeId={activeId} axes={axes} label="分类解题雷达图" />
      </div>
      <DataTable
        caption="分类解题统计"
        columns={[
          {
            id: 'category',
            header: '方向',
            render: (dimension) => (
              <span className={styles.dimension} title={dimensionDefinition(dimension.id).description}>
                {profileDimensionLabel(dimension.id)}
                {!dimension.sampleSufficient && <small className={styles.sample}>样本不足</small>}
                <progress
                  className={styles.progress}
                  aria-label={profileDimensionLabel(dimension.id) + '画像值'}
                  value={dimension.radarValue}
                  max={100}
                />
              </span>
            ),
          },
          { id: 'solved', header: '解题', render: (d) => d.solved, align: 'right' },
          { id: 'attempted', header: '尝试', render: (d) => d.attempted, align: 'right' },
          { id: 'submissions', header: '提交', render: (d) => d.submissions, align: 'right', visibility: 'desktop' },
          { id: 'rate', header: '正确率', render: (d) => d.successRate + '%', align: 'right' },
        ]}
        rows={ordered}
        rowKey={(dimension) => dimension.id}
        onRowHover={(dimension) => setActiveId(dimension?.id ?? null)}
      />
    </div>
  )
}
