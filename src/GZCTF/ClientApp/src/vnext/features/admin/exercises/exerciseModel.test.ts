import { describe, expect, it, vi } from 'vitest'
import { ChallengeType, EnvironmentType, FileType } from '@Api'
import { exerciseDraft, exercisePayload, newFlag, validateExercise } from './exerciseModel'

describe('exercise editor', () => {
  it('keeps pending files on their own rule after deleting an earlier rule', async () => {
    const draft = exerciseDraft()
    const file = new File(['sample'], 'attachment.csv')
    draft.flags.push({ ...newFlag(), flag: 'second', attachmentType: FileType.Local, file })
    draft.flags.shift()
    const upload = vi.fn().mockResolvedValue('hash')
    const payload = await exercisePayload(draft, upload)
    expect(upload).toHaveBeenCalledExactlyOnceWith(file)
    expect(payload.flags[0]).toMatchObject({ orderIndex: 0, fileHash: 'hash', maxAttempts: 0 })
    expect(payload.flags[0]).not.toHaveProperty('key')
    expect(payload.flags[0]).not.toHaveProperty('file')
  })

  it('only uploads active local attachments and removes unused runtime data', async () => {
    const draft = exerciseDraft()
    draft.attachment = { attachmentType: FileType.Remote, remoteUrl: 'https://example.test/a', file: new File([], 'stale') }
    draft.flags[0].flag = 'value'
    draft.tagsText = '甲，乙, 甲、丙'
    const upload = vi.fn()
    const payload = await exercisePayload(draft, upload)
    expect(upload).not.toHaveBeenCalled()
    expect(payload).toMatchObject({
      environment: EnvironmentType.None, submissionLimit: 0, tags: ['甲', '乙', '丙'],
      attachment: { fileHash: null, remoteUrl: 'https://example.test/a' },
    })
  })

  it('preserves exercise image bindings when editing a container', async () => {
    const draft = exerciseDraft()
    draft.type = ChallengeType.StaticContainer
    draft.imageTemplateId = 17
    draft.containerImage = 'registry.test/demo'
    const payload = await exercisePayload(draft, vi.fn())
    expect(payload).toMatchObject({ imageTemplateId: 17, containerImage: 'registry.test/demo' })
    expect(exerciseDraft(payload)).toMatchObject({ imageTemplateId: 17, containerImage: 'registry.test/demo' })
  })

  it('locates incomplete rules and runtime fields in the correct section', async () => {
    const draft = exerciseDraft()
    expect(validateExercise(draft)?.section).toBe('basic')
    draft.title = 'test'
    expect(validateExercise(draft)?.section).toBe('resources')
    draft.flags[0].flag = 'value'
    expect(validateExercise(draft)).toBeNull()
    draft.type = ChallengeType.DynamicAttachment
    expect(validateExercise(draft)?.section).toBe('resources')
    draft.flags[0].attachmentType = FileType.Local
    draft.flags[0].file = new File([], 'stale')
    draft.type = ChallengeType.DynamicContainer
    draft.containerImage = 'example.test/lab'
    expect(validateExercise(draft)?.section).toBe('environment')
    draft.flagTemplate = 'template'
    expect(validateExercise(draft)).toBeNull()
    const upload = vi.fn()
    expect((await exercisePayload(draft, upload)).flags).toEqual([])
    expect(upload).not.toHaveBeenCalled()
  })
})
