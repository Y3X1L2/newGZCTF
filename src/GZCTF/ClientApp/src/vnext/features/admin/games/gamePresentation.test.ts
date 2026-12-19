import { describe, expect, it } from 'vitest'
import { ChallengeCategory, ChallengeType, EnvironmentType, GameType, ImageStatus, ImageType, OSType } from '@Api'
import { challengeConfigurationIssues, emptyGameCreateDraft, formatGameSchedule, fromLocalDateTimeInput, gameCreatePayload, gameLifecycle, toLocalDateTimeInput, validateGameCreateDraft, validateGameImportFile } from './gamePresentation'
import { templateAvailableForEnvironment } from './../questions/challengeOptions'

describe('game admin presentation', () => {
  it('keeps both years across New Year and only repeats dates when needed', () => {
    const year = new Date().getFullYear()
    const start = new Date(year, 11, 31, 18, 30).getTime()
    const later = new Date(year, 11, 31, 20, 15).getTime()
    const next = new Date(year + 1, 0, 1, 1, 30).getTime()
    expect(formatGameSchedule({ start, end: later }, true)).toEqual({ start: '12/31 18:30', end: '20:15' })
    expect(formatGameSchedule({ start, end: next }, true)).toEqual({
      start: `${year}/12/31 18:30`, end: `${year + 1}/01/01 01:30`,
    })
  })

  it('derives the lifecycle from the real start and end timestamps', () => {
    const game = { start: 2_000, end: 4_000 }
    expect(gameLifecycle(game, 1_000)).toBe('scheduled')
    expect(gameLifecycle(game, 3_000)).toBe('running')
    expect(gameLifecycle(game, 4_000)).toBe('ended')
  })

  it('creates hidden games and preserves the selected business settings', () => {
    const draft = {
      ...emptyGameCreateDraft(1_000),
      title: '  Phase 5B Test  ',
      summary: '  summary  ',
      gameType: GameType.AWDP,
      inviteCode: ' invite ',
      teamMemberCountLimit: 4,
    }
    expect(validateGameCreateDraft(draft)).toEqual([])
    expect(gameCreatePayload(draft)).toMatchObject({
      title: 'Phase 5B Test',
      summary: 'summary',
      gameType: GameType.AWDP,
      hidden: true,
      inviteCode: 'invite',
      teamMemberCountLimit: 4,
    })
    expect(gameCreatePayload(draft)).not.toHaveProperty('bloodBonus')
  })

  it('rejects invalid times and non-zip import files before a request is sent', () => {
    const draft = { ...emptyGameCreateDraft(), title: 'Test', end: emptyGameCreateDraft().start }
    expect(validateGameCreateDraft(draft)).toContain('比赛结束时间必须晚于开始时间。')
    expect(validateGameImportFile({ name: 'game.json', size: 10, type: 'application/json' })).toHaveLength(2)
    expect(validateGameImportFile({ name: 'game.zip', size: 10, type: 'application/zip' })).toEqual([])
  })

  it('keeps incomplete local date-time input outside the timestamp model', () => {
    expect(toLocalDateTimeInput(Number.NaN)).toBe('')
    expect(toLocalDateTimeInput(Number.POSITIVE_INFINITY)).toBe('')
    expect(Number.isNaN(fromLocalDateTimeInput(''))).toBe(true)
    expect(Number.isNaN(fromLocalDateTimeInput('2026-07-16T'))).toBe(true)

    const complete = '2026-07-16T19:30'
    expect(toLocalDateTimeInput(fromLocalDateTimeInput(complete))).toBe(complete)
  })

  it('allows text-only static challenges and checks dynamic attachments on each rule', () => {
    const detail = {
      title: '示例', category: ChallengeCategory.Web, isEnabled: true, acceptedCount: 0,
      containerImage: '', submissionLimit: 0, originalScore: 100, minScoreRate: 0.25, difficulty: 5,
      flags: [{ id: 1 }], attachment: null,
    }
    expect(challengeConfigurationIssues({ ...detail, type: ChallengeType.StaticAttachment })).toEqual([])
    expect(challengeConfigurationIssues({ ...detail, type: ChallengeType.DynamicAttachment }))
      .toEqual(['有判题规则未绑定动态附件'])
    expect(challengeConfigurationIssues({ ...detail, type: ChallengeType.DynamicAttachment, flags: [] }))
      .toEqual(['缺少 Flag'])
  })

  it('reports only configuration facts available in challenge detail', () => {
    expect(
      challengeConfigurationIssues({
        title: 'Docker',
        category: ChallengeCategory.Web,
        type: ChallengeType.DynamicContainer,
        environment: EnvironmentType.Docker,
        containerImage: '',
        exposePort: null,
      })
    ).toEqual(['缺少 Docker 镜像', '缺少暴露端口'])
  })

  it('offers ready Windows templates without the legacy Cloudbase credential flag', () => {
    const template = {
      id: 41,
      name: 'fixed-rdp',
      status: ImageStatus.Ready,
      imageType: ImageType.Qcow2,
      osType: OSType.Windows,
      fileSize: 1,
      description: null,
      errorMessage: null,
      imageHash: 'sha256',
      uploadedAt: Date.now(),
      registryUrl: null,
      supportsInstanceCredentials: false,
    }

    expect(templateAvailableForEnvironment(template, EnvironmentType.WindowsVM)).toBe(true)
    expect(
      templateAvailableForEnvironment({ ...template, status: ImageStatus.Error }, EnvironmentType.WindowsVM)
    ).toBe(false)
  })
})
