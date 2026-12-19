import { Save } from 'lucide-react'
import { useEffect, useState } from 'react'
import { EnvironmentType } from '@Api'
import { ActionButton, InlineFeedback, NumericField, PopoverField, TextAreaField, TextField, VNextDrawer } from '../../../shared'
import type { AwdpService } from '../../awdp/awdpDomain'
import { AdminSections } from '../shared/AdminSections'
import layout from '../shared/EditorLayout.module.css'
import { useChallengeTemplates } from '../questions/ChallengeTemplateFields'
import { type AwdpServiceDraft, awdpServiceDraft, awdpServiceWarnings, validateAwdpService } from './awdpServiceForm'

const sections = [
  { id: 'basic', label: '基础信息' },
  { id: 'environment', label: '运行环境' },
  { id: 'validation', label: '服务验证' },
  { id: 'score', label: '计分规则' },
  { id: 'round', label: '轮次限制' },
] as const

type Section = typeof sections[number]['id']

export function AwdpServiceDrawer({ open, service, saving, locked, failure, onClose, onSave }: {
  open: boolean
  service: AwdpService | null
  saving: boolean
  locked: boolean
  failure?: string
  onClose: () => void
  onSave: (serviceId: number | null, draft: AwdpServiceDraft) => Promise<boolean>
}) {
  const [draft, setDraft] = useState(() => awdpServiceDraft(service))
  const [section, select] = useState<Section>('basic')
  const [issue, setIssue] = useState('')
  const [failed, setFailed] = useState(false)
  const images = useChallengeTemplates(EnvironmentType.Docker, open && section === 'environment')
  const options = images.available.flatMap(item => item.registryUrl ? [{ value: item.registryUrl, label: item.name }] : [])
  const warnings = awdpServiceWarnings(draft)
  useEffect(() => {
    if (!open) return
    setDraft(awdpServiceDraft(service))
    setIssue('')
    setFailed(false)
    select('basic')
  }, [open, service])

  function update(field: keyof AwdpServiceDraft, value: string | number) {
    setDraft(current => ({ ...current, [field]: value }))
    setIssue('')
    setFailed(false)
  }
  function number(field: keyof AwdpServiceDraft, label: string) {
    return <NumericField label={label} value={Number.isNaN(draft[field]) ? '' : draft[field]} disabled={locked}
      onValueChange={s => update(field, s ? Number(s) : NaN)} />
  }
  async function save() {
    const error = validateAwdpService(draft)[0]
    if (error) {
      setIssue(error.message)
      select(error.section)
      return
    }
    if (await onSave(service?.id ?? null, draft)) onClose()
    else setFailed(true)
  }
  return (
    <VNextDrawer open={open} onClose={() => { if (!saving) onClose() }}
      title={service?.name ?? '创建 AWDP 服务'}
      footer={<>
        <ActionButton disabled={saving} onClick={onClose}>{locked ? '关闭' : '取消'}</ActionButton>
        {!locked && <ActionButton disabled={saving} icon={<Save size={16} />} onClick={save} tone="primary">
          {saving ? '正在保存' : '保存服务'}
        </ActionButton>}
      </>}>
      <div className={layout.stack}>
        <AdminSections label="服务设置" sections={sections} section={section} onChange={select} />
        {(issue || (failed && failure)) && <InlineFeedback tone="danger">{issue || failure}</InlineFeedback>}
        {section === 'basic' && <>
          <TextField label="服务名称" required disabled={locked} value={draft.name} onValueChange={value => update('name', value)} />
          <span className={layout.note}>{locked ? '当前配置只读。' : warnings.length ? '服务验证尚未配齐，可以先保存草稿。' : '服务验证已配置。'}</span>
        </>}
        {section === 'environment' && <>
          {!!options.length && <PopoverField label="镜像模板" disabled={locked}
            options={[{ value: '', label: '手动填写' }, ...options]}
            value={options.some(item => item.value === draft.imageName) ? draft.imageName : ''}
            onChange={value => update('imageName', value)} />}
          {images.isLoading && <span className={layout.note}>正在读取镜像模板…</span>}
          {Boolean(images.error) && <InlineFeedback>镜像模板读取失败，可以手动填写。<ActionButton size="sm" onClick={images.retry}>重试</ActionButton></InlineFeedback>}
          <TextField label="容器镜像" required disabled={locked} value={draft.imageName} onValueChange={value => update('imageName', value)} />
          {number('exposePort', '服务端口')}
        </>}
        {section === 'validation' && <>
          {warnings.length > 0 && <InlineFeedback>{warnings.join('，')}</InlineFeedback>}
          {(['checker', 'exp'] as const).map(key => {
            const label = key === 'checker' ? 'Checker' : 'Exp'
            return <div key={key} className={layout.stack}>
              <TextField disabled={locked} label={label + ' 入口命令'} value={draft[`${key}Entrypoint`]}
                onValueChange={value => update(`${key}Entrypoint`, value)} />
              <TextAreaField disabled={locked} label={label + ' 脚本'} rows={6} value={draft[`${key}Script`]}
                onValueChange={value => update(`${key}Script`, value)} />
            </div>
          })}
        </>}
        {section === 'score' && <div className={layout.pair}>
          {number('originalScore', '原始分数')}
          {number('attackPoints', '攻击得分')}
          {number('slaPoints', 'SLA 得分')}
          {number('patchPoints', '修补得分')}
          {number('serviceAbnormalPenalty', '服务异常扣分')}
        </div>}
        {section === 'round' && <div className={layout.pair}>
          {number('totalRounds', '总轮数')}
          {number('maxAttackPerRound', '每轮最大攻击次数')}
          {number('attackPhaseMinutes', '攻击阶段（分钟）')}
          {number('patchPhaseMinutes', '修补阶段（分钟）')}
          {number('maxResetCount', '最大重置次数')}
          {number('maxRecoveryCount', '最大恢复次数')}
        </div>}
      </div>
    </VNextDrawer>
  )
}
