// 本地预览默认从仓库种子启动。外部后端或旧版演示模块需显式指定。
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { backendOrigin } from '../server/routes.mjs'
import { createSeedGateway } from './demo-seed.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const host = '127.0.0.1'
const port = Number(process.env.PORT || 5189)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT 必须是 1 至 65535 之间的整数。')

let sidecar
async function listen(server) {
  server.listen(0, host)
  await once(server, 'listening')
  return 'http://' + host + ':' + server.address().port
}
async function upstreamOrigin() {
  if (!process.env.YINYU_DEMO_BACKEND_URL && !process.env.YINYU_DEMO_DIR) {
    const { createDemoApi, demoAccount } = await import('./demo-api.mjs')
    sidecar = createServer(createDemoApi())
    console.log('使用仓库内置演示数据。演示账户 ' + demoAccount.userName + '，密码见 scripts/demo-api.mjs。')
    return listen(sidecar)
  }
  if (!process.env.YINYU_DEMO_BACKEND_URL && process.env.YINYU_DEMO_DIR) {
    const demoFile = resolve(process.env.YINYU_DEMO_DIR, 'api.mjs')
    if (!existsSync(demoFile)) throw new Error('演示目录中找不到 api.mjs：' + demoFile)
    const { createDemoApi } = await import(pathToFileURL(demoFile).href)
    sidecar = createServer(createDemoApi())
    return listen(sidecar)
  }
  const origin = backendOrigin(process.env.YINYU_DEMO_BACKEND_URL)
  if (!['127.0.0.1', '[::1]', 'localhost'].includes(new URL(origin).hostname))
    throw new Error('演示 API 必须使用本机回环地址。')
  try {
    const probe = await fetch(origin + '/api/config', { signal: AbortSignal.timeout(4000), redirect: 'manual' })
    if (!probe.ok) throw new Error(String(probe.status))
    await probe.arrayBuffer()
  } catch {
    throw new Error(
      '演示 API 无法访问 ' + origin + '/api/config，请先启动本地后端，或设置 YINYU_DEMO_BACKEND_URL / YINYU_DEMO_DIR。'
    )
  }
  return origin
}
const target = await upstreamOrigin()
const gateway = createSeedGateway(target)
const api = createServer(gateway.request)
api.on('upgrade', gateway.upgrade)
const backendUrl = await listen(api)
console.log('本地演示种子已启用，上游 ' + target + '，预览 http://' + host + ':' + port)
const vite = spawn(
  process.execPath,
  [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--host', host, '--port', String(port), '--strictPort'],
  { cwd: root, env: { ...process.env, BACKEND_URL: backendUrl }, stdio: 'inherit' }
)

let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true
  if (vite.exitCode === null) vite.kill()
  for (const server of [api, sidecar].filter(Boolean)) {
    server.close()
    server.closeAllConnections()
  }
  process.exitCode = code
}
vite.on('exit', (code) => stop(code ?? 0))
vite.on('error', (error) => {
  console.error('Vite 启动失败：' + error.message)
  stop(1)
})
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => stop())
