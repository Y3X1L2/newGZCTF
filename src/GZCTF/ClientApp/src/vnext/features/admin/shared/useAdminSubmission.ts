import { useState } from 'react'
import { errorMessage } from '../../../shared/errors'

/** 表单数据由各编辑器持有，只统一提交状态和失败反馈。 */
export function useAdminSubmission() {
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')
  async function submit(action: () => Promise<void>, fallback: string) {
    if (saving) return
    setSaving(true)
    setFailure('')
    try {
      await action()
    } catch (error) {
      setFailure(errorMessage(error, fallback))
    } finally {
      setSaving(false)
    }
  }
  return { saving, failure, submit, clearFailure: () => setFailure('') }
}
