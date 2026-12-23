import { check, str, encrypt, decrypt, get } from './store.js'

export function config(input, discover = false) {
  const old = get('model', input.id)
  if (input.id) check(old, '模型不存在')
  let url
  try {
    url = new URL(str(input.base, 1000))
  } catch {
    check(false, '请输入完整服务地址，如 http://localhost:11434/v1')
  }
  check(
    ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash,
    '服务地址应为 HTTP(S)，不能含凭据或查询参数',
  )
  const protocol = input.protocol === 'anthropic' ? 'anthropic' : 'openai'
  const base = url.href
    .replace(/\/+$/, '')
    .replace(protocol === 'anthropic' ? /\/messages$/ : /\/chat\/completions$/, '')
  const model = str(input.model || '', 200, !discover)
  const token = str(input.token || '', 8192, false)
  // A saved credential must never follow a changed endpoint.
  if (old?.secret && old.base !== base && !token && !input.clear)
    check(false, '服务地址已改变，请重新输入密钥或勾选清除密钥')
  return {
    id: old?.id,
    protocol,
    name: str(input.name || model.slice(0, 100) || '模型', 100),
    model,
    base,
    secret: token ? encrypt(token) : input.clear ? '' : old?.secret || '',
  }
}
export const publicModel = ({ secret, ...m }) => ({ ...m, hasKey: !!secret })
async function request(m, route, body, signal) {
  const headers = { 'Content-Type': 'application/json' }
  if (m.protocol === 'anthropic') {
    headers['anthropic-version'] = '2023-06-01'
    if (m.secret) headers['x-api-key'] = decrypt(m.secret)
  } else if (m.secret) headers.Authorization = 'Bearer ' + decrypt(m.secret)
  let res
  try {
    res = await fetch(m.base + route, {
      method: body ? 'POST' : 'GET',
      headers,
      redirect: 'error',
      signal,
      body: body && JSON.stringify(body),
    })
  } catch (e) {
    if (signal.aborted) throw signal.reason
    throw Error('无法连接模型服务，请检查地址和服务状态。' + (e.cause?.code || ''))
  }
  if (!res.ok) {
    const msg = {
      401: '密钥无效',
      403: '没有访问权限',
      404: '找不到模型或接口',
      429: '请求过于频繁或配额不足',
    }[res.status]
    const detail = await res.json().catch(() => null)
    const reason = String(msg || detail?.error?.message || '请检查模型与参数').slice(0, 200)
    throw Error(
      '模型服务返回 ' + res.status + '，' + (m.secret ? reason.replaceAll(decrypt(m.secret), '***') : reason),
    )
  }
  return res
}
export async function discover(input) {
  const res = await request(config(input, true), '/models', null, AbortSignal.timeout(15000))
  const { data } = await res.json()
  check(Array.isArray(data), '服务未返回模型列表，请手动填写模型 ID')
  return data.map((v) => v.id).filter((x) => typeof x === 'string')
}

export async function complete(model, messages, onPart, signal) {
  const anthropic = model.protocol === 'anthropic'
  const body = { model: model.model, messages, stream: true }
  if (anthropic) {
    body.max_tokens = 4096
    body.system = messages.find((m) => m.role === 'system')?.content
    body.messages = messages.filter((m) => m.role !== 'system')
  }
  const res = await request(model, anthropic ? '/messages' : '/chat/completions', body, signal)
  if (res.headers.get('content-type')?.includes('application/json')) {
    const json = await res.json()
    const text = anthropic ? json.content?.map((x) => x.text).join('') : json.choices?.[0]?.message?.content
    if (typeof text === 'string') onPart(text)
    return
  }
  let pending = ''
  const decoder = new TextDecoder()
  for await (const bytes of res.body) {
    pending += decoder.decode(bytes, { stream: true })
    const lines = pending.split(/\r?\n/)
    pending = lines.pop()
    for (const line of lines) if (consume(line)) return
  }
  consume(pending + decoder.decode())
  function consume(line) {
    if (!line.startsWith('data:')) return
    const raw = line.slice(5).trim()
    if (raw === '[DONE]') return true
    if (!raw) return
    const item = JSON.parse(raw)
    if (item.error) throw Error('模型流中断，请检查服务日志')
    if (item.type === 'message_stop') return true
    const text = anthropic ? item.delta?.text : item.choices?.[0]?.delta?.content
    if (typeof text === 'string') onPart(text)
  }
}
