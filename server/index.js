import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { api } from './api.js'
import { tick } from './agent.js'

const port = Number(process.env.PORT || 3210)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}
const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
  )
  const { host, origin } = req.headers
  if (!['127.0.0.1:' + port, 'localhost:' + port].includes(host) || (origin && origin !== 'http://' + host)) {
    res.writeHead(403).end()
    return
  }
  const path = req.url.split('?')[0]
  if (path.startsWith('/api/')) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    if (req.method !== 'POST' || req.headers['content-type']?.split(';')[0] !== 'application/json') {
      res.writeHead(405).end()
      return
    }
    try {
      const chunks = []
      let size = 0
      for await (const part of req) {
        if ((size += part.length) > 1500000) {
          res.writeHead(413).end()
          return
        }
        chunks.push(part)
      }
      const data = JSON.parse(Buffer.concat(chunks).toString() || '{}')
      const result = await api(path.slice(5), data)
      res.end(JSON.stringify(result))
    } catch (e) {
      const status = e.status || (e instanceof SyntaxError ? 400 : 500)
      res
        .writeHead(status)
        .end(JSON.stringify({ error: e instanceof SyntaxError ? '请求或模型响应格式有误' : e.message }))
    }
    return
  }
  if (req.method === 'GET' && /^\/[a-zA-Z0-9_.\/-]*$/.test(path) && !path.includes('..')) {
    try {
      const target = path === '/' ? '/index.html' : path
      const bytes = await readFile(new URL('../dist' + target, import.meta.url))
      res.setHeader('Content-Type', types[extname(target)] || 'application/octet-stream')
      res.end(bytes)
      return
    } catch {}
  }
  res.writeHead(404).end('Not found')
})
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') console.error('端口 ' + port + ' 已占用，可通过 PORT 指定其他端口。')
  else console.error('启动失败：' + error.message)
  process.exitCode = 1
})
server.listen(port, '127.0.0.1', () => {
  console.log('OpenMuse   http://127.0.0.1:' + port)
  if (process.platform === 'darwin' && process.argv.includes('--open')) {
    spawn('/usr/bin/open', ['http://127.0.0.1:' + port], { stdio: 'ignore' }).on('error', () => {})
  }
  setInterval(tick, 10000).unref()
  tick()
})
