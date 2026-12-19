import { createProxyMiddleware } from 'http-proxy-middleware'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { notices } from './demo-seed-content.mjs'
import { createTeamSeeds } from './demo-seed-teams.mjs'
import { createTrainingSeeds } from './demo-seed-training.mjs'

const json = (value, status = 200) => Response.json(value, { status })
const fail = (status, title) => json({ title }, status)
const seedPaths = /^\/api\/(?:posts|team|(?:admin\/)?training\/courses)(?:\/|$)/

function createPostSeeds() {
  const start = Date.now()
  return async ({ url, method, read }) => {
    if (method !== 'GET' || !/^\/api\/posts(?:\/|$)/.test(url.pathname)) return null
    const upstream = await read('/api/posts')
    if (!upstream.ok) return upstream
    const real = await upstream.json()
    if (!Array.isArray(real)) return fail(502, '公告目录格式异常。')
    const needed = Math.max(0, 3 - real.filter((row) => /\p{Script=Han}/u.test(row.title || '')).length)
    if (!needed) return null
    const ids = new Set(real.map((row) => row.id))
    const seeded = notices.slice(0, needed).map((notice, i) => {
      let id = notice.id
      while (ids.has(id)) id = (parseInt(id, 16) + 16).toString(16)
      ids.add(id)
      return { ...notice, id, authorName: '研习编辑部', isPinned: !!notice.isPinned, time: start - (i + 1) * 86400000 }
    })
    const parts = url.pathname.split('/').filter(Boolean)
    if (parts.length === 2 || parts[2] === 'latest') {
      let originals = real
      if (parts[2] === 'latest') {
        const latest = await read('/api/posts/latest')
        if (!latest.ok && latest.status !== 404) return latest
        if (latest.ok) originals = await latest.json()
      }
      return json(
        [...seeded.map(({ content, ...summary }) => summary), ...originals].sort(
          (a, b) => Number(b.isPinned) - Number(a.isPinned) || b.time - a.time
        )
      )
    }
    const row = seeded.find((n) => n.id === parts[2])
    return row ? json(row) : null
  }
}

async function deliver(res, message) {
  res.statusCode = message.status
  for (const [key, value] of message.headers) {
    // fetch decodes compressed responses; node will frame the returned bytes.
    if (!['content-length', 'content-encoding', 'transfer-encoding', 'connection', 'set-cookie'].includes(key))
      res.setHeader(key, value)
  }
  const cookies = message.headers.getSetCookie()
  if (cookies.length) res.setHeader('set-cookie', cookies)
  res.setHeader('cache-control', 'private, no-store')
  if (message.body) await pipeline(Readable.fromWeb(message.body), res)
  else res.end()
}

// All original endpoints stay on the same origin, including uploads, cookies and SignalR upgrades.
export function createSeedGateway(target) {
  const training = createTrainingSeeds(),
    teams = createTeamSeeds(),
    posts = createPostSeeds()
  const proxy = createProxyMiddleware({
    target,
    ws: false,
    changeOrigin: false,
    cookieDomainRewrite: '',
    on: {
      error: (_error, _request, res) => {
        if ('writeHead' in res && !res.headersSent) {
          res.writeHead(502, { 'content-type': 'application/json' })
          res.end(JSON.stringify({ title: '演示上游连接失败。' }))
        } else res.destroy()
      },
    },
  })
  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost')
    const dossierRead =
      req.method === 'GET' &&
      /^\/api\/(?:game(?:\/\d+(?:\/(?:scoreboard|notices|details))?)?|users\/[^/]+(?:\/(?:overview|activity|history))?)\/?$/.test(
        url.pathname
      )
    if (!seedPaths.test(url.pathname) && !dossierRead) return proxy(req, res, () => res.writeHead(404).end())
    let rawBody
    const buffer = async (limit) => {
      if (!rawBody) {
        const chunks = []
        let size = 0
        for await (const chunk of req) {
          size += chunk.length
          if (size > limit) throw Object.assign(new Error('请求数据过大。'), { status: 413 })
          chunks.push(chunk)
        }
        rawBody = Buffer.concat(chunks)
      }
      return rawBody
    }
    const form = async () =>
      new Response(await buffer(4 * 1024 * 1024), {
        headers: { 'content-type': req.headers['content-type'] },
      }).formData()
    const body = async () => {
      const bytes = await buffer(1024 * 1024)
      try {
        return JSON.parse(bytes.toString() || '{}')
      } catch {
        throw Object.assign(new Error('无效的 JSON。'), { status: 400 })
      }
    }
    const headers = new Headers()
    for (const key of ['cookie', 'authorization', 'accept-language', 'user-agent'])
      if (req.headers[key]) headers.set(key, req.headers[key])
    const read = (path) =>
      fetch(new URL(path, target), { headers, redirect: 'manual', signal: AbortSignal.timeout(20000) })
    let profile = null
    if (!url.pathname.startsWith('/api/posts')) {
      const current = await read('/api/account/profile')
      if (current.ok) profile = await current.json()
      else if (![401, 403].includes(current.status)) return deliver(res, current)
      else if (current.status === 403) return deliver(res, current)
      if (profile?.role === 'Banned') return deliver(res, fail(403, '账户不可用。'))
    }
    const context = { url, method: req.method, profile, read, json, body, form }
    const result = url.pathname.startsWith('/api/posts')
      ? await posts(context)
      : dossierRead || /^\/api\/team(?:\/|$)/.test(url.pathname)
        ? await teams(context)
        : await training(context)
    if (result) return deliver(res, result)
    if (rawBody) {
      // A non-demo invite may match the same route. Replay the exact body after inspecting the code.
      const forwardedHeaders = new Headers()
      for (const [k, v] of Object.entries(req.headers)) {
        if (v && !['host', 'connection', 'content-length', 'transfer-encoding', 'accept-encoding'].includes(k))
          forwardedHeaders.set(k, Array.isArray(v) ? v.join(', ') : v)
      }
      const upstream = await fetch(new URL(url.pathname + url.search, target), {
        method: req.method,
        headers: forwardedHeaders,
        body: rawBody,
        redirect: 'manual',
      })
      return deliver(res, upstream)
    }
    return proxy(req, res, () => res.writeHead(404).end())
  }
  return {
    request(req, res) {
      handle(req, res).catch((error) => {
        if (res.headersSent) return res.destroy()
        const status = error.status || 502
        void deliver(
          res,
          fail(status, status === 502 ? '读取演示上游失败，请检查本地 API 是否运行。' : error.message)
        ).catch(() => res.destroy())
      })
    },
    upgrade: proxy.upgrade,
  }
}
