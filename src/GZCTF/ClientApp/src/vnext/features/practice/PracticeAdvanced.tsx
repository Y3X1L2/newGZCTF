import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { ActionButton, VNextDialog } from '../../shared'
import { practiceDifficultyLevels, practiceSources, type PracticeCatalog } from './usePracticeCatalog'
import styles from './PracticeAdvanced.module.css'

function toggle(values: string[], picks: string[]) {
  return picks.every((value) => values.includes(value))
    ? values.filter((value) => !picks.includes(value))
    : [...new Set([...values, ...picks])]
}

export function PracticeAdvanced({ catalog }: { catalog: PracticeCatalog }) {
  const [open, setOpen] = useState(false)
  const [levels, setLevels] = useState<string[]>([])
  const [sources, setSources] = useState<string[]>([])
  const active = catalog.level < 0 || catalog.sources.length > 0

  return (
    <>
      <ActionButton
        aria-haspopup="dialog"
        aria-label="高级筛选"
        className={styles.trigger}
        data-active={active || undefined}
        icon={<SlidersHorizontal aria-hidden size={16} />}
        onClick={() => {
          setLevels(catalog.difficulties)
          setSources(catalog.sources)
          setOpen(true)
        }}
        shape="pill"
        size="sm"
      >
        高级
      </ActionButton>
      <VNextDialog
        open={open}
        title="高级筛选"
        onClose={() => setOpen(false)}
        footer={
          <>
            <ActionButton tone="ghost" onClick={() => { setLevels([]); setSources([]) }}>重置高级条件</ActionButton>
            <ActionButton tone="primary" onClick={() => {
              catalog.setAdvanced(levels, sources)
              setOpen(false)
            }}>应用筛选</ActionButton>
          </>
        }
      >
        <div className={styles.fields}>
          <fieldset className={styles.group}>
            <legend className={styles.legend}>难度<span className={styles.hint}>可多选，留空不限</span></legend>
            <div className={styles.options}>
              {practiceDifficultyLevels.slice(1).map(({ label, values }) => (
                <label className={styles.option} key={label}>
                  <input
                    type="checkbox"
                    checked={values.every((value) => levels.includes(value))}
                    ref={(input) => {
                      if (input) input.indeterminate = !input.checked && values.some((value) => levels.includes(value))
                    }}
                    onChange={() => setLevels(toggle(levels, values))}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          {catalog.isTeacher && (
            <fieldset className={styles.group}>
              <legend className={styles.legend}>题目来源</legend>
              <div className={styles.options}>
                {practiceSources.map(({ label, value }) => (
                  <label className={styles.option} key={value}>
                    <input type="checkbox" checked={sources.includes(value)} onChange={() => setSources(toggle(sources, [value]))} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      </VNextDialog>
    </>
  )
}
