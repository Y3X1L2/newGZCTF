import { ImagePlus, ImageUp, RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { AccountPolicy, ConfigEditModel, ContainerPolicy, GlobalConfig } from '@Api'
import {
  ActionButton,
  DataState,
  EditorActionBar,
  FilePickerButton,
  InlineFeedback,
  NumericField,
  PageShell,
  TextAreaField,
  TextField,
  ToggleField,
  ToolbarGroup,
  VNextConfirmDialog,
} from '../../../shared'
import { errorMessage } from '../../../shared/errors'
import { useVNextPageTitle } from '../../../shared/useVNextPageTitle'
import { commonAdminApi } from '../api'
import { useUnsavedChangesWarning } from '../shared/useUnsavedChangesWarning'
import { AdminEditorSection, AdminPageHeader } from '../shared/AdminWorkbench'
import layout from '../shared/EditorLayout.module.css'
import styles from './AdminSystemPage.module.css'
import { SettingsSaveBar } from './SettingsSaveBar'
import { TrainingContainerQuotaPanel } from './TrainingContainerQuotaPanel'
import { useAdminSystem } from './useAdminSystem'
import { useTrainingContainerQuota } from './useTrainingContainerQuota'

type SaveTarget = 'account' | 'container' | 'global' | 'training' | 'uploadLogo' | 'resetLogo'
type Feedback = { tone: 'danger' | 'success'; message: string } | null

const containerFields = [
  { key: 'maxExerciseContainerCountPerUser', label: '每名用户练习实例上限', max: 2147483647 },
  { key: 'defaultLifetime', label: '默认实例时长（分钟）', max: 7200 },
  { key: 'extensionDuration', label: '单次延期时长（分钟）', max: 7200 },
  { key: 'renewalWindow', label: '允许延期窗口（分钟）', max: 360 },
] as const

type ContainerKey = (typeof containerFields)[number]['key']
type ContainerDraft = Omit<ContainerPolicy, ContainerKey> & Partial<Record<ContainerKey, string | number>>

function readContainerPolicy(draft: ContainerDraft): ContainerPolicy | null {
  const policy: ContainerPolicy = { autoDestroyOnLimitReached: draft.autoDestroyOnLimitReached }
  for (const { key, max } of containerFields) {
    const value = Number(draft[key])
    if (!Number.isInteger(value) || value < 1 || value > max) return null
    policy[key] = value
  }
  return policy
}

function sameValue(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right)
}

export function AdminSystemPage() {
  const request = useAdminSystem()
  const [globalDraft, setGlobalDraft] = useState<GlobalConfig>({})
  const [accountDraft, setAccountDraft] = useState<AccountPolicy>({})
  const [containerDraft, setContainerDraft] = useState<ContainerDraft>({})
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [saving, setSaving] = useState<SaveTarget | null>(null)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [resetLogoOpen, setResetLogoOpen] = useState(false)
  const previousConfig = useRef<ConfigEditModel | undefined>(undefined)
  const trainingQuota = useTrainingContainerQuota(request.config?.trainingContainerPolicy)

  useVNextPageTitle('系统设置')

  useEffect(() => {
    if (!request.config) return
    // A section save must not discard unsaved drafts in unchanged sections.
    if (!sameValue(previousConfig.current?.globalConfig, request.config.globalConfig))
      setGlobalDraft({ ...request.config.globalConfig })
    if (!sameValue(previousConfig.current?.accountPolicy, request.config.accountPolicy))
      setAccountDraft({ ...request.config.accountPolicy })
    if (!sameValue(previousConfig.current?.containerPolicy, request.config.containerPolicy))
      setContainerDraft({ ...request.config.containerPolicy })
    previousConfig.current = request.config
  }, [request.config])

  const containerPolicy = readContainerPolicy(containerDraft)
  const dirty = useMemo(
    () => ({
      global: !sameValue(globalDraft, request.config?.globalConfig ?? {}),
      account: !sameValue(accountDraft, request.config?.accountPolicy ?? {}),
      container:
        containerFields.some(
          ({ key }) => String(containerDraft[key] ?? '') !== String(request.config?.containerPolicy?.[key] ?? '')
        ) || containerDraft.autoDestroyOnLimitReached !== request.config?.containerPolicy?.autoDestroyOnLimitReached,
    }),
    [accountDraft, containerDraft, globalDraft, request.config]
  )

  useUnsavedChangesWarning(Boolean(logoFile) || trainingQuota.dirty || Object.values(dirty).some(Boolean))

  const saveSection = async (
    section: SaveTarget,
    run: () => Promise<void>,
    success: string,
    failure = '系统配置保存失败。'
  ) => {
    if (saving) return false
    setSaving(section)
    setFeedback(null)
    try {
      await run()
      await request.mutate()
      setFeedback({ tone: 'success', message: success })
      return true
    } catch (requestError) {
      setFeedback({ tone: 'danger', message: errorMessage(requestError, failure) })
      return false
    } finally {
      setSaving(null)
    }
  }

  const logoUrl = request.config?.globalConfig?.logoHash ? `/assets/${request.config.globalConfig.logoHash}/logo` : null

  if (request.isLoading)
    return <DataState description="正在读取平台、账号和容器策略。" loading title="系统设置加载中" />

  return (
    <PageShell>
      <AdminPageHeader title="系统设置" />
      {request.error ? (
        <InlineFeedback tone="danger">{errorMessage(request.error, '系统配置加载失败。')}</InlineFeedback>
      ) : null}
      {feedback ? <InlineFeedback tone={feedback.tone}>{feedback.message}</InlineFeedback> : null}
      <AdminEditorSection title="平台身份">
        <div className={layout.pair}>
          <TextField
            label="平台标题"
            onValueChange={(title) => setGlobalDraft({ ...globalDraft, title })}
            value={globalDraft.title ?? ''}
          />
          <TextField
            label="平台标语"
            onValueChange={(slogan) => setGlobalDraft({ ...globalDraft, slogan })}
            value={globalDraft.slogan ?? ''}
          />
        </div>
        <TextAreaField
          label="站点说明"
          onValueChange={(description) => setGlobalDraft({ ...globalDraft, description })}
          rows={4}
          value={globalDraft.description ?? ''}
        />
        <TextAreaField
          label="页脚信息"
          onValueChange={(footerInfo) => setGlobalDraft({ ...globalDraft, footerInfo })}
          rows={3}
          value={globalDraft.footerInfo ?? ''}
        />
        <SettingsSaveBar
          dirty={dirty.global}
          label="保存平台身份"
          saving={saving === 'global'}
          disabled={Boolean(saving)}
          onSave={() =>
            saveSection(
              'global',
              () => commonAdminApi.updateSystemConfig({ globalConfig: globalDraft }),
              '平台身份配置已保存。'
            )
          }
        />
      </AdminEditorSection>

      <AdminEditorSection description="Logo 上传会同时生成平台 Logo 和 Favicon。" title="品牌资源">
        <div className={styles.logoArea}>
          <div className={styles.logoPreview}>
            {logoUrl ? <img className={styles.logoImage} alt="当前平台 Logo" src={logoUrl} /> : <span>Y</span>}
          </div>
          <div>
            <strong>{logoUrl ? '已使用自定义 Logo' : '正在使用默认标志'}</strong>
            <div className={layout.note}>支持 PNG、JPEG、WebP 和 SVG，最大 3 MB。</div>
          </div>
        </div>
        <ToolbarGroup>
          <FilePickerButton
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            label="选择 Logo 文件"
            disabled={Boolean(saving)}
            icon={<ImagePlus size={16} />}
            onChange={setLogoFile}
          >
            选择 Logo
          </FilePickerButton>
          {logoFile && <span className={styles.filename}>{logoFile.name}</span>}
        </ToolbarGroup>
        <EditorActionBar sticky={false}>
          <ActionButton
            disabled={!logoUrl || Boolean(saving)}
            icon={<RotateCcw size={16} />}
            onClick={() => setResetLogoOpen(true)}
            tone="danger"
            type="button"
          >
            恢复默认 Logo
          </ActionButton>
          <ActionButton
            disabled={!logoFile || Boolean(saving)}
            icon={<ImageUp size={16} />}
            loading={saving === 'uploadLogo'}
            loadingLabel="上传中"
            onClick={async () => {
              if (!logoFile) return
              const saved = await saveSection(
                'uploadLogo',
                () => commonAdminApi.uploadLogo(logoFile),
                '平台 Logo 与 Favicon 已更新。',
                'Logo 上传失败。'
              )
              if (saved) setLogoFile(null)
            }}
            tone="primary"
            type="button"
          >
            上传并应用
          </ActionButton>
        </EditorActionBar>
      </AdminEditorSection>

      <AdminEditorSection title="账号策略">
        <div className={layout.stack}>
          <ToggleField
            checked={accountDraft.allowRegister ?? false}
            description="关闭后仅管理员可以创建新用户。"
            label="允许用户自主注册"
            onChange={(allowRegister) => setAccountDraft({ ...accountDraft, allowRegister })}
          />
          <ToggleField
            checked={accountDraft.activeOnRegister ?? false}
            description="关闭后，新注册用户需要管理员激活。"
            label="注册后立即激活"
            onChange={(activeOnRegister) => setAccountDraft({ ...accountDraft, activeOnRegister })}
          />
          <ToggleField
            checked={accountDraft.useCaptcha ?? false}
            description="登录和注册流程按平台验证码配置执行。"
            label="启用验证码"
            onChange={(useCaptcha) => setAccountDraft({ ...accountDraft, useCaptcha })}
          />
          <ToggleField
            checked={accountDraft.emailConfirmationRequired ?? false}
            description="注册、换绑邮箱和密码找回需要邮件确认。"
            label="要求邮件确认"
            onChange={(emailConfirmationRequired) => setAccountDraft({ ...accountDraft, emailConfirmationRequired })}
          />
        </div>
        <TextField
          hint="使用英文逗号分隔；留空表示不限制邮箱域名。"
          label="允许的邮箱域名"
          onValueChange={(emailDomainList) => setAccountDraft({ ...accountDraft, emailDomainList })}
          value={accountDraft.emailDomainList ?? ''}
        />
        <SettingsSaveBar
          dirty={dirty.account}
          label="保存账号策略"
          saving={saving === 'account'}
          disabled={Boolean(saving)}
          onSave={() =>
            saveSection(
              'account',
              () => commonAdminApi.updateSystemConfig({ accountPolicy: accountDraft }),
              '账号策略已保存。'
            )
          }
        />
      </AdminEditorSection>

      <TrainingContainerQuotaPanel
        available={trainingQuota.available}
        dirty={trainingQuota.dirty}
        disabled={Boolean(saving)}
        draft={trainingQuota.draft}
        onChange={trainingQuota.setDraft}
        onSave={() => {
          if (!trainingQuota.valid || !trainingQuota.dirty) return
          void saveSection(
            'training',
            () =>
              commonAdminApi.updateSystemConfig({
                trainingContainerPolicy: { maxContainerCountPerUser: trainingQuota.limit },
              }),
            '培训容器额度已保存，新建请求立即生效。'
          )
        }}
        saving={saving === 'training'}
        valid={trainingQuota.valid}
      />

      <AdminEditorSection
        description="练习数量与自动清理仅适用于自主练习；时长和延期窗口由容器实例共享。"
        title="容器生命周期"
      >
        <ToggleField
          checked={containerDraft.autoDestroyOnLimitReached ?? false}
          description="达到上限时，创建新实例前自动销毁最早的练习实例。"
          label="达到上限时自动清理"
          onChange={(autoDestroyOnLimitReached) => setContainerDraft({ ...containerDraft, autoDestroyOnLimitReached })}
        />
        <div className={layout.pair}>
          {containerFields.map(({ key, label, max }) => (
            <NumericField
              key={key}
              label={label}
              hint={key === 'maxExerciseContainerCountPerUser' ? undefined : `1–${max} 分钟`}
              onValueChange={(value) => setContainerDraft((current) => ({ ...current, [key]: value }))}
              value={containerDraft[key] ?? ''}
            />
          ))}
        </div>
        {!containerPolicy ? (
          <InlineFeedback tone="danger">容器策略数值超出允许范围，请修正后保存。</InlineFeedback>
        ) : null}
        <SettingsSaveBar
          dirty={dirty.container}
          label="保存容器策略"
          saving={saving === 'container'}
          disabled={!containerPolicy || Boolean(saving)}
          onSave={() =>
            containerPolicy &&
            saveSection(
              'container',
              () => commonAdminApi.updateSystemConfig({ containerPolicy }),
              '容器生命周期策略已保存。'
            )
          }
        />
      </AdminEditorSection>
      <VNextConfirmDialog
        confirmLabel="恢复默认 Logo"
        description="当前自定义 Logo 与 Favicon 文件会从存储中删除。"
        message="确认恢复平台默认 Logo？"
        onClose={() => setResetLogoOpen(false)}
        onConfirm={() =>
          saveSection('resetLogo', () => commonAdminApi.resetLogo(), '平台 Logo 已恢复默认。', 'Logo 重置失败。')
        }
        open={resetLogoOpen}
        title="恢复默认 Logo"
      />
    </PageShell>
  )
}
