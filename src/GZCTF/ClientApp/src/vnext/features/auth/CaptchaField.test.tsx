import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { CaptchaProvider } from '@Api'
import { VNextThemeProvider } from '../../app/VNextThemeProvider'
import { CaptchaField, type CaptchaHandle } from './CaptchaField'
import { authApi } from './api/authApi'

afterEach(() => vi.restoreAllMocks())

it('keeps an unavailable challenge invalid and retries the configuration from the keyboard', async () => {
  const load = vi.spyOn(authApi, 'captchaInfo')
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValueOnce({ type: CaptchaProvider.CloudflareTurnstile })
  const ref = createRef<CaptchaHandle>()
  const user = userEvent.setup()
  render(<VNextThemeProvider><CaptchaField action="login" ref={ref} /></VNextThemeProvider>)

  expect(await screen.findByRole('alert')).toHaveTextContent('无法读取安全验证配置')
  expect(await ref.current?.getToken()).toEqual({ valid: false, token: null })
  await user.tab()
  expect(screen.getByRole('button', { name: '重新读取安全验证配置' })).toHaveFocus()
  await user.keyboard('{Enter}')
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('缺少站点密钥'))
  expect(load).toHaveBeenCalledTimes(2)
  expect(await ref.current?.getToken()).toEqual({ valid: false, token: null })
})
