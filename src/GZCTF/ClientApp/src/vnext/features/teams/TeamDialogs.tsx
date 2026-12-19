import { Check } from 'lucide-react'
import { FormEvent, useState } from 'react'
import { TeamInfoModel } from '@Api'
import { TextAreaField, TextField } from '../../shared/FormControls'
import { ActionButton, InlineFeedback, VNextDialog } from '../../shared/Interaction'
import { SegmentedControl, segmentedItemClassName } from '../../shared/SegmentedControl'
import { errorMessage } from '../../shared/errors'
import { TeamAvatar } from './TeamAvatar'
import styles from './TeamDialogs.module.css'
import { teamApi, useTeamSearch } from './teamApi'
import { TeamFeedback } from './teamTypes'

const joinModes = [
  { id: 'search', label: '搜索战队' },
  { id: 'code', label: '邀请码加入' },
] as const

interface TeamDialogsProps {
  createOpen: boolean
  joinOpen: boolean
  joinMode: 'search' | 'code'
  teams?: TeamInfoModel[]
  onCreateClose: () => void
  onJoinClose: () => void
  onJoinModeChange: (mode: 'search' | 'code') => void
  onFeedback: (feedback: TeamFeedback) => void
  onTeamCreated: (teamId?: number) => void
  onTeamsChanged: () => Promise<unknown>
}

export function TeamDialogs({
  createOpen,
  joinOpen,
  joinMode,
  teams,
  onCreateClose,
  onJoinClose,
  onJoinModeChange,
  onFeedback,
  onTeamCreated,
  onTeamsChanged,
}: TeamDialogsProps) {
  const [createName, setCreateName] = useState('')
  const [createBio, setCreateBio] = useState('')
  const [inviteToken, setInviteToken] = useState('')
  const [searchHint, setSearchHint] = useState('')
  const [requestMessage, setRequestMessage] = useState('')
  const [targetTeamId, setTargetTeamId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const query = searchHint.trim().replace(/^#(?=\d+$)/, '')
  const canSearch = query.length >= 2 || /^\d+$/.test(query)
  const searchMode = joinMode === 'search'
  const {
    data: searchResults,
    error: searchError,
    isLoading: searching,
    mutate: retrySearch,
  } = useTeamSearch(query, joinOpen && searchMode && canSearch)
  const results = canSearch && !searching && !searchError ? searchResults : undefined
  const joinedTeamIds = new Set(teams?.map((team) => team.id))
  const targetTeam = results?.find((team) => team.id === targetTeamId && !joinedTeamIds.has(team.id))

  const closeCreate = () => {
    setFormError(null)
    onCreateClose()
  }

  const closeJoin = () => {
    setFormError(null)
    setInviteToken('')
    setSearchHint('')
    setTargetTeamId(null)
    setRequestMessage('')
    onJoinClose()
  }

  const createTeam = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting || !createName.trim()) return
    setSubmitting(true)
    setFormError(null)
    try {
      const response = await teamApi.create({ name: createName.trim(), bio: createBio.trim() })
      await onTeamsChanged().catch(() => undefined)
      onTeamCreated(response.id)
      setCreateName('')
      setCreateBio('')
      closeCreate()
      onFeedback({ tone: 'success', message: '战队已创建。' })
    } catch (error) {
      setFormError(errorMessage(error, '战队创建失败。'))
    } finally {
      setSubmitting(false)
    }
  }

  const joinByCode = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting || !inviteToken.trim()) return
    setSubmitting(true)
    setFormError(null)
    try {
      await teamApi.joinByInviteCode(inviteToken.trim())
      await onTeamsChanged().catch(() => undefined)
      closeJoin()
      onFeedback({ tone: 'success', message: '已通过邀请码加入战队。' })
    } catch (error) {
      setFormError(errorMessage(error, '邀请码无效或加入失败。'))
    } finally {
      setSubmitting(false)
    }
  }

  const sendJoinRequest = async () => {
    if (submitting || !targetTeam?.id) return
    setSubmitting(true)
    setFormError(null)
    try {
      await teamApi.requestToJoin(targetTeam.id, requestMessage.trim())
      closeJoin()
      onFeedback({ tone: 'success', message: '加入申请已提交，等待队长审核。' })
    } catch (error) {
      setFormError(errorMessage(error, '加入申请提交失败。'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <VNextDialog
        closeDisabled={submitting}
        footer={
          <>
            <ActionButton disabled={submitting} onClick={closeCreate} type="button">
              取消
            </ActionButton>
            <ActionButton
              loading={submitting}
              disabled={!createName.trim()}
              form="vnext-create-team-form"
              tone="primary"
              type="submit"
            >
              创建
            </ActionButton>
          </>
        }
        onClose={closeCreate}
        open={createOpen}
        title="创建战队"
      >
        <form className={styles.dialogForm} id="vnext-create-team-form" onSubmit={createTeam}>
          <TextField
            label="战队名称"
            disabled={submitting}
            maxLength={20}
            onValueChange={setCreateName}
            required
            value={createName}
          />
          <TextAreaField
            label="战队简介（选填）"
            disabled={submitting}
            maxLength={72}
            onValueChange={setCreateBio}
            rows={4}
            value={createBio}
          />
          {formError && createOpen ? <InlineFeedback tone="danger">{formError}</InlineFeedback> : null}
        </form>
      </VNextDialog>

      <VNextDialog
        closeDisabled={submitting}
        footer={
          <>
            <ActionButton disabled={submitting} onClick={closeJoin} type="button">
              取消
            </ActionButton>
            {searchMode ? (
              <ActionButton
                disabled={!targetTeam}
                loading={submitting}
                onClick={sendJoinRequest}
                tone="primary"
                type="button"
              >
                提交申请
              </ActionButton>
            ) : (
              <ActionButton
                disabled={!inviteToken.trim()}
                form="vnext-join-team-form"
                loading={submitting}
                tone="primary"
                type="submit"
              >
                加入
              </ActionButton>
            )}
          </>
        }
        onClose={closeJoin}
        open={joinOpen}
        title="加入战队"
        wide
      >
        <div className={styles.searchDialog}>
          <SegmentedControl aria-label="加入方式" activeKey={joinMode} role="group">
            {joinModes.map(({ id, label }) => (
              <button
                aria-pressed={joinMode === id}
                className={segmentedItemClassName}
                disabled={submitting}
                key={id}
                onClick={() => {
                  setFormError(null)
                  onJoinModeChange(id)
                }}
                type="button"
              >
                {label}
              </button>
            ))}
          </SegmentedControl>
          {searchMode ? (
            <>
              <TextField
                label="战队名称或 ID"
                autoComplete="off"
                disabled={submitting}
                onValueChange={(value) => {
                  setSearchHint(value)
                  setTargetTeamId(null)
                  setRequestMessage('')
                  setFormError(null)
                }}
                type="search"
                placeholder="搜索战队名称或 ID"
                value={searchHint}
              />
              {canSearch && searchError ? (
                <div>
                  <InlineFeedback tone="danger">战队搜索失败。</InlineFeedback>
                  <ActionButton onClick={() => retrySearch()} tone="ghost" type="button">
                    重试
                  </ActionButton>
                </div>
              ) : null}
              {canSearch && searching ? (
                <p className={styles.noResults} role="status">
                  正在搜索…
                </p>
              ) : null}
              {query && !canSearch ? <p className={styles.noResults}>请输入至少两个字符，或者输入战队 ID。</p> : null}
              {results ? (
                <div className={styles.searchResults}>
                  {results.map((team) => {
                    const selected = team.id === targetTeamId
                    const joined = joinedTeamIds.has(team.id)
                    return (
                      <button
                        aria-pressed={selected}
                        className={styles.searchResult}
                        disabled={submitting || joined || !team.id}
                        key={team.id}
                        onClick={() => {
                          setTargetTeamId(team.id ?? null)
                          setRequestMessage('')
                          setFormError(null)
                        }}
                        type="button"
                      >
                        <TeamAvatar team={team} />
                        <span className={styles.resultCopy}>
                          <strong>{team.name || '未命名战队'}</strong>
                          <small className={styles.noResults}>
                            {team.members?.length ?? 0} 名成员 · #{team.id}
                            {joined ? ' · 已加入' : ''}
                          </small>
                          {team.bio ? <small className={styles.noResults}>{team.bio}</small> : null}
                        </span>
                        {selected ? <Check aria-hidden="true" size={17} /> : null}
                      </button>
                    )
                  })}
                  {!results.length ? (
                    <p className={styles.noResults} role="status">
                      没有找到符合条件的战队。
                    </p>
                  ) : null}
                </div>
              ) : null}
              {targetTeam ? (
                <TextAreaField
                  label="申请说明（选填）"
                  disabled={submitting}
                  maxLength={128}
                  onValueChange={setRequestMessage}
                  rows={3}
                  value={requestMessage}
                />
              ) : null}
            </>
          ) : (
            <form className={styles.dialogForm} id="vnext-join-team-form" onSubmit={joinByCode}>
              <TextField
                label="邀请码"
                autoComplete="off"
                disabled={submitting}
                onValueChange={(value) => {
                  setInviteToken(value)
                  setFormError(null)
                }}
                placeholder="粘贴队长提供的邀请码"
                required
                value={inviteToken}
              />
            </form>
          )}
          {formError && joinOpen ? <InlineFeedback tone="danger">{formError}</InlineFeedback> : null}
        </div>
      </VNextDialog>
    </>
  )
}
