// All identities below belong to development fixtures. The signed-in account keeps its upstream profile.
const day = 86400000
const dimensionIds = ['web', 'pwn', 'reverse', 'crypto', 'forensics-ir', 'pentest-osint', 'misc-ai-ppc', 'other']
const dimensionLabels = ['Web', 'Pwn', 'Reverse', 'Crypto', '取证与响应', '渗透与情报', '综合', '其他']
const specialties = [
  [24, 3, 2, 16, 7, 4, 9, 2],
  [5, 18, 28, 6, 3, 2, 8, 3],
  [4, 2, 10, 5, 31, 14, 3, 4],
]
export const dossierMembers = [
  ['砚青', '记录协议与编码实验，把难点整理成可复读的手册。'],
  ['南星', '喜欢在字节之间寻找结构，负责二进制文件的读图笔记。'],
  ['木棉', '从时间线和图像细节入手，校对每一份数字档案。'],
].map(([userName, bio], i) => ({ id: 'f2aa10fd-790c-4021-8a37-1a6f4f38000' + (i + 1), userName, bio, captain: false }))

export function memberOverview(solvedByDimension, cadenceOffset, now) {
  const dimensions = solvedByDimension.map((solved, i) => {
    const attempted = solved + 2,
      submissions = attempted + 3
    return {
      id: dimensionIds[i],
      label: dimensionLabels[i],
      solved,
      attempted,
      submissions,
      acceptedSubmissions: solved,
      successRate: Math.round((solved * 100) / submissions),
      benchmarkP90: 36,
      radarValue: Math.round((solved * 100) / 36),
      sampleSufficient: true,
    }
  })
  const solved = dimensions.reduce((sum, item) => sum + item.solved, 0)
  const submissions = dimensions.reduce((sum, item) => sum + item.submissions, 0)
  const start = Math.floor(now / day) * day - 364 * day
  // Short study sessions and three collaborative projects give each specialty a distinct yearly rhythm.
  const season = [4, 3, 1, 2, 9, 14, 3, 1, 2, 11, 16, 5]
  const weights = Array.from({ length: 365 }, (_, i) => {
    const month = Math.min(11, Math.floor(i / 30.42))
    const cadence = (i + cadenceOffset * 3) % 7
    return (cadence === 1 || cadence === 5 ? 3 : 0.35) * season[(month + cadenceOffset) % 12]
  })
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0)
  let gained = 0,
    runningWeight = 0
  const increments = weights.map((weight) => {
    runningWeight += weight
    const target = Math.round((solved * runningWeight) / totalWeight)
    const delta = target - gained
    gained = target
    return delta
  })
  let sum = 0
  const trend = increments.map((delta, i) => ({
    date: new Date(start + i * day).toISOString().slice(0, 10),
    delta,
    cumulativeSolved: (sum += delta),
  }))
  return {
    window: '365d',
    generatedAt: now,
    dimensions,
    trend,
    metrics: {
      solved,
      submissions,
      acceptedSubmissions: solved,
      successRate: Math.round((solved * 100) / submissions),
      gameCount: 1,
      courseCount: 0,
      activeDays: increments.filter(Boolean).length,
    },
  }
}

function exhibition(team, rival, gameId, now) {
  const end = Math.floor(now / day) * day - 12 * day,
    start = end - 8 * 3600000
  const divisions = ['公开组', '校园组', '研习组'].map((name, i) => ({
    id: i + 1,
    name,
    defaultPermissions: 2147483647,
    configs: [],
  }))
  const tasks = [
    ['Web', '往返报文'],
    ['Reverse', '色卡字节序'],
    ['Crypto', '字母方阵'],
    ['Forensics', '档案时间戳'],
  ].map(([category, title], i) => ({
    id: 710 + i,
    category,
    title,
    score: 100 + i * 25,
    solved: i === 3 ? 1 : 2,
    totalFlags: 1,
    deadline: null,
  }))
  function scoreRow(entry, isWinner) {
    const solvedChallenges = tasks.slice(0, isWinner ? 4 : 3).map((task, i) => ({
      id: task.id,
      flagId: task.id * 10,
      score: task.score,
      type: (i === 1) !== isWinner ? 'FirstBlood' : 'SecondBlood',
      userName: entry.members[i % entry.members.length]?.userName,
      time: start + (45 + i * 62 + ((i === 1) !== isWinner ? 0 : 18)) * 60000,
    }))
    const score = solvedChallenges.reduce((total, s) => total + s.score, 0)
    return {
      id: entry.id,
      name: entry.name,
      avatar: entry.avatar ?? null,
      divisionId: isWinner ? 2 : 1,
      rank: isWinner ? 1 : 2,
      divisionRank: 1,
      score,
      ctfScore: score,
      awdScore: 0,
      pentestScore: 0,
      solvedCount: solvedChallenges.length,
      solvedChallenges,
      lastSubmissionTime: solvedChallenges.at(-1).time,
    }
  }
  const items = [scoreRow(rival, true), scoreRow(team, false)]
  const challenges = Object.fromEntries(
    tasks.map((task) => {
      const bloods = items
        .flatMap((entry) => {
          const solve = entry.solvedChallenges.find((solve) => solve.id === task.id)
          return solve ? [{ id: entry.id, name: entry.name, avatar: entry.avatar, submitTimeUtc: solve.time }] : []
        })
        .sort((a, b) => a.submitTimeUtc - b.submitTimeUtc)
      return [task.category, [{ ...task, bloods, disableBloodBonus: false }]]
    })
  )
  const scoreboard = {
    updateTimeUtc: end,
    bloodBonus: 0,
    timelines: [],
    items,
    divisions,
    challenges,
    challengeCount: tasks.length,
  }
  const info = {
    id: gameId,
    title: '纸上观测 · 秋季协作赛',
    summary: '四道资料判读题的结赛档案。',
    gameType: 'Jeopardy',
    start,
    end,
    teamCount: 2,
    limit: 4,
    divisions,
    practiceMode: false,
  }
  return { info, scoreboard }
}

export const clockworkCaptain = {
  id: 'f2aa10fd-790c-4021-8a37-1a6f4f380004',
  userName: '陆游标',
  bio: '整理测量笔记',
  captain: true,
}

export function createDossierSeed(team, rival, clockworkTeam) {
  const now = Date.now()
  const profiles = new Map(dossierMembers.map((member, index) => [
    member.id, { member, roster: team, facts: memberOverview(specialties[index], index, now) },
  ]))
  if (clockworkTeam) profiles.set(clockworkCaptain.id, {
    member: clockworkCaptain,
    roster: clockworkTeam,
    facts: memberOverview([8, 6, 12, 3, 7, 2, 16, 4], 4, now),
  })
  let pendingGame
  // Reserve an unused numeric key before advertising it, even when the catalog is paginated.
  async function reserve(read) {
    let id = 879510
    for (;;) {
      const response = await read('/api/game/' + id)
      if (response.status === 404) return exhibition(team, rival, id, now)
      if (!response.ok) throw new Error('无法核验演示赛事编号。')
      const existing = await response.json()
      if (existing?.id !== id) throw new Error('演示上游返回了不一致的赛事编号。')
      id++
    }
  }
  return async ({ url, method, profile, read, json }) => {
    if (method !== 'GET') return null
    const memberRoute = /^\/api\/users\/([^/]+)(?:\/(overview|activity|history))?$/.exec(url.pathname)
    if (memberRoute) {
      const record = profiles.get(memberRoute[1])
      if (!record) return null
      const { member, roster, facts } = record
      if (!memberRoute[2])
        return json({
          ...member,
          role: 'Student',
          registeredAt: now - 395 * day,
          publicTeam: roster.members.some((item) => item.id === member.id) ? { id: roster.id, name: roster.name } : null,
          taughtCourses: [],
        })
      if (memberRoute[2] === 'overview') {
        if ((url.searchParams.get('window') ?? '365d') !== '365d')
          return json({ title: '此演示档案仅提供年度统计。' }, 400)
        return json(facts)
      }
      if (memberRoute[2] === 'history') return json({ items: [], nextCursor: null })
      const from = url.searchParams.get('from') || '',
        to = url.searchParams.get('to') || '9999'
      return json(
        facts.trend
          .filter((p) => p.date >= from && p.date <= to)
          .map((p) => ({ date: p.date, ctf: p.delta, total: p.delta, training: 0, theory: 0, awdp: 0, penetration: 0 }))
      )
    }
    const match = /^\/api\/game(?:\/(\d+)(?:\/(scoreboard|details|notices))?)?$/.exec(url.pathname)
    if (!match || (match[1] && Number(match[1]) < 879510)) return null
    if (!pendingGame)
      pendingGame = reserve(read).catch((error) => {
        pendingGame = undefined
        throw error
      })
    const { info, scoreboard } = await pendingGame
    if (!match[1]) {
      const upstream = await read(url.pathname + url.search)
      if (!upstream.ok) return upstream
      const page = await upstream.json()
      if (!Array.isArray(page.data)) return json({ title: '赛事列表格式异常。' }, 502)
      const skip = Number(url.searchParams.get('skip') ?? 0),
        count = Number(url.searchParams.get('count') ?? 10)
      const total = page.total ?? skip + page.data.length
      const rows = skip <= total && total < skip + count ? [...page.data, info] : page.data
      return json({ ...page, data: rows, length: rows.length, total: total + 1 })
    }
    if (Number(match[1]) !== info.id) return null
    const participating = team.members.some((member) => member.id === profile?.userId)
    if (match[2] === 'scoreboard') return json(scoreboard)
    if (match[2] === 'notices') return json([])
    if (match[2] === 'details')
      return participating
        ? json({
            challenges: scoreboard.challenges,
            challengeCount: scoreboard.challengeCount,
            rank: scoreboard.items[1],
            teamToken: '',
            writeupRequired: false,
            writeupDeadline: info.end,
          })
        : json({ title: '仅参赛队员可查看。' }, 403)
    return json({
      ...info,
      status: participating ? 'Accepted' : 'Unsubmitted',
      teamName: participating ? team.name : null,
      division: participating ? 1 : null,
    })
  }
}
