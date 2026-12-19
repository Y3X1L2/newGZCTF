import { Search, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ActionButton, InlineFeedback, PopoverField, TextField, VNextDialog } from '../../../shared'
import { errorMessage } from '../../../shared/errors'
import styles from './EditorLayout.module.css'

interface Candidate {
  userId?: string | null
  userName?: string | null
  realName?: string | null
  stdNumber?: string | null
}

function candidateOptions(candidates: Candidate[]) {
  return candidates.flatMap(({ userId, realName, userName, stdNumber }) => {
    if (!userId) return []
    const name = realName || userName || userId
    const detail = stdNumber || (userName !== name ? userName : null)
    return [{ value: userId, label: detail ? name + ' · ' + detail : name }]
  })
}

export function MemberPickerDialog({
  title,
  description,
  name,
  minLength = 0,
  find,
  onAdd,
  onClose,
}: {
  title: string
  description: string
  name: '教师' | '学员'
  minLength?: number
  find: (keyword: string) => Promise<Candidate[]>
  onAdd: (id: string) => Promise<void>
  onClose: () => void
}) {
  const [keyword, setKeyword] = useState('')
  const [options, setOptions] = useState<{ value: string; label: string }[]>([])
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState<'search' | 'add' | null>(null)
  const [failure, setFailure] = useState('')

  async function search(event: FormEvent) {
    event.preventDefault()
    if (busy || keyword.trim().length < minLength) return
    setBusy('search')
    setFailure('')
    setOptions([])
    setSelected('')
    try {
      const results = candidateOptions(await find(keyword.trim()))
      setOptions(results)
      setSelected(results[0]?.value ?? '')
      if (!results.length) setFailure('没有可添加的' + name + '。')
    } catch (error) {
      setFailure(errorMessage(error, name + '搜索失败。'))
    } finally {
      setBusy(null)
    }
  }

  async function add() {
    if (!selected || busy) return
    setBusy('add')
    setFailure('')
    try {
      await onAdd(selected)
      onClose()
    } catch (error) {
      setFailure(errorMessage(error, '添加' + name + '失败。'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <VNextDialog
      open
      wide
      title={title}
      description={description}
      closeDisabled={busy === 'add'}
      onClose={onClose}
      footer={
        <>
          <ActionButton disabled={busy === 'add'} onClick={onClose}>
            取消
          </ActionButton>
          <ActionButton
            disabled={!selected || !!busy}
            loading={busy === 'add'}
            icon={<UserPlus size={16} />}
            onClick={add}
            tone="primary"
          >
            添加{name}
          </ActionButton>
        </>
      }
    >
      <div className={styles.stack}>
        <form className={styles.searchForm} onSubmit={search}>
          <TextField
            label={'搜索' + name}
            disabled={!!busy}
            onValueChange={(value) => {
              setKeyword(value)
              setOptions([])
              setSelected('')
              setFailure('')
            }}
            placeholder="输入姓名或用户名"
            value={keyword}
          />
          <ActionButton
            size="field"
            loading={busy === 'search'}
            disabled={!!busy || keyword.trim().length < minLength}
            icon={<Search size={16} />}
            type="submit"
          >
            搜索
          </ActionButton>
        </form>
        <PopoverField
          label={'选择' + name}
          onChange={setSelected}
          value={selected}
          disabled={!options.length || !!busy}
          options={options.length ? options : [{ value: '', label: '请选择搜索结果' }]}
        />
        {failure && <InlineFeedback tone="danger">{failure}</InlineFeedback>}
      </div>
    </VNextDialog>
  )
}
