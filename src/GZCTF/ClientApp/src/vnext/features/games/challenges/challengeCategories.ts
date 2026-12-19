import { ChallengeCategory } from '@Api'

const categoryNames: Record<ChallengeCategory, string> = {
  [ChallengeCategory.Misc]: '综合',
  [ChallengeCategory.Crypto]: '密码学',
  [ChallengeCategory.Pwn]: '二进制',
  [ChallengeCategory.Web]: 'Web',
  [ChallengeCategory.Reverse]: '逆向',
  [ChallengeCategory.Blockchain]: '区块链',
  [ChallengeCategory.Forensics]: '数字取证',
  [ChallengeCategory.Hardware]: '硬件',
  [ChallengeCategory.Mobile]: '移动安全',
  [ChallengeCategory.PPC]: '编程',
  [ChallengeCategory.AI]: '人工智能',
  [ChallengeCategory.Pentest]: '渗透测试',
  [ChallengeCategory.OSINT]: '开源情报',
  [ChallengeCategory.IR]: '应急响应',
}

export function categoryLabel(category: string) {
  const code = Object.keys(categoryNames).find((key) => key.toLowerCase() === category.toLowerCase()) as
    | ChallengeCategory
    | undefined
  return code ? categoryNames[code] : category
}
