import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { createSeedGateway } from './demo-seed.mjs'

async function environment(t) {
  const fixture = {
    courses: [],
    posts: [],
    teams: [],
    games: [],
    status: 200,
    writes: [],
    activity: [],
    admin: randomUUID(),
    student: randomUUID(),
  }
  async function start(handler) {
    const server = createServer(handler)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(
      () =>
        new Promise((resolve) => {
          server.close(resolve)
          server.closeAllConnections()
        })
    )
    return 'http://127.0.0.1:' + server.address().port
  }
  const base = '/api/training/courses'
  const target = await start(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname
    function reply(data, status = 200) {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(data))
    }
    const id = req.headers.cookie
    if (path === '/api/account/profile')
      return [fixture.admin, fixture.student].includes(id)
        ? reply({ userId: id, role: id === fixture.admin ? 'Admin' : 'Student' })
        : reply({}, 401)
    if (path === '/api/posts' || path === '/api/posts/latest') return reply(fixture.posts, fixture.status)
    if (!id) return reply({}, 401)
    if (path === base) return reply(fixture.courses, fixture.status)
    if (path === base + '/overview') return reply({ activity: fixture.activity }, fixture.status)
    if (path === '/api/team') return reply(fixture.teams)
    if (path === '/api/game') {
      const params = new URL(req.url, 'http://localhost').searchParams
      const skip = Number(params.get('skip') ?? 0),
        count = Number(params.get('count') ?? 10)
      const data = fixture.games.slice(skip, skip + count)
      return reply({ data, length: data.length, total: fixture.games.length }, fixture.status)
    }
    const game = /^\/api\/game\/(\d+)$/.exec(path)
    if (game) {
      const found = fixture.games.find((row) => row.id === Number(game[1]))
      return found ? reply(found) : reply({}, 404)
    }
    if (req.method !== 'GET') {
      let data = ''
      for await (const chunk of req) data += chunk
      fixture.writes.push({ path, data })
      return reply({ upstream: true })
    }
    return reply({ upstream: true, path })
  })
  const server = createSeedGateway(target)
  const preview = await start(server.request)
  const request = (path, { method = 'GET', data, user = fixture.admin } = {}) =>
    fetch(preview + path, {
      method,
      headers: { ...(user ? { cookie: user } : {}), 'content-type': 'application/json' },
      body: data === undefined ? undefined : JSON.stringify(data),
    })
  return { base, fixture, request }
}

test('空演示库支持直接进课程、下载、隔离草稿、交卷、重做和章节确认', async (t) => {
  const { base, fixture, request } = await environment(t)
  const course = await (await request(base + '/1')).json()
  assert.equal(course.totalChapterCount, 3)
  assert.equal(course.canEdit, false)
  assert.equal((await (await request(base)).json()).length, 4)
  assert.match(await (await request(course.resources[0].downloadUrl)).text(), /step,action/)
  const path = base + '/1/chapters/2/theory'
  const paper = await (await request(path)).json()
  assert.equal(paper.questions.length, 3)
  assert(!paper.questions.some((q) => q.answerIndexes))
  const data = {
    answers: [
      { paperQuestionId: 1, selectedIndexes: [1] },
      { paperQuestionId: 2, selectedIndexes: [2, 0] },
    ],
  }
  const draft = await (await request(path + '/draft', { method: 'PUT', data })).json()
  assert.equal(draft.answers.length, 2)
  assert.deepEqual((await (await request(path, { user: fixture.student })).json()).answers, [])
  assert.equal(
    (
      await request(path + '/draft', {
        method: 'PUT',
        data: { answers: [{ paperQuestionId: 1, selectedIndexes: [99] }] },
      })
    ).status,
    400
  )
  assert.equal((await request(base + '/1/chapters/2/complete', { method: 'POST' })).status, 400)
  const submitted = await (await request(path + '/submit', { method: 'POST', data })).json()
  assert.equal(submitted.score, 10)
  assert.equal(submitted.status, 'Submitted')
  assert(submitted.passed)
  assert.equal(submitted.questions[0].answerIndexes[0], 1)
  assert.equal((await request(path + '/draft', { method: 'PUT', data })).status, 409)
  assert.equal((await request(base + '/1/chapters/2/complete', { method: 'POST' })).status, 200)
  assert.equal((await (await request(base + '/1')).json()).completedChapterCount, 2)
  const retry = await (await request(path + '/retry', { method: 'POST' })).json()
  assert.equal(retry.attemptNumber, 2)
  assert.deepEqual(retry.answers, [])
  assert.equal((await request('/api/admin/training/courses/1', { method: 'PUT', data: {} })).status, 403)
  assert.equal((await request(path + '/submit', { method: 'POST', data, user: null })).status, 401)
  assert.equal(fixture.writes.length, 0)
  const publicRows = await (await request(base, { user: null })).json()
  const memberRows = await (await request(base)).json()
  assert.equal(publicRows[0].id, memberRows[0].id)
  assert(memberRows[0].id > 10000)
  assert.equal((await request(base + '/1', { user: null })).status, 401)
  assert(memberRows.every((entry) => entry.coverUrl === null))
  // Old local demo links still return their original standalone handout.
  const pic = await request(base + '/' + course.id + '/cover.svg')
  assert.equal(pic.headers.get('content-type'), 'image/svg+xml')
  assert.match(await pic.text(), /<svg/)
})

test('保留旧数据、冲突 ID、后端异常、公告详情与稀疏活动', async (t) => {
  const { base, fixture, request } = await environment(t)
  fixture.courses = [
    { id: 1, title: '上游课程', canLearn: false },
    { id: 881001, title: '重号课程', canLearn: false },
  ]
  const list = await (await request(base)).json()
  assert.equal(list.length, 6)
  assert.equal(new Set(list.map((c) => c.id)).size, 6)
  assert((await (await request(base + '/1')).json()).upstream)
  const overview = await (await request(base + '/overview')).json()
  assert(overview.activity.length >= 119)
  assert(new Set(overview.activity.map((v) => v.studyActions)).size >= 5)
  assert(overview.activity.some((v) => v.studyActions >= 10))
  assert((await (await request(base + '/check-in', { method: 'POST' })).json()).checkedInToday)
  fixture.posts = [{ id: 'ade10001', title: 'Original note', time: 1 }]
  const posts = await (await request('/api/posts')).json()
  const pinned = posts.find((p) => p.isPinned)
  assert.notEqual(pinned.id, fixture.posts[0].id)
  assert.equal(posts.length, 4)
  assert.match((await (await request('/api/posts/' + pinned.id)).json()).content, /###/)
  fixture.courses = [...fixture.courses, { id: 3 }, { id: 4 }]
  assert.deepEqual(await (await request(base)).json(), fixture.courses)
  fixture.posts = Array.from({ length: 3 }, (_, i) => ({ id: 'listed' + i, title: '现有公告' + i }))
  assert.deepEqual(await (await request('/api/posts')).json(), fixture.posts)
  for (const status of [400, 500]) {
    fixture.status = status
    assert.equal((await request(base)).status, status)
    assert.equal((await request('/api/posts')).status, status)
  }
})

test('本地战队审核更新名册，上游邀请码转发请求体', async (t) => {
  const { fixture, request } = await environment(t)
  assert.equal((await request('/api/team', { user: null })).status, 401)
  const rows = await (await request('/api/team')).json()
  const main = rows.find((team) => team.members.length === 4)
  const path = '/api/team/' + main.id
  const pending = await (await request(path + '/requests')).json()
  assert.equal(pending.length, 2)
  assert.equal((await request(path + '/requests', { user: fixture.student })).status, 403)
  assert.equal(
    (await request(path + '/requests/' + pending[0].id, { method: 'POST', data: { accepted: true } })).status,
    200
  )
  assert.equal((await (await request(path)).json()).members.length, 5)
  const value = randomUUID()
  assert((await (await request('/api/team/accept', { method: 'POST', data: value })).json()).upstream)
  assert.equal(JSON.parse(fixture.writes[0].data), value)
})

test('色卡静态实操从 CSV 读数判题，账号隔离且通关后才能完成本章', async (t) => {
  const { base, fixture, request } = await environment(t)
  const coursePath = base + '/881002'
  const chapterPath = coursePath + '/chapters/101'
  const course = await (await request(coursePath)).json()
  const ch = await (await request(chapterPath)).json()
  assert.deepEqual(ch.challenges, course.challenges)
  assert.equal(ch.challenges.length, 1)
  const lab = ch.challenges[0]
  assert.equal(lab.type, 'StaticAttachment')
  assert.equal(lab.environment, 'None')
  assert.equal(ch.completionPolicy.requiredChallengeCount, 1)
  const labPath = coursePath + '/challenges/' + lab.exerciseChallengeId
  const detail = await (await request(labPath + '?chapterId=101')).json()
  assert.equal(detail.solved, false)
  assert.equal(detail.attempts, 0)
  const csv = await (await request(detail.context.url)).text()
  const sample = csv
    .split('\n')
    .find((row) => row.split(',')[1] === 'width')
    .split(',')[3]
  const expected = Buffer.from(sample.replaceAll(' ', ''), 'hex').readUInt16LE().toString()
  const submit = (flag, user) => request(labPath + '/submit?chapterId=101', { method: 'POST', data: { flag }, user })
  assert.equal((await request(labPath, { user: null })).status, 401)
  assert.equal((await request(labPath + '?chapterId=102')).status, 404)
  assert.equal((await request(base + '/881001/challenges/' + lab.exerciseChallengeId)).status, 404)
  assert.equal((await request(labPath + '/container', { method: 'POST' })).status, 405)
  assert.equal((await submit('')).status, 400)
  assert.equal((await (await submit('0')).json()).status, 'WrongAnswer')
  assert.equal((await request(chapterPath + '/complete', { method: 'POST' })).status, 400)
  assert.equal((await (await submit(expected)).json()).status, 'Accepted')
  const reloaded = await (await request(labPath)).json()
  assert.equal(reloaded.attempts, 2)
  assert.equal(reloaded.solved, true)
  assert.equal((await (await request(chapterPath)).json()).challenges[0].solved, true)
  assert.equal((await (await request(coursePath)).json()).challenges[0].solved, true)
  assert.equal((await request(chapterPath + '/complete', { method: 'POST' })).status, 200)
  assert.equal((await (await request(coursePath)).json()).completedChapterCount, 1)
  assert.equal((await (await request(base + '/overview')).json()).activity.at(-1).acceptedChallenges, 1)
  assert.equal((await (await request(labPath, { user: fixture.student })).json()).solved, false)
  assert.equal((await request(chapterPath + '/complete', { method: 'POST', user: fixture.student })).status, 400)
  await request(coursePath + '/enroll', { method: 'DELETE', user: fixture.student })
  assert.equal((await submit(expected, fixture.student)).status, 403)
  assert.equal(fixture.writes.length, 0)
})

test('主场沿用现有队伍与真实比赛的 ID，补上的档案、分页和赛绩可相互导航', async (t) => {
  const { fixture, request } = await environment(t)
  fixture.teams = [
    { id: 1, name: '墨线工作台', locked: true, members: [{ id: fixture.admin, userName: '管理员', captain: true }] },
  ]
  fixture.games = [{ id: 879510, title: '上游比赛', start: 1, end: 2 }]
  const teams = await (await request('/api/team')).json()
  assert.equal(teams.filter((t) => t.name === '墨线工作台').length, 1)
  const team = teams[0]
  assert.equal(team.id, 1)
  assert.equal(team.locked, true)
  assert.equal(team.members.length, 4)
  const specialties = new Set()
  for (const member of team.members.slice(1)) {
    const fact = await (await request('/api/users/' + member.id + '/overview?window=365d')).json()
    assert.equal(fact.dimensions.length, 8)
    assert.equal(fact.trend.length, 365)
    assert.equal(
      fact.trend.reduce((s, p) => s + p.delta, 0),
      fact.metrics.solved
    )
    specialties.add(fact.dimensions.toSorted((a, b) => b.solved - a.solved)[0].id)
    assert.equal((await (await request('/api/users/' + member.id)).json()).publicTeam.id, team.id)
  }
  assert.equal(specialties.size, 3)
  assert.equal((await (await request('/api/users/' + fixture.admin + '/overview?window=365d')).json()).upstream, true)
  assert.deepEqual((await (await request('/api/game?skip=0&count=1')).json()).data, fixture.games)
  const extra = await (await request('/api/game?skip=1&count=1')).json()
  assert.equal(extra.total, 2)
  assert.equal(extra.data.length, 1)
  assert.notEqual(extra.data[0].id, 879510)
  const game = '/api/game/' + extra.data[0].id
  assert.deepEqual((await (await request('/api/game?skip=2&count=1')).json()).data, [])
  const table = await (await request(game + '/scoreboard')).json()
  const row = table.items.find((i) => i.id === team.id)
  assert.equal(row.rank, 2)
  assert.equal(
    row.score,
    row.solvedChallenges.reduce((s, c) => s + c.score, 0)
  )
  assert.equal(row.solvedCount, 3)
  const firsts = Object.values(table.challenges)
    .flat()
    .filter((task) => task.bloods[0].id === row.id)
  assert.deepEqual(
    firsts.map((task) => task.id),
    row.solvedChallenges.filter((solve) => solve.type === 'FirstBlood').map((solve) => solve.id)
  )
  assert.equal(table.divisions.find((d) => d.id === row.divisionId).name, '公开组')
  assert.equal((await (await request(game)).json()).status, 'Accepted')
  assert.equal((await request(game + '/details', { user: fixture.student })).status, 403)
  assert.equal((await (await request('/api/game/879510/scoreboard')).json()).upstream, true)
})
