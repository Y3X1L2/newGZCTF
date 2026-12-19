import type { AxiosResponse } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'
import api, { ContentType } from '@Api'
import { trainingAdminApi } from './trainingAdminApi'

afterEach(() => vi.restoreAllMocks())

describe('章节实验关联', () => {
  it.each([
    [null, 2],
    [2, null],
  ])('只更新关联 %s → %s，不再读取或更新整道题', async (previousChapterId, chapterId) => {
    const request = vi.spyOn(api, 'request').mockResolvedValue({ status: 204 } as AxiosResponse)
    await trainingAdminApi.bindChallenge(5, 10, previousChapterId, chapterId)
    expect(request).toHaveBeenCalledOnce()
    expect(request).toHaveBeenCalledWith({
      path: '/api/admin/training/courses/5/challenges/10/chapter',
      method: 'PUT',
      type: ContentType.Json,
      body: { previousChapterId, chapterId },
    })
  })

  it('并发冲突要求刷新，不覆盖其他修改', async () => {
    const request = vi.spyOn(api, 'request').mockRejectedValue({ response: { status: 409 } })
    await expect(trainingAdminApi.bindChallenge(5, 10, 2, null)).rejects.toThrow('请刷新后重试')
    expect(request).toHaveBeenCalledOnce()
  })

  it('不把意外响应当作成功', async () => {
    vi.spyOn(api, 'request').mockResolvedValue({ status: 200, data: '<html></html>' } as AxiosResponse)
    await expect(trainingAdminApi.bindChallenge(5, 10, null, 2)).rejects.toThrow('未能确认')
  })
})
