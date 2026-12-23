import { readPage } from './web.js'
import { list, get, put, remove, profile, check, str, history, log, all } from './store.js'
import { jobs, decide, save, start, runTask } from './agent.js'
import { config, publicModel, discover, complete } from './models.js'

function state() {
  return {
    profile: profile(),
    models: list('model').map(publicModel),
    chats: list('chat'),
    goal: list('goal'),
    schedule: list('schedule'),
    memory: list('memory'),
    document: list('document').map(({ content, ...doc }) => doc),
    activity: list('activity'),
    running: [...jobs.keys()],
  }
}
export async function api(path, b) {
  switch (path) {
    case 'web':
      return readPage(b.url)
    case 'state':
      return state()
    case 'history':
      return { messages: history(str(b.id)), running: jobs.has(b.id) }
    case 'document':
      return get('document', str(b.id)) || null
    case 'search': {
      const term = str(b.query, 200).toLowerCase()
      return all(
        `SELECT id FROM objects WHERE kind='chat' AND
        (instr(lower(json_extract(data,'$.title')),?) OR id IN
          (SELECT chat FROM messages WHERE instr(lower(content),?))) ORDER BY updated DESC LIMIT 100`,
        term,
        term,
      ).map((x) => x.id)
    }
    case 'profile': {
      put('profile', {
        ...profile(),
        name: str(b.name, 40),
        assistant: str(b.assistant, 40),
        instructions: str(b.instructions, 4000, false),
      })
      log('更新个人设置')
      break
    }
    case 'models':
      return discover(b)
    case 'test': {
      let answer = ''
      await complete(
        config(b),
        [{ role: 'user', content: 'Reply only with OK' }],
        (s) => (answer += s),
        AbortSignal.timeout(60000),
      )
      check(answer.trim(), '没有收到模型回复')
      return { ok: true }
    }
    case 'model': {
      const model = config(b)
      const key = put('model', model)
      put('profile', { ...profile(), model: key })
      log('配置模型 · ' + model.name)
      break
    }
    case 'select': {
      check(get('model', str(b.id)))
      put('profile', { ...profile(), model: b.id })
      break
    }
    case 'save':
      return { id: save(str(b.kind), b.data) }
    case 'rename': {
      const chat = get('chat', str(b.id))
      check(chat)
      put('chat', { ...chat, title: str(b.title, 120) })
      break
    }
    case 'delete': {
      check(['goal', 'document', 'schedule', 'memory', 'chat', 'model'].includes(b.kind))
      const old = get(b.kind, str(b.id))
      check(old, '记录不存在')
      check(!jobs.has(b.id), '请先停止生成')
      remove(b.kind, b.id)
      if (b.kind === 'model' && profile().model === b.id)
        put('profile', { ...profile(), model: list('model')[0]?.id || '' })
      if (b.kind !== 'chat') log('删除 · ' + (old.title || old.name))
      else clearChatActivity(b.id)
      break
    }
    case 'send':
      return { chat: start({ chat: b.chat, text: b.text, mode: b.mode, file: b.file, model: b.model }) }
    case 'stop':
      jobs.get(str(b.chat))?.abort()
      break
    case 'run':
      return runTask(get('schedule', str(b.id)))
    case 'decide':
      decide(str(b.message), b.approve === true)
      break
    default:
      check(false, '未知操作')
  }
  return { ok: true }
}
function clearChatActivity(chat) {
  for (const item of list('activity')) if (item.chat === chat) remove('activity', item.id)
}
