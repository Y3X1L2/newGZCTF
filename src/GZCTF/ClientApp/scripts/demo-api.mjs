// 本地内存演示 API。数据来自 scripts/demo-data，只供本机预览，不写盘，进程退出即丢弃。
// 内置演示账户支持 demo / demo 简写。判题未配置：答案提交如实返回 503。
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { questions, studyDaySample } from './demo-seed-content.mjs'
import { clockworkCaptain, dossierMembers, memberOverview } from './demo-seed-dossier.mjs'

const dataDir = join(dirname(fileURLToPath(import.meta.url)), 'demo-data')
const load = (name) => JSON.parse(readFileSync(join(dataDir, name), 'utf8'))
const day = 86400000
const sessionCookie = 'yinyu_demo_session'
export const demoAccount = { userName: 'demo-admin', password: 'yinyu-demo' }

const fail = (status, title) => Response.json({ title }, { status })
const unjudged = () => fail(503, '本地演示未配置判题，答案不会被核对。')

function downloadCsv(bytes, filename) {
  return new Response(bytes, {
    headers: {
      'cache-control': 'private, no-store',
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="' + filename + '"',
    },
  })
}

function gameFixture(source) {
  const id = 1
  const firstSolve = new Map()
  for (const team of source.rankings)
    for (const solve of team.solvedChallenges)
      if (!firstSolve.has(solve.id) || firstSolve.get(solve.id).time > solve.time)
        firstSolve.set(solve.id, { ...solve, team })
  const bloods = (cid) =>
    source.rankings
      .flatMap((team) => team.solvedChallenges.filter((s) => s.id === cid).map((s) => ({ team, s })))
      .sort((a, b) => a.s.time - b.s.time)
      .slice(0, 3)
      .map(({ team, s }) => ({ id: team.id, name: team.name, avatar: null, submitTimeUtc: s.time }))
  const challenges = {}
  const attachments = new Map()
  for (const c of source.challenges) {
    if (c.attachment) attachments.set(c.id, readFileSync(join(dataDir, c.attachment)))
    ;(challenges[c.category] ??= []).push({
      id: c.id,
      title: c.title,
      category: c.category,
      score: c.score,
      solved: source.rankings.filter((t) => t.solvedChallenges.some((s) => s.id === c.id)).length,
      totalFlags: 1,
      deadline: null,
      bloods: bloods(c.id),
      disableBloodBonus: false,
    })
  }
  const items = source.rankings
    .map((team) => {
      const solved = team.solvedChallenges.map((s) => ({ ...s, flagId: s.id, userName: null }))
      return {
        id: team.id,
        name: team.name,
        bio: null,
        divisionId: null,
        avatar: null,
        ctfScore: team.score,
        awdScore: 0,
        pentestScore: 0,
        score: team.score,
        rank: team.rank,
        divisionRank: null,
        lastSubmissionTime: Math.max(0, ...solved.map((s) => s.time)),
        solvedChallenges: solved,
        solvedCount: team.solvedCount,
      }
    })
    .sort((a, b) => a.rank - b.rank)
  const timelines = [
    {
      divisionId: 0,
      teams: items.map((team) => {
        let score = 0
        return {
          id: team.id,
          name: team.name,
          items: [...team.solvedChallenges]
            .sort((a, b) => a.time - b.time)
            .map((s) => ({ time: s.time, score: (score += s.score) })),
        }
      }),
    },
  ]
  const info = {
    id,
    title: source.title,
    summary: source.summary,
    content: '## 赛事说明\n\n' + source.summary,
    hidden: false,
    divisions: [],
    inviteCodeRequired: false,
    writeupRequired: false,
    poster: null,
    limit: 4,
    teamCount: items.length,
    practiceMode: false,
    start: source.start,
    end: source.end,
    gameType: source.gameType,
  }
  const scoreboard = {
    updateTimeUtc: Math.max(source.start, ...items.map((t) => t.lastSubmissionTime)),
    bloodBonus: 0,
    timelines,
    items,
    divisions: [],
    challenges,
    challengeCount: source.challenges.length,
  }
  // 演示账户归属排名表中的「墨线工作台」（编号 1）。
  const ownTeam = items.find((team) => team.id === 1) ?? null
  return { info, scoreboard, ownTeam, source, attachments }
}

function courseFixtures(rows, exercises) {
  return rows.map((course, index) => {
    const id = course.id
    const createdAt = Date.now() - (60 + index * 14) * day
    const resources = course.resources.map((r, i) => {
      const bytes = readFileSync(join(dataDir, r.file))
      return {
        id: i + 1,
        courseId: id,
        title: r.title,
        description: r.description,
        type: r.type,
        fileName: r.file,
        fileSize: bytes.length,
        downloadUrl: '/api/training/courses/' + id + '/resources/' + (i + 1) + '/download',
        isVisible: true,
        order: i + 1,
        createdAt,
        bytes,
      }
    })
    // 在「用校验位复核抄录」中复用题库的两项选做实验，供本地切换实验单。
    const extra = course.id === 1
      ? exercises.filter((e) => [6, 8].includes(e.id)).map((e, i) => ({
          exerciseChallengeId: e.id,
          title: e.title,
          category: e.category,
          order: course.challenges.length + i + 1,
          isRequired: false,
        }))
      : []
    const labs = [...course.challenges, ...extra].map((lab) => {
      const exercise =
        exercises.find((e) => e.id === lab.exerciseChallengeId) ?? exercises.find((e) => e.title === lab.title)
      return { ...lab, exercise, chapterId: course.chapters.at(-1).id }
    })
    return { ...course, createdAt, resources, labs }
  })
}

// 题面长度、资源组合和本地只读观测页均只用于 dev:demo。
const clockId = 14
const extraPractice = [
  {
    id: clockId,
    title: '时钟校对',
    category: 'Misc',
    difficulty: 'Normal',
    tags: ['时间序列', '时钟偏差'],
    type: 'DynamicContainer',
    attachment: 'clock.csv',
    attachmentBytes: Buffer.from('pulse,a_ms,b_ms\n01,1000,1012\n02,2000,2012\n03,3000,3019\n04,4000,4012\n05,5000,5012\n'),
    content: `两座观测站同时记录了五次闪光。下载原始读数，再开启练习靶机查看值班记录。请找出 B 站时钟相对 A 站的固定偏差。

## 两本观测手记

山顶的 A 站每天用标准时钟校时。山脚的 B 站昨天更换了电池，重启后直接沿用了旧的时间设置。两站的时钟走得一样快，起点却可能不同。

当晚，工作人员从山腰发出五次闪光。每次闪光都会让两台记录仪各记下一行。值班员按闪光编号把两份记录合并，保留了未经修正的原始读数。

## 读懂附件

文件第一行给出字段名，每一行对应同一次闪光。编号有前导零，时间单位均为毫秒。

| 字段 | 含义 |
| --- | --- |
| pulse | 闪光编号 |
| a_ms | A 站记录时刻 |
| b_ms | B 站记录时刻 |

可以先在纸上作一列差值。用每行的 B 站读数减去 A 站读数，保留正负号。若结果为正，表示在同一时刻 B 站显示的数值更大。

## 一次延迟

B 站在观测期间遇到过一次写入延迟。设备把写入完成的时刻记成了闪光到达的时刻。值班员单独记下了对应的编号和延迟量。

开启上方靶机后，打开实例入口核对这条记录。本地演示提供只读观测页，无需安装工具。只修正受影响的那次读数，其他四次保持原样。

## 复核结果

逐行比较修正后的差值。若五行仍有不同，检查是否把写入延迟加到了时钟读数上，或者将闪光编号当成了时间。

最后用求得的偏差把 B 站的五次记录换算回 A 站的时间。首尾两次闪光的间隔应与原表中的 A 站记录一致。

## 提交格式

将偏差写成十进制整数，正号省略，不带单位。若 B 站慢了 5 毫秒，应填写 \`yinyu{-5}\`。`,
  },
  {
    id: 15,
    title: '展册的页内书签',
    category: 'Web',
    difficulty: 'Baby',
    tags: ['网址解析', '片段标识'],
    content: '一张书签指向 `https://example.invalid/album?year=2026#plate-07`。取出定位页内位置的片段，去掉开头的井号，按 `yinyu{片段}` 提交。',
  },
  {
    id: 16,
    title: '暗房里的第六张底片',
    category: 'Forensics',
    difficulty: 'Easy',
    tags: ['文件元数据', '时间排序'],
    attachment: 'film.csv',
    attachmentBytes: Buffer.from('id,exposed_at,scanned_at\nF,18:22,19:22\nB,18:35,19:15\nA,18:10,19:10\nD,18:27,19:18\nC,18:31,19:25\nE,18:38,19:12\n'),
    content: `六张底片冲洗完毕后，扫描员按晾干顺序给它们编了号。请把它们还原为拍摄顺序。

## 工作台上的两只钟

相机记录每张底片的曝光时刻，扫描仪则在生成电子副本时写入另一个时刻。两只钟已经校准，记录都来自同一天。

附件中的每一行对应一张底片。第一列是底片代号，第二列 \`exposed_at\` 是曝光时刻，最后一列 \`scanned_at\` 是扫描时刻。

## 复原展览顺序

按拍摄时刻从早到晚拼接六个大写字母。保留每张底片原有的代号，不要添加空格或逗号。

例如，若只有三张底片，拍摄顺序依次是 B、A、C，则提交 \`yinyu{BAC}\`。`,
  },
  {
    id: 17,
    title: '最后一班摆渡船',
    category: 'PPC',
    difficulty: 'Medium',
    tags: ['路径规划', '时间约束'],
    content: `你在 16:00 抵达北岸码头，要把一箱印样送到南岸。途中可以换船，求最早到达的时间。

## 今日船期

| 出发地 | 目的地 | 开船 | 靠岸 |
| --- | --- | --- | --- |
| 北岸 | 南岸 | 16:05 | 16:52 |
| 北岸 | 灯塔 | 16:08 | 16:21 |
| 灯塔 | 南岸 | 16:22 | 16:35 |
| 灯塔 | 南岸 | 16:27 | 16:48 |
| 北岸 | 书岛 | 16:12 | 16:24 |
| 书岛 | 南岸 | 16:27 | 16:44 |

## 换船规则

搬运印样需要整整三分钟。若在 16:20 靠岸，最早能搭乘 16:23 开出的船。首程不需要预留搬运时间。所有船均按表运行，每条航线只发一班。

## 提交格式

按 24 小时制拼接小时和分钟，省略冒号。例如 17:03 写作 \`yinyu{1703}\`。`,
  },
].map((row) => ({ type: 'StaticAttachment', credit: false, acceptedCount: 0, submissionCount: 0, ...row }))

// 每次登录独立持有一份限时观测记录。按读取时刻计算阶段，不启动容器或后台定时器。
function clockPreview(session, method, action, host, now) {
  if (session.clock?.closeTime <= now) delete session.clock
  if (action === 'container' && method === 'POST') {
    session.clock ??= { readyAt: now + 5000, closeTime: now + 30 * 60000 }
    return new Response(null, { status: 202 })
  }
  if (action === 'container' && method === 'DELETE') {
    delete session.clock
    return new Response(null, { status: 204 })
  }
  const clock = session.clock
  if (!clock) return action ? fail(404, '请先开启观测页。') : {}
  const wait = clock.readyAt - now
  if (action && wait > 0) return fail(409, '观测记录准备中。')
  if (action === 'container/extend' && method === 'POST') {
    clock.closeTime += 15 * 60000
    return new Response(null, { status: 204 })
  }
  if (action === 'journal' && method === 'GET')
    return new Response('时钟校对 · B 站值班记录（本地演示）\n\n闪光编号 03\n写入延迟 7 毫秒\n其余四次记录正常。', {
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'private, no-store' },
    })
  if (action) return fail(405, '观测页不提供此操作。')
  if (wait > 2500)
    return { queue: { operation: 'Create', status: 'Pending', queuePosition: 2, peopleAhead: 1, stageMessage: '演示环境排队中' } }
  if (wait > 0) return { context: { instanceEntryStatus: 'Pending' } }
  if (!/^(?:127\.0\.0\.1|localhost):\d+$/.test(host)) return fail(400, '请使用本地预览地址。')
  return { context: { closeTime: clock.closeTime, instanceEntryStatus: 'Ready', instanceEntry: 'http://' + host + '/api/exercise/' + clockId + '/journal' } }
}

// 额外四场仅用于管理预览，不加入前台赛事目录。相对开赛时间在启动时固定。
function adminChallengeDetail(game, challenge, ctf) {
  const { id, attachment, ...fields } = challenge
  const bytes = game.attachments.get(id)
  const acceptedCount = ctf
    ? game.scoreboard.items.filter((team) => team.solvedChallenges.some((s) => s.id === id)).length
    : 0
  return {
    ...fields, id, acceptedCount, containerImage: '', environment: 'None',
    submissionLimit: 0, minScoreRate: 0.25, difficulty: 5,
    attachment: bytes ? {
      id, type: 'Local', fileSize: bytes.length,
      url: `/api/game/${game.info.id}/challenges/${id}/attachments/${encodeURIComponent(attachment)}`,
    } : null,
    // 与选手端的单条规则对应。演示站没有判题答案。
    flags: [{ id, orderIndex: 1, answerType: 'Flag', scoreMode: 'InheritDecay' }],
  }
}

const adminBank = [
  ...questions.map((q, i) => ({
    ...q, bankName: i < 2 ? '浏览器基础' : '身份与会话', tags: i < 2 ? ['Cookie', '浏览器'] : ['HTTP'],
  })),
  ...[
    ['浏览器基础', '地址组成', '网址中的查询部分通常从哪个字符开始？', ['?', '#', '/'], [0], '网址解析'],
    ['浏览器基础', '浏览器记录', '书签和浏览历史是同一份记录。', ['正确', '错误'], [1], '浏览器'],
    ['数据表示', '时间单位', '哪些表示一秒？', ['1000 毫秒', '100 毫秒', '1000000 微秒'], [0, 2], '单位换算'],
    ['数据表示', '采样间隔', '每隔 200 毫秒记录一次，每秒记录几次？', ['2', '5', '10'], [1], '采样间隔'],
    ['数据表示', '记录顺序', '同一时区的一组时间戳可以按时间先后排序。', ['正确', '错误'], [0], '时间序列'],
    ['身份与会话', '响应状态', 'HTTP 404 通常表示什么？', ['未找到资源', '请求成功', '永久重定向'], [0], 'HTTP'],
  ].map(([bankName, title, content, options, answerIndexes, tag], i) => ({
    id: questions.length + i + 1, bankName, title, content, options, answerIndexes, tags: [tag],
    type: options.length === 2 ? 'TrueFalse' : answerIndexes.length > 1 ? 'MultipleChoice' : 'SingleChoice',
  })),
]

function awdpFixtures(resources, game, teams, now) {
  const base = '/api/admin/awdp/games/' + game.id + '/'
  const live = game.gameType === 'Mixed'
  const time = live ? now : game.end
  const currentRound = live ? 3 : 6
  const minutes = 60_000
  const services = ['校时台', '纸带档案室'].map((name, index) => ({
    id: game.id * 10 + index, name, imageName: index ? 'registry.invalid/tape:demo' : 'registry.invalid/clock:demo',
    exposePort: 8080 + index, originalScore: 1000, attackPoints: 50, slaPoints: 20, patchPoints: 100,
    serviceAbnormalPenalty: 200, maxAttackPerRound: 3, totalRounds: 6, attackPhaseMinutes: 20,
    patchPhaseMinutes: 10, maxResetCount: 3, maxRecoveryCount: 2,
    checkerScript: '# 演示占位', expScript: '# 演示占位', checkerEntrypoint: 'demo-check', expEntrypoint: 'demo-verify',
  }))
  resources.set(base + 'status', {
    gameId: game.id, status: live ? 'PatchPhase' : 'Finished', currentRound,
    roundStartTime: time - (live ? 24 : 30) * minutes, attackPhaseMinutes: 20, patchPhaseMinutes: 10,
  })
  resources.set(base + 'services', services)
  resources.set(base + 'instances', live ? services.map(({ id, name }, i) => ({
    serviceId: id, serviceName: name, teamStatuses: teams.map((team, j) => ({
      instanceId: id * 100 + j, teamId: team.id, teamName: team.name, serviceId: id, serviceName: name,
      isRunning: true, lastCheckerStatus: !i && !j ? 'Mumble' : 'OK', remainingResetCount: 3, remainingRecoveryCount: 2,
    })),
  })) : [])
  const patches = teams.map((team, i) => ({
    id: i + 1, roundNumber: currentRound, teamId: team.id, teamName: team.name, serviceId: services[i % 2].id,
    serviceName: services[i % 2].name, submittedAt: time - (2 + i) * minutes,
    checkerResult: 'OK', expResult: 'ExpFailed', finalStatus: 'ExpFailed', message: '复核完成',
  }))
  const logs = teams.slice(1).map((team, i) => ({
    time: time - (14 + i) * minutes, attackerTeam: teams[0].name, victimTeam: team.name,
    serviceName: services[i % 2].name, points: 50,
  }))
  resources.set(base + 'patches', { data: patches, total: patches.length, length: patches.length })
  resources.set(base + 'attacklogs', { data: logs, total: logs.length, length: logs.length })
  resources.set(base + 'scoreboard', teams.map((team, i) => {
    const attackScore = i ? 0 : logs.length * 50
    const slaScore = (currentRound * 2 - i) * 20
    const awdpScore = attackScore + slaScore + 100
    return { teamId: team.id, teamName: team.name, rank: i + 1, attackScore, slaScore,
      patchScore: 100, penaltyScore: 0, awdpScore, totalScore: awdpScore }
  }))
}

function labFixtures(resources, game, teams, now) {
  const base = '/api/admin/pentest/games/' + game.id + '/teamlab'
  const topologyId = 'campus'
  const live = game.gameType === 'Mixed'
  const assets = [
    { id: 'clock', name: '校时台', kind: 'container' },
    { id: 'archive', name: '档案室', kind: 'vm' },
    { id: 'gateway', name: '园区网关', kind: 'router' },
  ]
  const objectives = ['核对时间', '核验记录'].map((title, i) => ({
    id: i + 1, key: assets[i].id, assetKey: assets[i].id, title, description: null, category: '综合',
    score: i ? 60 : 40, dynamic: true, maxAttempts: 0, visible: true, checkpoint: !!i,
    prerequisiteKeys: i ? ['clock'] : [], orderIndex: i,
  }))
  resources.set(base + '/releases', [3, 2].map(version => ({
    topologyId, topologyName: '园区网络', releaseId: 'campus-' + version, version, networkCount: 2,
    assetCount: assets.length, publishedAt: now - (5 - version) * day,
  })))
  resources.set(base + '/assets', assets)
  resources.set(base, {
    binding: { gameId: game.id, topologyId, activeReleaseId: 'campus-3', maxResetCount: 2, objectiveRevision: 1, objectives },
    rollout: live ? {
      id: 'campus-live', status: 'ready', preparationRequested: true, desiredAccessOpen: false,
      counts: { total: teams.length, pending: 0, provisioning: 0, ready: teams.length, accessOpen: 0, failed: 0, draining: 0, destroyed: 0, paused: 0 },
    } : null,
  })
  resources.set(base + '/targets', { items: teams.map(team => ({
    id: 'campus-' + team.id, externalSubject: 'team:' + team.id, displayName: team.name,
    status: 'running', runtimeId: null, updatedAt: now - 60000, error: null,
  })), nextCursor: null })
}

function adminGameFixtures(game, teams, now) {
  const hour = day / 24
  const competitions = [
    { ...game.info, teamMemberCountLimit: game.info.limit, containerCountLimit: 2 },
    {
      id: 2, gameType: 'Theory', title: '会话与身份 · 期末测验', summary: '复习浏览器会话与身份验证。',
      hidden: true, start: now + day, end: now + day + hour, teamMemberCountLimit: 1,
    },
    {
      id: 3, gameType: 'AWDP', title: '钟楼杯 · 服务维护赛', summary: '分六轮考查服务维护与修复。',
      hidden: false, start: now - 7 * day, end: now - 7 * day + 3 * hour, teamMemberCountLimit: 4,
    },
    {
      id: 4, gameType: 'Mixed', title: '冬季联赛 · 综合能力赛', summary: '先完成理论测验，再分组解题。',
      hidden: false, start: now - 2 * hour, end: now + 4 * hour, teamMemberCountLimit: 4, containerCountLimit: 2,
    },
    {
      id: 5, gameType: 'Penetration', title: '园区网络 · 分组演练', summary: '各队使用独立的实验环境。',
      hidden: true, start: now + 7 * day, end: now + 8 * day, teamMemberCountLimit: 6,
    },
  ]
  const gameResources = new Map()
  const challenges = game.source.challenges.map((c) => ({ ...c, isEnabled: true, originalScore: c.score }))
  const rankedTeams = game.scoreboard.items.map(({ id, name }) => ({
    id, name, members: id === game.ownTeam?.id ? teams[0].members : [
      { id: 'd3a0f1e2-0000-4000-8000-00000000d0b' + id, userName: name + '队长' },
    ],
  }))
  for (const competition of competitions) {
    const { id, title, gameType, start, end } = competition
    const mixed = gameType === 'Mixed'
    const ctf = gameType === 'Jeopardy'
    const root = '/api/edit/games/' + id
    gameResources.set(root, competition)
    const divisions = mixed ? [{ id: 41, name: '校内组' }, { id: 42, name: '公开组' }] : []
    const entrants = ctf ? rankedTeams : gameType === 'Penetration' ? [] :
      mixed ? [...teams, ...rankedTeams.filter(t => !teams.some(team => t.id === team.id || t.name === team.name)).slice(0, 2)] : teams
    const registrations = entrants.map(({ id: teamId, name, members }, i) => {
      const roster = members.map(({ id: userId, userName }) => ({ userId, userName }))
      const solo = gameType === 'Theory' || teamId === teams[1].id
      return {
        id: id * 100 + i, divisionId: divisions[i % 2]?.id ?? null,
        team: { id: teamId, name, captainId: roster[0].userId, members: roster },
        registeredMembers: (solo ? roster.slice(0, 1) : roster).map((m) => m.userId),
        status: (mixed && i === 1) || gameType === 'Theory' ? 'Pending' : 'Accepted',
      }
    })
    gameResources.set('/api/game/' + id + '/participations', registrations)
    gameResources.set(root + '/divisions', divisions)
    const contestChallenges = ctf ? challenges : mixed ? challenges.slice(0, 2) : []
    gameResources.set(root + '/challenges', contestChallenges)
    for (const challenge of contestChallenges) {
      gameResources.set(root + '/challenges/' + challenge.id, adminChallengeDetail(game, challenge, ctf))
    }
    gameResources.set(root + '/notices', mixed ? [
      { id: 1, time: start + hour, type: 'Normal', values: ['理论测验已结束，请进入分组解题阶段。'] },
    ] : [])
    gameResources.set('/api/v1/phases/' + id, mixed ? [
      { id: 41, gameId: id, name: '理论测验', startTime: start, endTime: start + hour, ctfEnabled: false },
      { id: 42, gameId: id, name: '分组解题', startTime: start + hour, endTime: end, ctfEnabled: true },
    ] : gameType === 'Penetration' ? [] : [
      { id: id * 10, gameId: id, name: '正式比赛', startTime: start, endTime: end, ctfEnabled: ctf },
    ])
    const accepted = registrations.filter(row => row.status === 'Accepted')
    const participants = accepted.map(row => row.team)
    if (mixed || gameType === 'Theory') {
      const root = '/api/admin/theory/games/' + id
      const paper = adminBank.slice(0, 3).map((q, i) => ({ ...q, order: i + 1, sourceQuestionId: q.id, score: 10 }))
      gameResources.set(root + '/paper', {
        id, gameId: id, title: mixed ? '冬季联赛 · 理论测验' : title, description: '独立作答，提交前请检查所有选项。',
        isPublished: mixed, publishedAt: mixed ? start : null, questions: paper,
        totalScore: paper.length * 10, updatedAt: mixed ? start : now - day,
      })
      const submissions = accepted.map(({ id: participationId, team, divisionId }, i) => ({
        id: i + 1, participationId, teamId: team.id, teamName: team.name, divisionId,
        ...team.members[0], status: 'Submitted', score: 30 - i * 10, maxScore: 30,
        updatedAt: start + hour / 2, submittedAt: start + hour / 2,
      }))
      gameResources.set(root + '/results', { submissions, scoreboard: submissions.map((item, i) => ({ ...item, rank: i + 1 })) })
    }
    if (mixed || gameType === 'AWDP') awdpFixtures(gameResources, competition, participants, now)
    if (mixed || gameType === 'Penetration') labFixtures(gameResources, competition, participants, now)
  }
  return { competitions, gameResources }
}

// 只在内置演示站提供管理快照。节点用文档示例地址，实例不提供可访问的入口。
function organizationFixtures(profile, now) {
  const admin = { id: profile.userId, userName: profile.userName, bio: profile.bio, realName: profile.realName }
  const students = [...dossierMembers, clockworkCaptain].map((student, i) => ({
    ...student, role: 'Student', realName: ['林砚青', '江南星', '苏木棉', '陆游标'][i], stdNumber: '2026000' + (i + 1),
  }))
  const teachers = ['苏砚', '林知远', '沈秋'].map((userName, i) => ({
    id: 'f2aa10fd-790c-4021-8a37-1a6f4f38001' + i, userName, realName: userName, role: 'Teacher',
  }))
  function group(id, name, description, members, managers, isArchived = false) {
    return {
      id, name, description, isArchived, memberCount: members.length, managerCount: managers.length,
      updatedAt: now - id * day,
      members: members.map(({id: studentId, userName, realName, stdNumber}) => ({
        studentId, userName, realName, stdNumber, joinedAt: now - 45 * day,
      })),
      managers: managers.map(({id: teacherId, userName, realName}, index) => ({
        teacherId, userName, realName, roleInGroup: index ? 'Assistant' : 'Owner',
      })),
    }
  }
  const details = [
    group(1, '观测实验班', '数据采样与读图练习', students.slice(0, 3), teachers.slice(0, 2)),
    group(2, '信号与编码', '编码基础与校验实验', students.slice(2), [teachers[1]]),
    group(3, '冬季研习组', '冬季联赛预备班', [], [teachers[2]]),
    group(4, '秋季研习组', '秋季课程结业', students, [teachers[0]], true),
  ]
  const groups = details.map(({members, managers, ...brief}) => brief)
  const users = [{ ...admin, role: profile.role }, ...students, ...teachers].map((user, i) => ({
    ...user, email: 'member' + i + '@example.invalid', emailConfirmed: true, registerTimeUtc: now - 395 * day,
    lastVisitedUtc: now - i * i * 30 * 60000,
    studentGroups: groups.filter((g, index) => !g.isArchived && details[index].members.some(m => m.studentId === user.id)),
  }))
  const teams = [
    { id: 875010, name: '墨线工作台', bio: '把每个人的发现接成同一条线。', members: [{ ...admin, captain: true }, ...dossierMembers], locked: false },
    { id: 875011, name: '钟摆实验室', bio: '整理测量笔记，复核每一次记录。', members: [clockworkCaptain, admin], locked: true },
  ]
  return {users, groups, details, teams}
}

function createAdminPreview(profile, game, now) {
  const minute = 60_000
  const images = [
    ['时钟校对', 0, 160, 0],
    ['读图实验室', 1, 2048, 0],
    ['纸带采样', 0, 220, 0],
    ['档案复核', 1, 3072, 2],
  ].map(([name, imageType, size, status], i) => ({
    id: i + 1, name, imageType, osType: 0, fileSize: size * 1024 ** 2, status,
    description: '本地演示模板', errorMessage: status === 2 ? '镜像校验失败' : null,
    imageHash: null, uploadedAt: now - (i + 1) * day, canManage: false,
    registryUrl: imageType ? null : i ? 'registry.invalid/tape:demo' : 'registry.invalid/clock:demo',
  }))

  function node(id, name, cpuLoad, memoryLoad, containers, vms) {
    const usedCpuUnits = Math.ceil(cpuLoad * 80)
    const usedMemoryMiB = Math.ceil(memoryLoad * 16384)
    return {
      id, name, hostAddress: '192.0.2.' + id, isLocal: id === '1', status: 1, capabilities: 3,
      cpuLoad, memoryLoad, isSchedulable: true, automaticCapacity: false, agentPort: 8080,
      currentContainers: containers, allocatedContainers: containers, maxContainers: 12, reservedContainers: 0,
      currentVms: vms, allocatedVms: vms + (id === '2' ? 1 : 0), maxVms: 4, reservedVms: id === '2' ? 1 : 0,
      totalCpuUnits: 80, usedCpuUnits, availableCpuUnits: 80 - usedCpuUnits,
      totalMemoryMiB: 16384, usedMemoryMiB, availableMemoryMiB: 16384 - usedMemoryMiB,
      usedPorts: containers + vms, totalPorts: 100, portPoolStart: 21000, portPoolEnd: 21099, portPoolMode: 'Static',
      agentVersion: null, agentBinarySha256: null, agentFeatures: [], agentExecutionLimits: null,
      capabilityManifestSchemaVersion: 1, capabilityHash: null, capabilityObservedAt: now,
      teamLabNetworkEnabled: false, teamLabTunnelStatus: 1, teamLabTunnelIp: null, teamLabTunnelLastHandshake: null,
      teamLabTunnelLastError: null, teamLabTunnelConfigVersion: 0, teamLabFabricIp: null, teamLabFabricStatus: 1,
      canHostTeamLab: false, canHostTeamLabFabric: false, canHostTeamLabDocker: false, canHostTeamLabVm: false,
      unschedulableReasons: [], schedulableCapabilities: ['Docker', 'Kvm'],
      unschedulableByCapability: { docker: null, kvm: null, teamLabNetwork: null, teamLabDocker: null, teamLabVm: null },
    }
  }
  const nodes = [
    node('1', '演示主控', 0.16, 0.31, 1, 0),
    node('2', '实验节点 01', 0.62, 0.74, 3, 2),
    node('3', '实验节点 02', 0.34, 0.49, 2, 1),
  ]
  // 演示中的活动实例与任务每五分钟重播，避免服务运行一段时间后整批过期。
  const replayOffset = () => Math.floor((Date.now() - now) / (5 * minute)) * 5 * minute
  function resources(node) {
    const reference = now + replayOffset()
    return Array.from({ length: node.currentContainers + node.currentVms + 1 }, (_, i) => {
      const kind = i < node.currentContainers ? 'container' : 'vm'
      const isActive = i < node.currentContainers + node.currentVms
      const image = images[kind === 'vm' ? 1 : i % 2 === 0 ? 0 : 2].name
      const owner = dossierMembers[(Number(node.id) + i - 1) % dossierMembers.length]
      const remaining = Number(node.id) * 7 + i * 18
      return {
        id: node.id + '-' + i, name: image + ' · ' + owner.userName, kind, isActive,
        status: isActive ? 'Running' : 'Stopped', startedAt: reference - (isActive ? 120 - remaining : 130) * minute,
        expectedStopAt: isActive ? reference + remaining * minute : null, stoppedAt: isActive ? null : reference - 10 * minute,
        duration: '', image, runtimeId: null, entry: null, ip: null, port: null, gameId: null, gameTitle: null,
        challengeId: null, challengeTitle: image, challengeCategory: null, teamId: null, teamName: null,
        userId: owner.id, userName: owner.userName, providerName: null, osType: 'Linux',
      }
    })
  }
  const tasks = [
    ['pending', '等待中', 0, 0, images[0], null],
    ['running', '执行中', 3, 8, images[1], nodes[1]],
    ['failed', '失败', 5, 18, images[3], nodes[2]],
    ['completed', '已完成', 4, 17, images[2], nodes[1]],
  ].map(([statusKey, statusLabel, status, stage, image, target], i) => ({
    id: 'demo-' + i, statusKey, statusLabel, status, stage, actionLabel: '创建',
    typeLabel: image.imageType ? '虚拟机' : '容器', requestLabel: '创建环境 · ' + image.name,
    ownerLabel: dossierMembers[i % dossierMembers.length].userName, gameLabel: null, challengeLabel: image.name,
    image: image.name, targetNodeId: target?.id ?? null, targetNodeName: target?.name ?? null,
    targetNodeHost: target?.hostAddress ?? null, targetNodeLabel: target?.name ?? '等待分配',
    dockerSlots: image.imageType ? 0 : 1, vmSlots: image.imageType ? 1 : 0,
    queuePosition: target ? 0 : 1, peopleAhead: 0, errorMessage: image.errorMessage,
    createdAt: now - (i * i + 1) * minute, startedAt: target ? now - i * i * minute : null,
    completedAt: status >= 4 ? now - (i * i - 1) * minute : null,
  }))
  function replayTask(task) {
    const offset = replayOffset()
    return {
      ...task, createdAt: task.createdAt + offset,
      startedAt: task.startedAt && task.startedAt + offset, completedAt: task.completedAt && task.completedAt + offset,
    }
  }
  const logs = [
    ['Information', '读图实验室正在创建虚拟机', 1, 'Started', nodes[1], tasks[1]],
    ['Error', '档案复核镜像校验失败', 3, 'Failed', nodes[2], tasks[2]],
    ['Warning', '实验节点 01 内存占用较高', 12, 'Degraded', nodes[1]],
    ['Error', '纸带采样环境启动超时', 18, 'Failed', nodes[0]],
  ].map(([level, msg, ago, status, worker, task], i) => ({
    workerNodeId: worker.id, workerNodeName: worker.name, correlationId: task?.id, deploymentTicketId: task?.id,
    id: i + 1, time: now - ago * minute, name: 'System', actorKind: 'System', level, msg, status, ip: null,
  }))
  const { users, groups, details, teams } = organizationFixtures(profile, now)
  const { competitions, gameResources } = adminGameFixtures(game, teams, now)

  return (path, query) => {
    const json = (value) => Response.json(value)
    const skip = Math.max(0, Number(query.get('skip') ?? 0))
    const count = Math.max(0, Number(query.get('count') ?? 100))
    const page = Math.max(1, Number(query.get('page') ?? 1))
    const pageSize = Math.max(1, Number(query.get('pageSize') ?? 20))
    const keyword = (query.get('keyword') ?? query.get('hint') ?? '').trim().toLowerCase()
    const matches = (text) => text.toLowerCase().includes(keyword)
    const list = (rows) => {
      const data = rows.slice(skip, skip + count)
      return json({ data, length: data.length, total: rows.length })
    }
    const paged = (rows) => ({
      page, pageSize, total: rows.length, items: rows.slice((page - 1) * pageSize, page * pageSize),
    })
    const cursorPage = (rows, size) => {
      const offset = Math.max(0, Number(query.get('cursor') ?? skip))
      const next = offset + size
      return json({ items: rows.slice(offset, next), nextCursor: next < rows.length ? String(next) : null })
    }

    if (path === '/api/edit/games') return list(competitions)
    if (gameResources.has(path)) return json(gameResources.get(path))
    if (/^\/api\/edit\/games\/\d+\/challenges\/\d+$/.test(path)) return fail(404, '这场比赛中没有该题目。')
    if (path === '/api/admin/users')
      return list(users.filter((user) =>
        (!query.has('role') || query.get('role') === user.role) &&
        (!query.has('groupId') || user.studentGroups.some((g) => g.id === Number(query.get('groupId')))) &&
        matches([user.userName, user.realName, user.id, user.email, user.stdNumber].join(' '))
      ))
    if (path === '/api/admin/teams' || path === '/api/admin/teams/search')
      return list(teams.filter((team) => matches(team.name)))
    if (path === '/api/admin/student-groups')
      return json(groups.filter(g => (!g.isArchived || query.get('includeArchived') === 'true') && matches(g.name + ' ' + g.description)))
    const group = details.find(g => path === '/api/admin/student-groups/' + g.id)
    if (group) return json(group)
    if (path === '/api/admin/theory/questions')
      return json(adminBank.map((q, i) => ({ ...q, updatedAt: now - (i + 1) * day }))
        .filter((q) => matches(q.title + q.content)).slice(skip, skip + count))
    if (path === '/api/admin/config')
      return json({
        globalConfig: { title: 'YINYU 本地演示', slogan: '本地演示数据' },
        accountPolicy: { allowRegister: false, emailConfirmationRequired: false },
        containerPolicy: { defaultLifetime: 120, extensionDuration: 120, renewalWindow: 10, maxExerciseContainerCountPerUser: 1 },
        trainingContainerPolicy: { maxContainerCountPerUser: 1 },
      })

    const heartbeat = (item) => ({ ...item, lastHeartbeat: Date.now() - Number(item.id) * 2000 })
    if (path === '/api/v1/nodes') return json(nodes.map(heartbeat))
    if (path === '/api/v1/nodes/metrics/history') {
      const range = query.get('range')
      const [intervalSeconds, length] = range === '7d' ? [1800, 336] : range === '24h' ? [300, 288] : [60, 60]
      const selected = nodes.filter((n) => !query.has('nodeId') || n.id === query.get('nodeId'))
      if (!selected.length) return fail(404, '节点不存在。')
      const step = intervalSeconds * 1000
      const timestamp = Date.now()
      const toUtc = (Math.floor(timestamp / step) + 1) * step
      const fromUtc = toUtc - length * step
      // 同一条分钟序列按所选窗口聚合。短作业影响 CPU，内存随并发规模缓慢变化。
      const noise = (index) => {
        const n = Math.sin(index * 13.127) * 43758.5453
        return n - Math.floor(n)
      }
      function variation(t, period, seed) {
        const index = Math.floor(t / period)
        const phase = (t % period) / period
        return noise(index + seed) * (1 - phase) + noise(index + seed + 1) * phase - 0.5
      }
      const points = Array.from({ length }, (_, i) => {
        const start = fromUtc + i * step
        let cpu = 0, memory = 0, samples = 0
        for (let at = start; at < start + step && at <= timestamp; at += minute) {
          const t = at / minute
          const weight = Math.min(1, (timestamp - at) / (minute * 15))
          const load = variation(t, 140, 17) + 0.45 * variation(t, 42, 35)
          for (const n of selected) {
            const burst = variation(t, 12, 19 * Number(n.id))
            cpu += Math.min(1, Math.max(0.03, n.cpuLoad + weight * (0.46 * load + 0.24 * burst)))
            memory += Math.min(1, Math.max(0.08, n.memoryLoad + weight * (0.18 * load + 0.13 * variation(t, 60, 7))))
            samples++
          }
        }
        return { timestamp: start, nodeCount: selected.length, sampleCount: samples * 6, cpuLoad: cpu / samples, memoryLoad: memory / samples }
      })
      return json({ fromUtc, toUtc, intervalSeconds, points })
    }
    const nodePath = /^\/api\/v1\/nodes\/(\d+)(\/resources)?$/.exec(path)
    if (nodePath) {
      const item = nodes.find((n) => n.id === nodePath[1])
      if (!item) return fail(404, '节点不存在。')
      if (!nodePath[2]) return json(heartbeat(item))
      const status = query.get('status') ?? 'all'
      const type = query.get('type') ?? 'all'
      const rows = resources(item).filter((r) =>
        (status === 'all' || status === (r.isActive ? 'active' : 'history')) && (type === 'all' || r.kind === type)
      )
      return json({
        ...paged(rows), nodeId: item.id, nodeName: item.name, runningCount: item.currentContainers + item.currentVms,
        containerCount: item.currentContainers, vmCount: item.currentVms, pentestCount: 0, teamLabCount: 0,
      })
    }
    if (path === '/api/v1/image-templates')
      return json(paged(images.filter((image) =>
        (!query.has('imageType') || image.imageType === Number(query.get('imageType'))) &&
        (!query.has('osType') || image.osType === Number(query.get('osType'))) &&
        image.name.includes(query.get('search') ?? '')
      )))
    if (path === '/api/v1/image-templates/docker-registry')
      return json({ enabled: false, address: '', namespace: '', maxUploadSizeGb: 0 })
    const template = images.find((image) => path === '/api/v1/image-templates/' + image.id)
    if (template) return json(template)
    if (path === '/api/v1/deployment-queue' || path === '/api/v1/deployment-targets') {
      const rows = tasks.filter((task) => !query.has('status') || query.get('status') === task.statusKey).map(replayTask)
      return path.endsWith('queue') ? cursorPage(rows, pageSize) : json(paged(rows))
    }
    const task = tasks.find((t) => path === '/api/v1/deployment-queue/' + t.id || path === '/api/v1/deployment-targets/' + t.id)
    if (task) return json(replayTask(task))
    if (path === '/api/admin/logs') {
      const fields = ['level', 'correlationId', 'workerNodeId', 'deploymentTicketId', 'eventCode', 'resourceType', 'resourceId']
      return cursorPage(logs.filter((log) =>
        fields.every((key) => !query.get(key) || query.get(key) === 'All' || query.get(key) === log[key])
      ).map((log) => ({ ...log, time: log.time + replayOffset() })), count)
    }
    return null
  }
}

export function createDemoApi() {
  const practice = load('practice.json').map((row) => ({
    ...row,
    attachmentBytes: row.attachment ? readFileSync(join(dataDir, row.attachment)) : null,
  }))
  practice.push(...extraPractice)
  const game = gameFixture(load('solve-journal-game.json'))
  const courses = courseFixtures(load('course-notebooks.json'), practice)
  const sessions = new Map()
  const profile = {
    userId: 'd3a0f1e2-0000-4000-8000-00000000d0a1',
    role: 'Admin',
    userName: demoAccount.userName,
    email: null,
    bio: '本地演示账户',
    phone: null,
    realName: '演示管理员',
    stdNumber: null,
    avatar: null,
  }
  const progress = { enrolled: new Set(courses.map((c) => c.id)), completed: new Map(), opened: new Map() }

  const now = Date.now()
  const adminPreview = createAdminPreview(profile, game, now)
  const overview = memberOverview([15, 8, 10, 24, 9, 4, 12, 3], 3, now)
  // The contribution calendar and training overview share the same dated study sessions.
  const today = new Date(now + 8 * 3600000).toISOString().slice(0, 10)
  const trainingActivity = overview.trend.slice(-122).map(({ date }) => ({ date, ...studyDaySample(date, today) }))
  const studyCounts = new Map(trainingActivity.map((point) => [point.date, point.studyActions]))
  const activity = overview.trend.map(({ date, delta }) => {
    const training = studyCounts.get(date) ?? 0
    return { date, ctf: delta, training, theory: 0, awdp: 0, penetration: 0, total: delta + training }
  })
  overview.metrics.activeDays = activity.filter((point) => point.total > 0).length
  const latestCourse = courses[0]
  progress.opened.set(latestCourse.chapters[0].id, now - 25 * 60_000)

  function studyHistory() {
    return courses.flatMap((course) =>
      course.chapters.filter((ch) => progress.opened.has(ch.id)).map((ch) => ({
        id: 'chapter-' + ch.id,
        type: 'training',
        occurredAt: progress.opened.get(ch.id),
        title: ch.title,
        summary: course.title,
        route: '/training/courses/' + course.id + '/chapters/' + ch.id,
        continuable: progress.enrolled.has(course.id) && !progress.completed.has(ch.id),
      }))
    ).sort((left, right) => right.occurredAt - left.occurredAt)
  }

  function courseView(course, signedIn, managing = false) {
    const canLearn = managing || (signedIn && progress.enrolled.has(course.id))
    const outline = managing && course.id === 1
      ? [...course.chapters, {id: 101, parentId: 1, title: '补充观察 · 改变采样间隔', order: 4,
          content: '把采样间隔从 2 毫秒改为 4 毫秒，再比较记录。', isPublished: false}]
      : course.chapters
    const chapters = outline.map((ch) => {
      const done = canLearn && progress.completed.has(ch.id)
      const labs = course.labs.filter((lab) => lab.chapterId === ch.id)
      return {
        ...ch,
        courseId: course.id,
        content: canLearn ? ch.content : '',
        videoProvider: 'None',
        isPublished: ch.isPublished ?? true,
        challenges: canLearn
          ? labs.map((lab) => ({
              exerciseChallengeId: lab.exerciseChallengeId,
              chapterId: ch.id,
              title: lab.title,
              order: lab.order,
              category: lab.category,
              type: lab.exercise?.type ?? 'StaticAttachment',
              environment: 'None',
              isRequired: lab.isRequired,
              hasAttachment: Boolean(lab.exercise?.attachment),
              attachmentFileName: lab.exercise?.attachment ?? null,
              solved: false,
            }))
          : [],
        completionPolicy: {
          requireContentRead: true,
          requireAllRequiredChallenges: true,
          requiredChallengeCount: labs.filter((lab) => lab.isRequired).length,
          theoryPassRate: 60,
        },
        progressStatus: done ? 'Completed' : canLearn && progress.opened.has(ch.id) ? 'Learning' : 'NotStarted',
        readPercent: done ? 100 : 0,
        completedAt: done ? progress.completed.get(ch.id) : null,
        theoryPaper: null,
      }
    })
    const completedCount = chapters.filter((ch) => ch.progressStatus === 'Completed').length
    const lastStudiedAt = canLearn
      ? Math.max(0, ...course.chapters.map((ch) => progress.opened.get(ch.id) ?? 0)) || null
      : null
    return {
      id: course.id,
      title: course.title,
      slug: 'demo-notebook-' + course.id,
      coverUrl: null,
      summary: course.summary,
      tags: course.tags,
      description: course.description,
      status: 'Published',
      enrollmentPolicy: 'AutoApprove',
      enrollmentStatus: signedIn && progress.enrolled.has(course.id) ? 'Approved' : null,
      canLearn,
      canEdit: signedIn,
      canManageTeachers: signedIn,
      canManageEnrollments: signedIn,
      canDelete: false,
      chapterCount: chapters.length,
      resourceCount: course.resources.length,
      completedChapterCount: completedCount,
      totalChapterCount: chapters.length,
      progressStatus:
        completedCount === chapters.length ? 'Completed' : lastStudiedAt ? 'Learning' : 'NotStarted',
      createdAt: course.createdAt,
      updatedAt: course.createdAt + 7 * day,
      lastStudiedAt,
      teachers: [{ realName: '研习编辑部', userName: '研习编辑部', role: 'Owner' }],
      chapters,
      resources: canLearn ? course.resources.map(({ bytes: _bytes, ...r }) => r) : [],
      challenges: chapters.flatMap((ch) => ch.challenges),
    }
  }

  // 复用讲义和实验。未发布的测验、未绑定的实验及人员记录仅通过管理接口提供。
  function coursePreview(path, query) {
    const json = value => Response.json(value)
    const [id, section, key, action] = path.split('/').slice(5)
    if (!id) return json(courses.map(course => {
      const { chapters, resources, challenges, ...summary } = courseView(course, true, true)
      return summary
    }))
    const course = courses.find(row => row.id === Number(id))
    if (!course) return fail(404, '课程不存在。')
    const detail = courseView(course, true, true)
    const courseId = course.id
    const bank = adminBank.filter(q => q.bankName === '数据表示').map(q => ({ ...q, courseId }))
    const paper = chapter => ({
      title: chapter.title + ' · 课后测验', chapterId: chapter.id, courseId,
      passRate: 60, isPublished: false, allowRetake: true,
      questions: chapter.order === 1 ? bank.slice(0, 2).map((q, i) => ({
        ...q, sourceQuestionId: q.id, score: 10, order: i + 1,
      })) : [],
    })
    const roster = dossierMembers.slice(0, 3).map((member, i) => ({
      userId: member.id, userName: member.userName, courseId, status: i ? 'Approved' : 'Pending',
      completedChapterCount: i, totalChapterCount: course.chapters.length, requestedAt: now - day * (i + 1),
    }))
    const candidates = [clockworkCaptain, ...dossierMembers]
      .filter(row => row.userName.includes(query.get('keyword') || ''))
      .map(row => ({ userId: row.id, userName: row.userName, alreadyEnrolled: roster.some(r => r.userId === row.id) }))
    const lab = practice.find(row => row.id === 1)
    detail.challenges.push({ exerciseChallengeId: lab.id, title: lab.title, chapterId: null, order: 10,
      category: lab.category, type: lab.type, environment: 'None', isRequired: false })
    if (!section) {
      for (const ch of detail.chapters) {
        const quiz = paper(ch)
        if (quiz.questions.length) ch.theoryPaper = { id: ch.id, questionCount: quiz.questions.length,
          totalScore: quiz.questions.length * 10, passRate: quiz.passRate, isPublished: false }
      }
      detail.teachers[0].teacherId = profile.userId
      detail.teachers[0].assignedAt = course.createdAt
      detail.enrollmentPolicy = 'TeacherApproval'
      return json(detail)
    }
    if (section === 'theory-questions') return json(bank)
    if (section === 'chapters' && action === 'theory-paper') {
      const chapter = detail.chapters.find(ch => ch.id === Number(key))
      return chapter ? json(paper(chapter)) : fail(404, '章节不存在。')
    }
    if (section === 'challenges' && action === 'edit') {
      const item = detail.challenges.find(row => row.exerciseChallengeId === Number(key))
      if (!item) return fail(404, '课程题目不存在。')
      const source = practice.find(row => row.id === Number(key))
      return json({ ...item, content: source?.content ?? '', attachmentType: source?.attachment ? 'Local' : 'None' })
    }
    if (section === 'image-templates') return key === 'docker-registry' ? json({ enabled: false }) :
      json([{ id: 1, name: '数据处理基础环境', status: 0, imageType: 0, osType: 0, description: '表格读取与数值计算', uploadedAt: now - day }])
    if (section === 'student-candidates' || section === 'teacher-candidates') return json(candidates)
    if (section === 'enrollments') return json(roster)
    const summaries = roster.map(row => ({ ...row, enrollmentStatus: row.status,
      challengeTotalCount: course.labs.length, challengeSolvedCount: 0, lastActivityAt: row.completedChapterCount ? now - day : null }))
    if (section === 'learning-summaries') return json(summaries)
    if (section === 'students' && action === 'learning') {
      const student = summaries.find(row => row.userId === key)
      if (!student) return fail(404, '学员不存在。')
      return json({ ...student, chapters: detail.chapters.filter(ch => ch.isPublished).map((ch, i) => ({
        chapterId: ch.id, title: ch.title, order: ch.order, isPublished: ch.isPublished,
        progressStatus: i < student.completedChapterCount ? 'Completed' : 'NotStarted',
        completedAt: i < student.completedChapterCount ? now - day : null,
        readPercent: i < student.completedChapterCount ? 100 : 0,
      })) })
    }
    return fail(404, '未提供该课程数据。')
  }

  const exerciseInfo = (e) => ({
    id: e.id,
    title: e.title,
    difficulty: e.difficulty,
    category: e.category,
    tags: e.tags,
    credit: e.credit,
    type: e.type,
    isEnabled: true,
    acceptedCount: e.acceptedCount,
    submissionCount: e.submissionCount,
    solved: e.solved ?? false,
    userAcceptedCount: e.solved ? 1 : 0,
    userSubmissionCount: e.userSubmissionCount ?? 0,
    poolSource: 'Exercise',
  })
  const flagContext = { closeTime: null, instanceEntry: null, instanceEntryStatus: null, instanceEntryReadyAt: null, instanceEntryError: null, url: null, fileSize: null }

  async function route(req, url, session) {
    const signedIn = Boolean(session)
    const method = req.method
    const path = url.pathname.replace(/\/$/, '')
    const json = (value) => Response.json(value)

    if (/^\/api\/(?:admin|edit|v1)\//.test(path) || /^\/api\/game\/\d+\/participations$/.test(path)) {
      if (!signedIn) return fail(401, '请先登录。')
      // 生成的战队搜索接口使用 POST，只有查询参数，不会修改数据。
      if (method !== 'GET' && !(method === 'POST' && path === '/api/admin/teams/search'))
        return fail(405, '本地演示管理数据仅供浏览。')
      if (path === '/api/admin/training/courses' || path.startsWith('/api/admin/training/courses/'))
        return coursePreview(path, url.searchParams)
      return adminPreview(path, url.searchParams)
    }

    if (path === '/api/config')
      return json({
        title: 'YINYU 本地演示',
        slogan: '本地演示数据',
        description: null,
        footerInfo: null,
        customTheme: null,
        apiPublicKey: null,
        logoUrl: null,
        portMapping: 'Default',
        defaultLifetime: 120,
        extensionDuration: 120,
        renewalWindow: 10,
      })
    if (path === '/api/health') return json({ status: 'Healthy' })
    if (path === '/api/captcha') return json({ type: 'None' })
    if (path === '/api/account/capabilities')
      return json({ allowPasswordLogin: true, allowRegister: false, passwordRecoveryAvailable: false, emailConfirmationRequired: false, portalSso: { enabled: false } })
    if (path === '/api/account/login' && method === 'POST') {
      const input = await readJson(req)
      const shortcut = input?.userName === 'demo' && input?.password === 'demo'
      const original = input?.userName === demoAccount.userName && input?.password === demoAccount.password
      if (!shortcut && !original) return fail(401, '演示账户或密码不正确。')
      const token = randomBytes(18).toString('hex')
      sessions.set(token, {})
      const res = json({})
      res.headers.append('set-cookie', sessionCookie + '=' + token + '; Path=/; HttpOnly; SameSite=Lax')
      return res
    }
    if (path === '/api/account/logout' && method === 'POST') {
      const res = json({})
      res.headers.append('set-cookie', sessionCookie + '=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0')
      return res
    }
    if (path === '/api/account/profile') return signedIn ? json(profile) : fail(401, '请先登录。')
    if (path === '/api/account/summary' && method === 'GET') {
      if (!signedIn) return fail(401, '请先登录。')
      const chapter = studyHistory().find((item) => item.continuable)
      return json({
        id: profile.userId,
        userName: profile.userName,
        role: profile.role,
        bio: profile.bio,
        avatar: profile.avatar,
        solved: overview.metrics.solved,
        activeDays: overview.metrics.activeDays,
        runningInstances: 0,
        continueItems: chapter
          ? [{ id: chapter.id, kind: 'training', title: chapter.summary, subtitle: chapter.title, route: chapter.route }]
          : [{ id: 'exercise', kind: 'practice', title: '自主练习', route: '/practice' }],
      })
    }
    const publicUser = '/api/users/' + profile.userId
    if (method === 'GET' && path === publicUser)
      return json({
        id: profile.userId,
        userName: profile.userName,
        role: profile.role,
        bio: profile.bio,
        avatar: profile.avatar,
        registeredAt: now - 395 * day,
        publicTeam: null,
        taughtCourses: [],
      })
    if (method === 'GET' && path === publicUser + '/overview') {
      if ((url.searchParams.get('window') ?? '365d') !== '365d') return fail(400, '此演示档案仅提供年度统计。')
      return json({ ...overview, metrics: { ...overview.metrics, courseCount: progress.enrolled.size } })
    }
    if (method === 'GET' && path === publicUser + '/activity') {
      const from = url.searchParams.get('from') ?? ''
      const to = url.searchParams.get('to') ?? '9999'
      return json(activity.filter((point) => point.date >= from && point.date <= to))
    }
    if (method === 'GET' && path === publicUser + '/history') {
      const type = url.searchParams.get('type') ?? 'all'
      const records = studyHistory().filter((item) => type === 'all' || type === item.type)
      const offset = Number(url.searchParams.get('cursor') ?? 0)
      const count = Number(url.searchParams.get('count') ?? 20)
      if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(count) || count < 1)
        return fail(400, '无效的分页参数。')
      return json({
        items: records.slice(offset, offset + count).map(({ continuable: _continuable, ...item }) => item),
        nextCursor: offset + count < records.length ? String(offset + count) : null,
      })
    }
    if (path === '/api/posts' || path === '/api/posts/latest') return json([])

    // 赛事
    if (path === '/api/game') {
      const skip = Number(url.searchParams.get('skip') ?? 0),
        count = Number(url.searchParams.get('count') ?? 10)
      const rows = [game.info].slice(skip, skip + count).map(basicGame)
      return json({ data: rows, length: rows.length, total: 1 })
    }
    if (path === '/api/game/recent') return json([basicGame(game.info)])
    const gameRoute = /^\/api\/game\/(\d+)(?:\/(.+))?$/.exec(path)
    if (gameRoute && Number(gameRoute[1]) === game.info.id && method === 'GET') {
      const sub = gameRoute[2]
      const joined = signedIn && game.ownTeam
      if (!sub)
        return json({
          ...game.info,
          status: joined ? 'Accepted' : 'Unsubmitted',
          teamName: joined ? game.ownTeam.name : null,
          division: null,
        })
      if (sub === 'scoreboard') return json(game.scoreboard)
      if (sub === 'notices') return json([])
      if (sub === 'details') {
        if (!joined) return fail(403, '仅参赛队员可查看。')
        return json({
          challenges: game.scoreboard.challenges,
          challengeCount: game.scoreboard.challengeCount,
          rank: game.ownTeam,
          teamToken: '',
          writeupRequired: false,
          writeupDeadline: game.info.end,
        })
      }
      const challenge = /^challenges\/(\d+)(?:\/attachments\/([^/]+))?$/.exec(sub)
      if (challenge) {
        if (!joined) return fail(403, '仅参赛队员可查看。')
        const c = game.source.challenges.find((row) => row.id === Number(challenge[1]))
        if (!c) return fail(404, '题目不存在。')
        const bytes = game.attachments.get(c.id)
        if (challenge[2]) {
          if (!bytes || challenge[2] !== c.attachment) return fail(404, '附件不存在。')
          return downloadCsv(bytes, c.attachment)
        }
        const solved = game.ownTeam.solvedChallenges.some((s) => s.id === c.id)
        return json({
          id: c.id,
          title: c.title,
          content: c.content,
          category: c.category,
          hints: c.hints ?? [],
          score: c.score,
          type: c.type,
          environment: 'None',
          context: bytes ? {
            ...flagContext,
            url: path + '/attachments/' + encodeURIComponent(c.attachment),
            fileSize: bytes.length,
          } : flagContext,
          limit: 0,
          attempts: 0,
          deadline: null,
          flags: [{ id: c.id, orderIndex: 1, description: null, customName: null, answerType: 'Text', solved }],
        })
      }
    }
    if (gameRoute && method === 'POST' && /^challenges\/\d+$/.test(gameRoute[2] ?? '')) return unjudged()

    // 练习
    if (path === '/api/exercise' && method === 'GET') return signedIn ? json(practice.map(exerciseInfo)) : fail(401, '请先登录。')
    if ((path === '/api/exercise/page' || path === '/api/exercise/manage/page') && method === 'GET') {
      if (!signedIn) return fail(401, '请先登录。')
      const q = (name) => url.searchParams.get(name) ?? url.searchParams.get(name.toLowerCase())
      const page = Math.max(1, Number(q('Page') ?? 1)),
        pageSize = Math.max(1, Number(q('PageSize') ?? 20))
      // 前端发送复数参数（Categories / Difficulties，可重复）与 Solved。
      const all = (plural, singular) => [...url.searchParams.getAll(plural), ...url.searchParams.getAll(singular)]
      const categories = all('Categories', 'Category'),
        difficulties = all('Difficulties', 'Difficulty'),
        tags = all('Tags', 'Tag'),
        sources = all('Sources', 'Source'),
        search = q('Search')?.trim(),
        solved = q('Solved')
      const rows = practice.filter(
        (e) =>
          (!categories.length || categories.includes(e.category)) &&
          (!difficulties.length || difficulties.includes(e.difficulty)) &&
          (!tags.length || tags.some((tag) => e.tags.includes(tag))) &&
          (!sources.length || sources.includes('Exercise')) &&
          (solved !== 'true' || e.solved) &&
          (solved !== 'false' || !e.solved) &&
          (!search || e.title.includes(search) || e.tags.some((t) => t.includes(search)))
      )
      return json({
        items: rows.slice((page - 1) * pageSize, page * pageSize).map(exerciseInfo),
        total: rows.length,
        page,
        pageSize,
        enabledCount: practice.length,
        containerCount: practice.filter((e) => e.type.endsWith('Container')).length,
        tags: [...new Set(practice.flatMap((e) => e.tags))],
      })
    }
    const exercise = /^\/api\/exercise\/(\d+)(?:\/(.+))?$/.exec(path)
    if (exercise) {
      if (!signedIn) return fail(401, '请先登录。')
      const e = practice.find((row) => row.id === Number(exercise[1]))
      if (!e) return fail(404, '练习不存在。')
      const attachmentPath = e.attachment ? 'attachments/' + encodeURIComponent(e.attachment) : null
      if (method === 'GET' && exercise[2] === 'manage') {
        const dynamic = e.type === 'DynamicContainer'
        return json({
          ...exerciseInfo(e), content: e.content, hints: [], flags: [], submissionLimit: 0,
          attachment: e.attachmentBytes
            ? { attachmentType: 'Local', fileHash: createHash('sha256').update(e.attachmentBytes).digest('hex') }
            : { attachmentType: 'None' },
          environment: dynamic ? 'Docker' : 'None',
          ...(dynamic && { containerImage: 'registry.invalid/clock:demo', imageTemplateId: 1, exposePort: 80 }),
        })
      }
      if (method === 'GET' && exercise[2]?.startsWith('attachments/'))
        return exercise[2] === attachmentPath ? downloadCsv(e.attachmentBytes, e.attachment) : fail(404, '附件不存在。')
      if (exercise[2] === 'flag' && method === 'POST') return unjudged()
      const preview = e.id === clockId ? clockPreview(session, method, exercise[2], req.headers.host, Date.now()) : {}
      if (preview instanceof Response) return preview
      if (!exercise[2] && method === 'GET')
        return json({
          ...exerciseInfo(e),
          content: e.content,
          hints: [],
          flags: [{ id: e.id, orderIndex: 1, description: null, customName: null, answerType: 'Text', attachmentUrl: null, attachmentFileSize: null }],
          solvedFlagIds: e.solved ? [e.id] : [],
          attempts: e.userSubmissionCount ?? 0,
          limit: null,
          queue: preview.queue ?? null,
          context: {
            ...flagContext,
            ...preview.context,
            ...(attachmentPath && { url: path + '/' + attachmentPath, fileSize: e.attachmentBytes.length }),
          },
        })
      return fail(405, '静态练习不提供此操作。')
    }

    // 培训
    const base = '/api/training/courses'
    if (path === base && method === 'GET') {
      if (!signedIn) return fail(401, '请先登录。')
      return json(courses.map((c) => {
        const { chapters: _chapters, resources: _resources, challenges: _challenges, ...summary } = courseView(c, true)
        return summary
      }))
    }
    if (path === base + '/overview') {
      if (!signedIn) return fail(401, '请先登录。')
      const checkIns = trainingActivity.filter((point) => point.checkedIn).map(({ date }) => ({
        date,
        checkedAt: Date.parse(date + 'T00:00:00+08:00'),
        isToday: date === today,
      }))
      return json({ activity: trainingActivity, checkIns, checkInDays: checkIns.length })
    }
    const training = /^\/api\/training\/courses\/(\d+)(?:\/(.+))?$/.exec(path)
    if (training) {
      const course = courses.find((c) => c.id === Number(training[1]))
      if (!course) return fail(404, '课程不存在。')
      const sub = training[2]
      if (!sub && method === 'GET') return json(courseView(course, signedIn))
      if (!signedIn) return fail(401, '请先登录参加课程。')
      if (sub === 'enroll' && (method === 'POST' || method === 'DELETE')) {
        progress.enrolled[method === 'POST' ? 'add' : 'delete'](course.id)
        return json({})
      }
      const chapterRead = method === 'GET' && /^chapters\/\d+$/.test(sub)
      if (!progress.enrolled.has(course.id) && !chapterRead) return fail(403, '请先报名参加课程。')
      const resource = /^resources\/(\d+)\/download$/.exec(sub ?? '')
      if (resource && method === 'GET') {
        const r = course.resources.find((row) => row.id === Number(resource[1]))
        if (!r) return fail(404, '资源不存在。')
        return new Response(r.bytes, {
          headers: {
            'content-type': 'text/csv; charset=utf-8',
            'content-disposition': 'attachment; filename="' + r.fileName + '"',
          },
        })
      }
      const chapter = /^chapters\/(\d+)(?:\/(.+))?$/.exec(sub ?? '')
      if (chapter) {
        const view = courseView(course, true, chapterRead)
        const ch = view.chapters.find((row) => row.id === Number(chapter[1]))
        if (!ch) return fail(404, '章节不存在。')
        if (!chapter[2] && method === 'GET') {
          if (!ch.isPublished || !progress.enrolled.has(course.id)) return json(ch)
          progress.opened.set(ch.id, Date.now())
          return json({ ...ch, progressStatus: progress.completed.has(ch.id) ? 'Completed' : 'Learning' })
        }
        if (chapter[2] === 'complete' && method === 'POST') {
          if (ch.challenges.some((item) => item.isRequired && !item.solved)) return fail(400, '请先完成本章实操。')
          if (!progress.completed.has(ch.id)) progress.completed.set(ch.id, Date.now())
          return json({ ...ch, progressStatus: 'Completed', readPercent: 100, completedAt: progress.completed.get(ch.id) })
        }
        return fail(404, '此章节没有这项活动。')
      }
      const lab = /^challenges\/(\d+)(?:\/(submit))?$/.exec(sub ?? '')
      if (lab) {
        const found = course.labs.find((row) => row.exerciseChallengeId === Number(lab[1]))
        if (!found) return fail(404, '此课程没有这项实操。')
        if (lab[2] === 'submit' && method === 'POST') return unjudged()
        if (!lab[2] && method === 'GET')
          return json({
            exerciseChallengeId: found.exerciseChallengeId,
            id: found.exerciseChallengeId,
            courseId: course.id,
            chapterId: found.chapterId,
            title: found.title,
            category: found.category,
            type: found.exercise?.type ?? 'StaticAttachment',
            environment: 'None',
            isRequired: found.isRequired,
            content: found.exercise?.content ?? '',
            attempts: 0,
            limit: 0,
            solved: false,
            context: found.exercise?.attachment
              ? {
                  ...flagContext,
                  url: '/api/exercise/' + found.exercise.id + '/attachments/' + encodeURIComponent(found.exercise.attachment),
                  fileSize: found.exercise.attachmentBytes.length,
                }
              : flagContext,
          })
      }
      return fail(404, '演示课程没有此资源。')
    }

    if (path === '/api/team' && method === 'GET') return signedIn ? json([]) : fail(401, '请先登录。')
    return null
  }

  return function handler(req, res) {
    const url = new URL(req.url, 'http://localhost')
    const token = /(?:^|;\s*)yinyu_demo_session=([0-9a-f]+)/.exec(req.headers.cookie || '')?.[1]
    const session = sessions.get(token)
    if (url.pathname === '/api/account/logout' && token) sessions.delete(token)
    route(req, url, session)
      .then((result) => send(res, result ?? fail(404, '本地演示未提供此接口。')))
      .catch((error) => send(res, fail(error.status || 500, error.status ? error.message : '演示 API 内部错误。')))
  }
}

const basicGame = ({ id, title, summary, poster, limit, start, end }) => ({ id, title, summary, poster, limit, start, end })

async function readJson(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 64 * 1024) throw Object.assign(new Error('请求数据过大。'), { status: 413 })
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString() || '{}')
  } catch {
    throw Object.assign(new Error('无效的 JSON。'), { status: 400 })
  }
}

async function send(res, response) {
  res.statusCode = response.status
  for (const [key, value] of response.headers) if (key !== 'set-cookie') res.setHeader(key, value)
  const cookies = response.headers.getSetCookie()
  if (cookies.length) res.setHeader('set-cookie', cookies)
  res.end(Buffer.from(await response.arrayBuffer()))
}
