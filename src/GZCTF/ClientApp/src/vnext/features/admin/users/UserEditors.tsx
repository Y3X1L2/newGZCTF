import { Copy, KeyRound, Save, Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import {
  type AdminUserInfoModel,
  Role,
  type StudentGroupBriefModel,
  type UserCreateModel,
  type UserInfoModel,
} from '@Api'
import {
  ActionButton,
  DetailDrawer,
  InlineFeedback,
  PasswordField,
  PopoverField,
  TextAreaField,
  TextField,
  ToggleField,
  ToolbarGroup,
  VNextDialog,
} from '../../../shared'
import { AdminSections } from '../shared/AdminSections'
import layout from '../shared/EditorLayout.module.css'
import { TableIdentity } from '../shared/TableIdentity'
import { formatAdminDate } from '../shared/adminFormat'
import { useAdminSubmission } from '../shared/useAdminSubmission'
import { adminRoleLabel, assignableRoles, groupOptions, isStudentRole } from './userPresentation'

type EditorProps = {
  groups: StudentGroupBriefModel[]
  actorRole?: Role | null
  onClose: () => void
}

type Fields = {
  userName: string
  email: string
  phone?: string | null
  realName?: string | null
  stdNumber?: string | null
  role: Role
  studentGroupIds: number[]
}

function accountFields(user?: UserInfoModel): Fields {
  return {
    userName: user?.userName ?? '',
    email: user?.email ?? '',
    realName: user?.realName ?? '',
    phone: user?.phone ?? '',
    stdNumber: user?.stdNumber ?? '',
    role: user?.role ?? Role.Student,
    studentGroupIds: user?.studentGroups?.flatMap((group) => (group.id ? [group.id] : [])) ?? [],
  }
}

function normalized(fields: Fields) {
  return {
    userName: fields.userName.trim(),
    email: fields.email.trim(),
    realName: fields.realName?.trim(),
    phone: fields.phone?.trim(),
    stdNumber: fields.stdNumber?.trim(),
    studentGroupIds: isStudentRole(fields.role) ? fields.studentGroupIds : [],
  }
}

type FieldProps = { fields: Fields; onChange: (fields: Fields) => void }

function AccountFields({
  fields,
  onChange,
  groups,
  actorRole,
  isSelf,
  creating,
}: FieldProps & Pick<EditorProps, 'groups' | 'actorRole'> & { isSelf?: boolean; creating?: boolean }) {
  const roles = assignableRoles(actorRole)
  const editable = !isSelf && roles.includes(fields.role)
  const ids = fields.studentGroupIds
  const options = groupOptions(groups)
  const selected = new Set(ids.map(String))
  const names = options.filter((o) => selected.has(o.value)).map((o) => o.label)
  return (
    <>
      <TextField
        label="用户名"
        maxLength={15}
        minLength={creating ? 3 : undefined}
        onValueChange={(userName) => onChange({ ...fields, userName })}
        required
        value={fields.userName}
      />
      <PopoverField
        label="权限角色"
        disabled={!editable}
        options={(editable ? roles : [fields.role]).map((value) => ({ value, label: adminRoleLabel(value) }))}
        onChange={(value) => onChange({ ...fields, role: value as Role })}
        value={fields.role}
      />
      <TextField
        label="邮箱"
        onValueChange={(email) => onChange({ ...fields, email })}
        required={creating}
        type="email"
        value={fields.email}
      />
      {isStudentRole(fields.role) && (
        <PopoverField
          label="所属学员组"
          disabled={!options.length}
          options={options}
          value={selected}
          triggerLabel={names.join('、') || (ids.length ? '已选 ' + ids.length + ' 组' : '未分组')}
          onChange={(value) => {
            const id = Number(value)
            onChange({
              ...fields,
              studentGroupIds: selected.has(value) ? ids.filter((item) => item !== id) : [...ids, id],
            })
          }}
        />
      )}
    </>
  )
}

function ProfileFields({ fields, onChange }: FieldProps) {
  return (
    <>
      <TextField
        label="真实姓名"
        maxLength={128}
        onValueChange={(realName) => onChange({ ...fields, realName })}
        value={fields.realName ?? ''}
      />
      <TextField
        label="学号"
        maxLength={64}
        onValueChange={(stdNumber) => onChange({ ...fields, stdNumber })}
        value={fields.stdNumber ?? ''}
      />
      <TextField
        label="手机号"
        type="tel"
        onValueChange={(phone) => onChange({ ...fields, phone })}
        value={fields.phone ?? ''}
      />
    </>
  )
}

export function UserCreateDialog({
  groups,
  actorRole,
  onClose,
  onCreate,
}: EditorProps & { onCreate: (payload: UserCreateModel) => Promise<void> }) {
  const [fields, setFields] = useState(() => accountFields())
  const [password, setPassword] = useState('')
  const { saving, failure, submit } = useAdminSubmission()
  const valid = fields.userName.trim().length >= 3 && password && fields.email.trim()
  function create() {
    return submit(async () => {
      await onCreate({ ...normalized(fields), password, assignedRole: fields.role })
      onClose()
    }, '用户创建失败。')
  }
  return (
    <VNextDialog
      open
      wide
      title="新建用户"
      onClose={onClose}
      closeDisabled={saving}
      footer={
        <>
          <ActionButton disabled={saving} onClick={onClose}>
            取消
          </ActionButton>
          <ActionButton
            disabled={!valid}
            loading={saving}
            icon={<UserPlus size={16} />}
            onClick={create}
            tone="primary"
          >
            创建用户
          </ActionButton>
        </>
      }
    >
      <div className={layout.pair}>
        <AccountFields fields={fields} onChange={setFields} groups={groups} actorRole={actorRole} creating />
        <PasswordField
          label="初始密码"
          autoComplete="new-password"
          onValueChange={setPassword}
          required
          value={password}
        />
        <ProfileFields fields={fields} onChange={setFields} />
      </div>
      {failure && <InlineFeedback tone="danger">{failure}</InlineFeedback>}
    </VNextDialog>
  )
}

const sections = [
  { id: 'account', label: '账号与分组' },
  { id: 'profile', label: '个人资料' },
  { id: 'history', label: '访问记录' },
] as const

export function UserDetailDrawer({
  user,
  groups,
  actorRole,
  currentUserId,
  onClose,
  onSave,
  onConfirm,
}: EditorProps & {
  user: UserInfoModel
  currentUserId?: string | null
  onSave: (userId: string, payload: AdminUserInfoModel) => Promise<void>
  onConfirm: (action: 'delete' | 'reset') => void
}) {
  const [fields, setFields] = useState(() => accountFields(user))
  const [bio, setBio] = useState(user.bio ?? '')
  const [emailConfirmed, setEmailConfirmed] = useState(user.emailConfirmed ?? false)
  const [section, select] = useState<(typeof sections)[number]['id']>('account')
  const { saving, failure, submit } = useAdminSubmission()
  const isSelf = Boolean(user.id && user.id === currentUserId)
  const canDelete = actorRole === Role.Admin || actorRole === Role.SuperAdmin
  function save() {
    const id = user.id
    if (!id) return
    return submit(async () => {
      await onSave(id, { ...normalized(fields), role: fields.role, bio: bio.trim(), emailConfirmed })
      onClose()
    }, '用户信息保存失败。')
  }
  return (
    <DetailDrawer
      open
      title={user.userName || '用户详情'}
      onClose={onClose}
      footer={
        <div className={layout.heading}>
          <ToolbarGroup>
            <ActionButton
              disabled={!user.id || saving}
              icon={<KeyRound size={16} />}
              onClick={() => onConfirm('reset')}
            >
              重置密码
            </ActionButton>
            {canDelete && (
              <ActionButton
                disabled={!user.id || saving || isSelf}
                icon={<Trash2 size={16} />}
                onClick={() => onConfirm('delete')}
                tone="danger"
              >
                删除
              </ActionButton>
            )}
          </ToolbarGroup>
          <ActionButton
            disabled={
              !user.id ||
              !fields.userName.trim() ||
              (fields.userName !== user.userName && fields.userName.trim().length < 3)
            }
            loading={saving}
            icon={<Save size={16} />}
            onClick={save}
            tone="primary"
          >
            保存修改
          </ActionButton>
        </div>
      }
    >
      <div className={layout.stack}>
        <AdminSections label="用户分区" sections={sections} section={section} onChange={select} />
        {section === 'account' && (
          <>
            <div className={layout.pair}>
              <AccountFields
                fields={fields}
                onChange={setFields}
                groups={groups}
                actorRole={actorRole}
                isSelf={isSelf}
              />
            </div>
            <ToggleField
              checked={fields.role !== Role.Banned && emailConfirmed}
              disabled={fields.role === Role.Banned}
              description={fields.role === Role.Banned ? '此角色已停用，无法登录。' : undefined}
              label="账号允许登录"
              onChange={setEmailConfirmed}
            />
          </>
        )}
        {section === 'profile' && (
          <>
            <div className={layout.pair}>
              <ProfileFields fields={fields} onChange={setFields} />
            </div>
            <TextAreaField label="个人简介" maxLength={128} onValueChange={setBio} rows={3} value={bio} />
          </>
        )}
        {section === 'history' && (
          <div className={layout.pair}>
            <TableIdentity title="用户 ID" detail={user.id || '—'} />
            <TableIdentity title="最近 IP" detail={user.ip || '—'} />
            <TableIdentity title="注册时间" detail={formatAdminDate(user.registerTimeUtc)} />
            <TableIdentity title="最后访问" detail={formatAdminDate(user.lastVisitedUtc)} />
          </div>
        )}
        {failure && <InlineFeedback tone="danger">{failure}</InlineFeedback>}
      </div>
    </DetailDrawer>
  )
}

export function PasswordResultDialog({ password, onClose }: { password: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  return (
    <VNextDialog
      open
      title="密码已重置"
      onClose={onClose}
      description="该随机密码只在本次操作结果中展示，请通过安全渠道交付给用户。"
      footer={
        <ActionButton onClick={onClose} tone="primary">
          完成
        </ActionButton>
      }
    >
      <ToolbarGroup>
        <code>{password}</code>
        <ActionButton
          icon={<Copy size={16} />}
          onClick={async () => {
            await navigator.clipboard.writeText(password)
            setCopied(true)
          }}
        >
          {copied ? '已复制' : '复制密码'}
        </ActionButton>
      </ToolbarGroup>
    </VNextDialog>
  )
}
