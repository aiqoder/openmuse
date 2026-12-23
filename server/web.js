import { get as request } from 'node:https'
import { lookup } from 'node:dns/promises'
import { BlockList } from 'node:net'
import { check, log, str } from './store.js'

// The reader only accepts public HTTPS pages. Pin each connection to its
// validated address and repeat validation on every redirect.
const blocked = new BlockList()
for (const [address, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
])
  blocked.addSubnet(address, prefix)

function decodeHTML(html) {
  const names = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
  const hidden = ['script', 'style', 'svg', 'noscript', 'template', 'head']
  const out = []
  let skip = ''
  for (const token of html.match(/<[^<>]*>|[^<]+/g) || []) {
    if (token[0] === '<') {
      const tag = token.match(/^<\s*(\/?[\w-]+)/)?.[1]?.toLowerCase()
      if (skip) {
        if (tag === '/' + skip) skip = ''
        continue
      }
      if (hidden.includes(tag)) skip = tag
      if (['br', 'p', 'li', 'h1', 'h2', 'h3', 'div', 'tr'].includes(tag)) out.push('\n')
    } else if (!skip) out.push(token.replace(/\s+/g, ' '))
  }
  return out
    .join('')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (raw, key) => {
      if (key[0] !== '#') return Object.hasOwn(names, key) ? names[key] : raw
      const value = Number(key.slice(1).replace(/^x/i, '0x'))
      return value <= 0x10ffff ? String.fromCodePoint(value) : raw
    })
    .replace(/\n[ \n]+/g, '\n')
    .trim()
}
export async function readPage(link) {
  const signal = AbortSignal.timeout(15000)
  let url = new URL(str(link, 2048))
  for (let i = 0; i <= 4; i++) {
    check(
      url.protocol === 'https:' && !url.port && !url.username && !url.password,
      '只能导入标准 HTTPS 公共网页',
    )
    const { address } = await lookup(url.hostname, { family: 4 })
    check(!blocked.check(address), '不支持访问本地或内网地址')
    const response = await new Promise((resolve, reject) => {
      request(
        url,
        {
          signal,
          agent: false,
          family: 4,
          headers: { 'user-agent': 'OpenMuse/1.0', accept: 'text/html,text/plain' },
          lookup: (_host, _opts, cb) => cb(null, address, 4),
        },
        resolve,
      ).on('error', reject)
    })
    if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
      response.destroy()
      url = new URL(response.headers.location, url)
      continue
    }
    const type = response.headers['content-type'] || ''
    if (response.statusCode !== 200 || !/^text\/(plain|html)\b/i.test(type)) {
      response.destroy()
      check(false, '无法读取此页，仅支持公开 HTML 或纯文本（HTTP ' + response.statusCode + '）')
    }
    const chunks = []
    let size = 0
    for await (const part of response) {
      check((size += part.length) <= 2_000_000, '网页过大，请改为粘贴正文')
      chunks.push(part)
    }
    const raw = new TextDecoder(type.match(/charset=["']?([\w-]+)/i)?.[1] || 'utf-8').decode(
      Buffer.concat(chunks),
    )
    const text = type.startsWith('text/html') ? decodeHTML(raw) : raw.trim()
    check(text, '没有可读取的正文，请手动粘贴网页文字')
    log('导入网页 · ' + url.hostname)
    return { name: url.hostname, text: ('网页来源 ' + url.href + '\n' + text).slice(0, 80000) }
  }
  check(false, '网页重定向次数过多')
}
