import { type ChallengeType, EnvironmentType, NetworkMode } from '@Api'
import { NumericField, PopoverField, TextField, ToggleField } from '../../../shared/FormControls'
import { AdminEditorSection } from '../shared/AdminWorkbench'
import { ChallengeTemplateFields, useChallengeTemplates } from './ChallengeTemplateFields'
import type { EnvironmentDraft } from './challengeModel'
import layout from '../shared/EditorLayout.module.css'

export function ChallengeEnvironment({ draft, update, type, trafficCapture }: {
  draft: EnvironmentDraft
  update: (patch: Partial<EnvironmentDraft>) => void
  type: ChallengeType
  trafficCapture?: { enabled: boolean; onChange: (value: boolean) => void }
}) {
  const templates = useChallengeTemplates(draft.environment)

  const setEnvironment = (environment: EnvironmentType) => update({
    environment,
    imageTemplateId: null,
    containerImage: environment === EnvironmentType.Docker ? draft.containerImage : '',
  })

  return (
    <AdminEditorSection
      description="请为容器题选择已就绪的同类型环境模板。"
      title="运行环境"
    >
      <div className={layout.stack}>
        <div className={layout.pair}>
          <ChallengeTemplateFields
            environment={draft.environment}
            templateId={draft.imageTemplateId}
            templates={templates}
            required={draft.environment === EnvironmentType.WindowsVM}
            onEnvironmentChange={setEnvironment}
            onTemplateChange={template => update({
              imageTemplateId: template?.id ?? null,
              containerImage: template?.registryUrl ?? draft.containerImage,
            })}
          />
        </div>
        {draft.environment === EnvironmentType.Docker ? (
          <>
            <TextField
              hint="选择 Docker 模板时自动填充，也可使用节点可拉取的完整镜像引用。"
              label="Docker 镜像引用"
              onValueChange={(value) => update({ containerImage: value })}
              value={draft.containerImage}
            />
            <div className={layout.resources}>
              <NumericField
                label="内存 MB"
                onValueChange={(value) => update({ memoryLimit: value })}
                value={draft.memoryLimit}
              />
              <NumericField
                hint="单位为 0.1 CPU。"
                label="CPU 配额"
                onValueChange={(value) => update({ cpuCount: value })}
                value={draft.cpuCount}
              />
              <NumericField
                label="存储 MB"
                onValueChange={(value) => update({ storageLimit: value })}
                value={draft.storageLimit}
              />
              <NumericField
                label="暴露端口"
                onValueChange={(value) => update({ exposePort: value })}
                value={draft.exposePort}
              />
            </div>
          </>
        ) : null}
        {draft.environment !== EnvironmentType.None ? (
          <div className={layout.pair}>
            <PopoverField
              label="网络模式"
              onChange={(value) => update({ networkMode: value as NetworkMode })}
              value={draft.networkMode}
              options={[
                { value: NetworkMode.Open, label: '开放网络' },
                { value: NetworkMode.Isolated, label: '隔离网络' },
                { value: NetworkMode.Custom, label: '自定义网络' },
              ]}
            />
            {trafficCapture && <ToggleField
              checked={trafficCapture.enabled}
              description="开启后平台记录实例流量供后续分析。"
              label="记录实例流量"
              onChange={trafficCapture.onChange}
            />}
          </div>
        ) : null}
        {type === 'DynamicContainer' ? (
          <TextField
            hint="平台运行时会替换模板中的占位符。"
            label="动态 Flag 模板"
            maxLength={120}
            onValueChange={(value) => update({ flagTemplate: value })}
            placeholder="flag{[GUID]}"
            value={draft.flagTemplate}
          />
        ) : null}
      </div>
    </AdminEditorSection>
  )
}
