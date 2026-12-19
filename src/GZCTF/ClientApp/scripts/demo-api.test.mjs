import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { createDemoApi, demoAccount } from './demo-api.mjs'
import { createSeedGateway } from './demo-seed.mjs'

async function serve(t, handler) {
  const server = createServer(handler).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => {
    server.close(resolve)
    server.closeAllConnections()
  }))
  return 'http://127.0.0.1:' + server.address().port
}

async function preview(t, account = demoAccount) {
  const target = await serve(t, createDemoApi())
  const origin = await serve(t, createSeedGateway(target).request)
  const guest = (path) => fetch(origin + path)
  const login = await fetch(origin + '/api/account/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(account),
  })
  assert.equal(login.status, 200)
  const cookie = login.headers.getSetCookie()[0].split(';')[0]
  const member = (path, method = 'GET') => fetch(origin + path, { method, headers: { cookie } })
  const get = async (path) => {
    const response = await member(path)
    assert.equal(response.status, 200, path)
    return response.json()
  }
  return { get, guest, member }
}

test('内置预览允许简写登录同一个演示账户', async (t) => {
  const { get } = await preview(t, { userName: 'demo', password: 'demo' })
  assert.equal((await get('/api/account/profile')).userName, demoAccount.userName)
})

test('赛题卷宗的明信片目录可由参赛队员下载，题目字节数与真实文件一致', async (t) => {
  const { get, guest, member } = await preview(t)
  const route = '/api/game/1/challenges/3'
  const { context, hints } = await get(route)
  assert.equal(hints.length, 1)
  assert.match(hints[0], /查询串/)
  assert.equal((await guest(context.url)).status, 403)
  assert.equal((await member(route + '/attachments/unrelated.csv')).status, 404)
  assert.equal((await member(context.url.replace('/challenges/3/', '/challenges/4/'))).status, 404)
  const download = await member(context.url)
  assert.equal(download.status, 200)
  assert.match(download.headers.get('content-type'), /^text\/csv/)
  assert.equal(download.headers.get('content-disposition'), 'attachment; filename="route-postcards.csv"')
  const expected = await readFile(new URL('./demo-data/route-postcards.csv', import.meta.url))
  assert.equal(context.fileSize, expected.length)
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), expected)
  assert.match(expected.toString(), /^03,https:\/\/example\.invalid\/notebook\?/m)
})

test('登录后可从纸带练习详情下载与题目绑定的采样原表', async (t) => {
  const { get, guest, member } = await preview(t)
  const route = '/api/exercise/10'
  const { context } = await get(route)
  assert.equal(context.url, route + '/attachments/sample-trace-4ms.csv')
  assert.equal((await guest(context.url)).status, 401)
  assert.equal((await member(route + '/attachments/route-postcards.csv')).status, 404)
  assert.equal((await member(context.url.replace('/10/', '/11/'))).status, 404)
  assert.equal((await get('/api/exercise/11')).context.url, null)
  const download = await member(context.url)
  assert.equal(download.status, 200)
  assert.match(download.headers.get('content-type'), /^text\/csv/)
  assert.equal(download.headers.get('content-disposition'), 'attachment; filename="sample-trace-4ms.csv"')
  const expected = await readFile(new URL('./demo-data/sample-trace-4ms.csv', import.meta.url))
  assert.equal(context.fileSize, expected.length)
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), expected)
})

test('时钟校对在当前会话内排队和开放观测页，支持延期和关闭，仍不判题', async (t) => {
  const { get, guest, member } = await preview(t)
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const route = '/api/exercise/14'
  const action = route + '/container'
  const journal = route + '/journal'
  const { context } = await get(route)
  assert.equal(context.instanceEntry, null)
  assert.equal((await member(journal)).status, 404)
  assert.equal((await member(action, 'POST')).status, 202)
  assert.equal((await get(route)).queue.peopleAhead, 1)
  assert.equal((await member(journal)).status, 409)
  now += 2600
  assert.equal((await get(route)).context.instanceEntryStatus, 'Pending')
  now += 2500
  const ready = (await get(route)).context
  assert.equal(ready.url, context.url)
  assert.equal(new URL(ready.instanceEntry).pathname, journal)
  assert.equal((await guest(journal)).status, 401)
  assert.match(await (await member(journal)).text(), /B 站值班记录/)
  assert.equal((await member(action + '/extend', 'POST')).status, 204)
  assert.equal((await get(route)).context.closeTime, ready.closeTime + 900000)
  assert.equal((await member(action, 'DELETE')).status, 204)
  assert.equal((await member(journal)).status, 404)
  assert.equal((await member(route + '/flag', 'POST')).status, 503)
  assert.equal((await member(action, 'POST')).status, 202)
  now += 31 * 60000
  assert.equal((await get(route)).context.instanceEntry, null)
})

test('练习按真实分类与多值难度参数筛选，分页只统计筛后题目', async (t) => {
  const { get, guest } = await preview(t)
  const path = '/api/exercise/page'
  assert.equal((await guest(path)).status, 401)
  const all = (await get(path)).items
  for (const category of ['Crypto', 'Web']) {
    const expected = all.filter((row) => row.category === category)
    assert(expected.length > 0 && expected.length < all.length)
    const page = await get(path + '?Categories=' + category)
    assert.deepEqual(page.items, expected)
    assert.equal(page.total, expected.length)
  }
  const tagged = await get(path + '?Tags=字母表&Sources=Exercise')
  assert.deepEqual(tagged.items.map((item) => item.title), ['纸上的移位'])
  assert.equal((await get(path + '?Tags=字母表&Categories=Misc')).total, 0)
  assert.equal((await get(path + '?Sources=Training')).total, 0)
  const subset = await get(path + '?Categories=Crypto&Difficulties=Easy&Difficulties=Normal')
  assert.deepEqual(subset.items.map((row) => row.difficulty), ['Easy'])
  const last = await get(path + '?Categories=Crypto&PageSize=1&Page=2')
  assert.equal(last.total, 2)
  assert.equal(last.items.length, 1)
  assert.equal(last.items[0].category, 'Crypto')
  assert.equal((await get(path + '?Categories=Web&Difficulties=Insane')).total, 0)
})

test('题库目录、个人统计与详情使用一致的练习种子', async (t) => {
  const { get } = await preview(t)
  const page = await get('/api/exercise/page')
  assert.equal(page.enabledCount, 16)
  assert.equal(page.containerCount, 1)
  assert.equal(new Set(page.items.map((row) => row.id)).size, page.enabledCount)
  assert.deepEqual(page.items, await get('/api/exercise'))
  const completed = await get('/api/exercise/page?Solved=true')
  assert.equal(completed.total, 2)
  assert.deepEqual(completed.items, page.items.filter((row) => row.solved))
  const remaining = await get('/api/exercise/page?Solved=false')
  assert.deepEqual(remaining.items, page.items.filter((row) => !row.solved))
  assert.equal(page.items.filter((row) => row.submissionCount === 0).length, 5)
  assert(page.items.some((row) => row.difficulty === 'Baby' && row.acceptedCount / row.submissionCount > 0.8))
  assert(page.items.some((row) => row.difficulty === 'Insane' && row.acceptedCount / row.submissionCount < 0.2))
  for (const row of page.items) {
    const tags = row.tags.filter((tag) => !tag.startsWith('training:'))
    assert(tags.length >= 1 && tags.length <= 2 && tags.every((tag) => /\p{Script=Han}/u.test(tag)))
    assert(row.acceptedCount >= row.userAcceptedCount && row.acceptedCount <= row.submissionCount)
    assert(row.userSubmissionCount >= row.userAcceptedCount && row.userSubmissionCount <= row.submissionCount)
    const detail = await get('/api/exercise/' + row.id)
    assert.equal(detail.attempts, row.userSubmissionCount)
    assert.equal(detail.solved, row.solved)
    assert.deepEqual(detail.solvedFlagIds, row.solved ? detail.flags.map((flag) => flag.id) : [])
  }
})

test('演示管理员的首页、继续入口与四人战队档案可通过同源网关读取', async (t) => {
  const { get, guest } = await preview(t)
  assert.equal((await guest('/api/account/summary')).status, 401)
  const profile = await get('/api/account/profile')
  const summary = await get('/api/account/summary')
  assert.equal(summary.id, profile.userId)
  const resume = summary.continueItems[0]
  assert.match(resume.route, /^\/training\/courses\/\d+\/chapters\/\d+$/)
  assert.equal((await get('/api' + resume.route)).title, resume.subtitle)

  const teams = await get('/api/team')
  const clockwork = teams.find((team) => team.name === '钟摆实验室')
  const captain = clockwork.members.find((member) => member.captain)
  const captainPath = '/api/users/' + captain.id
  assert.equal((await get(captainPath)).publicTeam.id, clockwork.id)
  assert.equal((await get(captainPath + '/overview?window=365d')).dimensions.length, 8)
  const members = teams.find((team) => team.name === '墨线工作台').members
  assert.equal(members.length, 4)
  assert(members.some((member) => member.id === profile.userId))
  for (const member of members) {
    const stats = await get('/api/users/' + member.id + '/overview?window=365d')
    assert.equal(stats.dimensions.length, 8)
    assert.equal(stats.trend.at(-1).cumulativeSolved, stats.metrics.solved)
  }
  const base = '/api/users/' + profile.userId
  const activity = await get(base + '/activity')
  assert.equal(activity.length, 365)
  const levels = activity.map(({ total }) => [1, 2, 3, 5].filter((threshold) => total >= threshold).length)
  assert.equal(new Set(levels).size, 5)
  assert.equal(activity.filter((point) => point.total).length, summary.activeDays)
  const slice = activity.slice(170, 177)
  assert.deepEqual(await get(base + '/activity?from=' + slice[0].date + '&to=' + slice.at(-1).date), slice)
  assert.equal((await get(base + '/history?type=training')).items[0].route, resume.route)
  assert.deepEqual((await get(base + '/history?type=teaching')).items, [])
})

test('信号手记末章的选做实验可分别读取，采样附件沿用已登录的练习下载地址', async (t) => {
  const { get, member } = await preview(t)
  const course = '/api/training/courses/1'
  const chapter = await get(course + '/chapters/3')
  assert.equal(chapter.challenges.length, 3)
  assert.equal(chapter.completionPolicy.requiredChallengeCount, 0)
  for (const lab of chapter.challenges) {
    const item = await get(course + '/challenges/' + lab.exerciseChallengeId + '?chapterId=3')
    assert.equal(item.title, lab.title)
    assert.ok(item.content)
    if (lab.hasAttachment) assert.equal((await member(item.context.url)).status, 200)
  }
  assert.ok(chapter.challenges[0].hasAttachment)
})

test('工作台预览要求登录，管理数据只读，沿用原赛事、练习和账户', async (t) => {
  const { get, guest, member } = await preview(t)
  for (const path of ['/api/edit/games', '/api/exercise/manage/page', '/api/admin/users', '/api/v1/nodes'])
    assert.equal((await guest(path)).status, 401, path)

  const [game] = (await get('/api/edit/games')).data
  const path = '/api/edit/games/' + game.id
  assert.equal((await get(path)).title, (await get('/api/game/' + game.id)).title)
  assert.equal((await member(path, 'PUT')).status, 405)
  assert.deepEqual(await get(path), game)
  const search = '?Page=1&PageSize=2&Search=时钟'
  assert.deepEqual(await get('/api/exercise/manage/page' + search), await get('/api/exercise/page' + search))
  const users = await get('/api/admin/users?role=Admin&count=1')
  assert.equal(users.data[0].id, (await get('/api/account/profile')).userId)
  const active = await get('/api/admin/student-groups')
  const [group] = active
  assert.ok(active.every(g => !g.isArchived))
  assert.ok((await get('/api/admin/student-groups?includeArchived=true')).some(g => g.isArchived))
  const detail = await get('/api/admin/student-groups/' + group.id)
  assert.equal(detail.members.length, group.memberCount)
  assert.equal(detail.managers.length, group.managerCount)
  assert.equal(detail.managers[0].roleInGroup, 'Owner')
  assert.equal((await get('/api/admin/users?keyword=' + detail.members[0].stdNumber)).total, 1)
  assert.equal((await member('/api/admin/student-groups/' + group.id, 'PUT')).status, 405)
  assert.equal((await get('/api/admin/users?groupId=' + group.id)).total, group.memberCount)
  const team = (await get('/api/admin/teams')).data[0]
  const match = await member('/api/admin/teams/search?hint=' + encodeURIComponent(team.name), 'POST')
  assert.deepEqual((await match.json()).data, [team])
  assert.equal((await member('/api/admin/teams', 'POST')).status, 405)
})

test('管理概览与详情的节点容量、筛选结果和游标一致', async (t) => {
  const { get, member } = await preview(t)
  const nodes = await get('/api/v1/nodes')
  assert.ok(nodes.length > 0)
  for (const node of nodes) {
    assert.equal(node.allocatedVms, node.currentVms + node.reservedVms)
    assert.equal(node.allocatedContainers, node.currentContainers + node.reservedContainers)
    const path = '/api/v1/nodes/' + node.id
    const resources = await get(path + '/resources?status=active')
    assert.equal(resources.total, node.currentContainers + node.currentVms)
    assert.ok(resources.items.every((item) => item.isActive && item.expectedStopAt > Date.now()))
    assert.equal((await member(path, 'DELETE')).status, 405)
  }
  for (const [range, length] of [['1h', 60], ['24h', 288], ['7d', 336]]) {
    const history = await get('/api/v1/nodes/metrics/history?range=' + range)
    assert.equal(history.points.length, length)
    assert.ok(history.points.every((point) => point.nodeCount === nodes.length &&
      point.cpuLoad >= 0 && point.cpuLoad <= 1 && point.memoryLoad >= 0 && point.memoryLoad <= 1))
    assert.equal(history.toUtc - history.fromUtc, history.intervalSeconds * length * 1000)
  }
  assert.ok((await get('/api/v1/image-templates')).items.some((image) => image.status === 2))
  const first = await get('/api/v1/deployment-queue?pageSize=1')
  assert.ok(first.nextCursor)
  const second = await get('/api/v1/deployment-queue?pageSize=1&cursor=' + first.nextCursor)
  assert.notEqual(first.items[0].id, second.items[0].id)
  const failures = await get('/api/v1/deployment-queue?status=failed')
  assert.equal(failures.items[0].statusKey, 'failed')
  const linked = await get('/api/admin/logs?correlationId=' + failures.items[0].id)
  assert.equal(linked.items[0].workerNodeId, failures.items[0].targetNodeId)
  const logs = await get('/api/admin/logs?level=Error')
  assert.ok(logs.items.length && logs.items.every((log) => log.level === 'Error'))
})

test('管理赛事分页覆盖五种赛制与三个赛程状态，前台仍只展示原有两场', async (t) => {
  const { get, guest } = await preview(t)
  const { data, total } = await get('/api/edit/games')
  assert.equal(total, 5)
  assert.deepEqual((await get('/api/edit/games?skip=1&count=2')).data, data.slice(1, 3))
  assert.deepEqual(data.map((game) => game.gameType), ['Jeopardy', 'Theory', 'AWDP', 'Mixed', 'Penetration'])
  const now = Date.now()
  assert.ok(data.some((game) => game.hidden && game.start > now))
  assert.ok(data.some((game) => !game.hidden && game.start <= now && game.end > now))
  assert.ok(data.some((game) => game.end <= now))
  assert.equal((await (await guest('/api/game')).json()).total, 1)
  const catalog = await get('/api/game')
  assert.equal(catalog.total, 2)
  assert.deepEqual(catalog.data.filter((game) => data.some((row) => row.id === game.id)).map((game) => game.id), [1])
  for (const game of data) {
    assert.deepEqual(await get('/api/edit/games/' + game.id), game)
    for (const phase of await get('/api/v1/phases/' + game.id)) {
      assert.equal(phase.gameId, game.id)
      assert.ok(game.start <= phase.startTime && phase.startTime < phase.endTime && phase.endTime <= game.end)
    }
  }
})

test('各场比赛的管理题目列表均可打开只读详情，附件与选手端一致', async (t) => {
  const { get, guest, member } = await preview(t)
  for (const gameId of [1, 4]) {
    const root = `/api/edit/games/${gameId}/challenges`
    const rows = await get(root)
    assert.ok(rows.length)
    for (const row of rows) {
      const detail = await get(root + '/' + row.id)
      assert.equal(detail.id, row.id)
      assert.equal(detail.title, row.title)
      assert.equal(detail.originalScore, row.score)
      assert.ok(detail.content)
      assert.equal(detail.flags.length, 1)
      assert.ok(Number.isInteger(detail.acceptedCount))
    }
  }
  const path = '/api/edit/games/1/challenges/3'
  const detail = await get(path)
  const player = await get('/api/game/1/challenges/3')
  assert.deepEqual(detail.hints, player.hints)
  assert.equal(detail.attachment.url, player.context.url)
  assert.equal(detail.attachment.fileSize, player.context.fileSize)
  assert.equal((await guest(path)).status, 401)
  assert.equal((await member(path, 'PUT')).status, 405)
  assert.equal((await member('/api/edit/games/4/challenges/3')).status, 404)
  assert.equal((await member('/api/edit/games/2/challenges/1')).status, 404)
})

test('管理赛事按场次读取赛程、报名和赛制概况，访客与写请求均被拒绝', async (t) => {
  const { get, guest, member } = await preview(t)
  for (const path of [
    '/api/v1/phases/4', '/api/game/4/participations', '/api/edit/games/4/notices',
    '/api/edit/games/4/divisions', '/api/edit/games/4/challenges', '/api/admin/theory/games/4/paper',
    '/api/admin/awdp/games/3/status', '/api/admin/pentest/games/5/teamlab',
  ]) {
    assert.equal((await guest(path)).status, 401, path)
    assert.equal((await member(path, 'POST')).status, 405, path)
  }
  const registrations = await get('/api/game/4/participations')
  assert.deepEqual(registrations.map((row) => row.status), ['Accepted', 'Pending', 'Accepted', 'Accepted'])
  const divisions = await get('/api/edit/games/4/divisions')
  for (const row of registrations) {
    assert.ok(divisions.some((division) => division.id === row.divisionId))
    assert.ok(row.registeredMembers.includes(row.team.captainId))
  }
  assert.equal((await member('/api/admin/participation/' + registrations[1].id, 'PUT')).status, 405)
  assert.deepEqual(await get('/api/game/4/participations'), registrations)
  assert.equal((await member('/api/game/999/participations')).status, 404)
  const scoreboard = await get('/api/game/1/scoreboard')
  assert.deepEqual((await get('/api/game/1/participations')).map((row) => row.team.name), scoreboard.items.map((row) => row.name))
  assert.equal((await get('/api/edit/games/1/challenges')).length, scoreboard.challengeCount)
  assert.equal((await get('/api/edit/games/4/notices'))[0].time, (await get('/api/v1/phases/4'))[1].startTime)
  assert.equal((await get('/api/admin/theory/games/2/paper')).isPublished, false)
  assert.equal((await get('/api/admin/theory/games/4/paper')).isPublished, true)
  assert.equal((await get('/api/admin/awdp/games/3/status')).status, 'Finished')
  assert.equal((await get('/api/admin/pentest/games/5/teamlab')).rollout, null)
  assert.deepEqual(await get('/api/game/5/participations'), [])
})

test('管理练习详情沿用题面与附件，拒绝未登录读取和管理写入', async (t) => {
  const { guest, get, member } = await preview(t)
  assert.equal((await guest('/api/exercise/14/manage')).status, 401)
  const rows = await get('/api/exercise/manage/page?Categories=Misc&Difficulties=Normal&Tags=时间序列')
  assert.deepEqual(rows.items.map(item => item.id), [14])
  const detail = await get('/api/exercise/14/manage')
  assert.equal(detail.content, (await get('/api/exercise/14')).content)
  assert.equal(detail.environment, 'Docker')
  assert.equal(detail.attachment.attachmentType, 'Local')
  assert.deepEqual(detail.flags, [])
  assert.equal((await member('/api/exercise/14', 'PUT')).status, 405)
})

test('混合赛试卷、轮次、实例与演练场景对应已审核的队伍，配置仅供预览', async t => {
  const { get, member, guest } = await preview(t)
  const awdp = '/api/admin/awdp/games/4/'
  const lab = '/api/admin/pentest/games/4/teamlab'
  const bank = await get('/api/admin/theory/questions')
  const paper = await get('/api/admin/theory/games/4/paper')
  assert.ok(bank.length > paper.questions.length)
  assert.ok(paper.questions.every(q => bank.some(item => item.id === q.sourceQuestionId)))
  const accepted = (await get('/api/game/4/participations')).filter(row => row.status === 'Accepted').map(row => row.team.name)
  const services = await get(awdp + 'services')
  const instances = await get(awdp + 'instances')
  assert.equal(instances.length, services.length)
  assert.deepEqual(instances[0].teamStatuses.map(row => row.teamName), accepted)
  assert.ok(instances[0].teamStatuses.some(row => row.lastCheckerStatus === 'Mumble'))
  assert.equal((await get(awdp + 'patches')).total, accepted.length)
  assert.ok((await get(awdp + 'attacklogs')).total > 0)
  assert.equal((await get(awdp + 'scoreboard')).length, accepted.length)
  const { binding, rollout } = await get(lab)
  const assets = await get(lab + '/assets')
  assert.ok(binding.objectives.every(o => assets.some(a => a.id === o.assetKey)))
  assert.ok((await get(lab + '/releases')).some(r => r.releaseId === binding.activeReleaseId))
  assert.equal(rollout.counts.ready, accepted.length)
  assert.deepEqual((await get(lab + '/targets')).items.map(row => row.displayName), accepted)
  for (const path of [awdp + 'services', lab + '/targets', lab + '/assets']) {
    assert.equal((await guest(path)).status, 401)
    assert.equal((await member(path, 'PUT')).status, 405)
  }
})

test('课程工作台的目录、题库与课后测验相符，演示接口拒绝管理写入', async (t) => {
  const { get, guest, member } = await preview(t)
  const path = '/api/admin/training/courses'
  assert.equal((await guest(path)).status, 401)
  const courses = await get(path)
  const course = await get(path + '/1')
  assert.equal(courses.find(c => c.id === 1).chapterCount, course.chapters.length)
  const draft = course.chapters.find(ch => ch.parentId && !ch.isPublished)
  assert.equal((await get('/api/training/courses/1/chapters/' + draft.id)).title, draft.title)
  assert.ok(!(await get('/api/training/courses/1')).chapters.some(ch => ch.id === draft.id))
  const bank = await get(path + '/1/theory-questions')
  const paper = await get(path + '/1/chapters/1/theory-paper')
  assert.equal(paper.questions.length, course.chapters.find(ch => ch.id === 1).theoryPaper.questionCount)
  assert.ok(paper.questions.every(q => bank.some(source => source.id === q.sourceQuestionId)))
  assert.equal((await member(path + '/1', 'PUT')).status, 405)
})
