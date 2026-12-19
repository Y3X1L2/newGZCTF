import { describe, expect, it } from 'vitest'
import { greetingFor, greetingSize } from './homeGreeting'

describe('home greeting', () => {
  it('follows the local hour', () => {
    expect([4, 5, 10, 11, 12, 13, 17, 18, 22, 23, 0].map(greetingFor)).toEqual([
      '夜深了',
      '早上好',
      '早上好',
      '中午好',
      '中午好',
      '下午好',
      '下午好',
      '晚上好',
      '晚上好',
      '夜深了',
      '夜深了',
    ])
  })

  it('sizes greetings across Latin and CJK nicknames', () => {
    expect(['早上好，Ada', '早上好，四个汉字名', '早上好，非常长的中文昵称', '早上好，这是一段接近用户名上限的中文昵称'].map(greetingSize))
      .toEqual(['xl', 'l', 'm', 's'])
  })
})
