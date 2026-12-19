import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChallengeCategory, ChallengeType, Difficulty, EnvironmentType, NetworkMode } from '@Api'
import { ExerciseAdminDraft, exerciseAdminApi, normalizeExerciseRuntime } from './exerciseAdminApi'

function containerDraft(): ExerciseAdminDraft {
  return {
    title: 'lab', content: 'content', category: ChallengeCategory.Web,
    type: ChallengeType.StaticContainer, difficulty: Difficulty.Baby,
    credit: false, isEnabled: true, tags: ['web'], hints: [], flags: [], attachment: null,
    containerImage: 'registry.test/lab:v1', memoryLimit: 128, storageLimit: 512,
    cpuCount: 2, exposePort: 8080, networkMode: NetworkMode.Open,
    environment: EnvironmentType.Docker, imageTemplateId: 12, flagTemplate: 'flag{[GUID]}', submissionLimit: 0,
  }
}

describe('exerciseAdminApi', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('loads the management route and retains disabled exercises', async () => {
    const rows = { items: [{ id: 7, title: 'draft', isEnabled: false }], total: 27, page: 2, pageSize: 20 }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => rows })
    vi.stubGlobal('fetch', fetchMock)

    expect(await exerciseAdminApi.list('draft', 2, 20)).toEqual(rows)
    expect(fetchMock).toHaveBeenCalledWith('/api/exercise/manage/page?Page=2&PageSize=20&Search=draft', undefined)
  })

  it('sends the selected filters with server pagination', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
    vi.stubGlobal('fetch', fetchMock)
    await exerciseAdminApi.list(' title ', 2, 50, { category: 'Web', difficulty: 'Baby', tag: 'a&b' })
    const url = new URL(fetchMock.mock.calls[0][0], 'https://example.test')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      Page: '2', PageSize: '50', Search: 'title', Categories: 'Web', Difficulties: 'Baby', Tags: 'a&b',
    })
  })

  it('does not turn a denied management response into an empty list', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false, status: 403, json: async () => ({ title: 'Forbidden' }),
    }))

    await expect(exerciseAdminApi.list()).rejects.toThrow('Forbidden')
  })

  it('clears hidden runtime bindings when a container becomes an attachment exercise', () => {
    const draft = { ...containerDraft(), type: ChallengeType.StaticAttachment }
    const normalized = normalizeExerciseRuntime(draft)

    expect(normalized).toMatchObject({
      title: 'lab', type: ChallengeType.StaticAttachment, environment: EnvironmentType.None,
      imageTemplateId: null, containerImage: null, exposePort: null,
      memoryLimit: null, storageLimit: null, cpuCount: null,
      networkMode: null, flagTemplate: null,
    })
    expect(draft.imageTemplateId).toBe(12)
    expect(normalized.tags).toBe(draft.tags)
  })

  it('does not change a container exercise runtime', () => {
    const draft = containerDraft()
    expect(normalizeExerciseRuntime(draft)).toBe(draft)
  })
})
