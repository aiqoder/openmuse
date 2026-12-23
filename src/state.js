import { reactive, computed, ref } from 'vue'
import MarkdownIt from 'markdown-it'
import {
  Target,
  Clock3,
  FolderOpen,
  Brain,
  Activity,
  CalendarClock,
  NotebookPen,
  FileText,
  Sparkles,
} from 'lucide-vue-next'

export const sections = {
  goal: { label: '我的目标', item: '目标', icon: Target, description: '拆解目标，逐步记录进展' },
  schedule: {
    label: '定时任务',
    item: '定时任务',
    icon: CalendarClock,
    description: '服务运行时，按本机时间调用默认模型。错过多次的任务会在启动后补跑一次。',
  },
  document: {
    label: '作品库',
    item: '作品',
    icon: FolderOpen,
    description: '保存对话中的成果，也可以直接在这里创作',
  },
  memory: {
    label: '记忆',
    item: '记忆',
    icon: Brain,
    description: '启用的记忆和未完成的目标会随每次对话发送到所选模型。',
  },
  activity: { label: '活动记录', icon: Activity, description: '最近 200 条操作和任务动态' },
}
export const tools = [
  { id: '', label: '自动', icon: Sparkles },
  { id: 'goal', label: '规划目标', icon: Target },
  { id: 'schedule', label: '安排任务', icon: Clock3 },
  { id: 'document', label: '创作文档', icon: FileText },
  { id: 'memory', label: '记住偏好', icon: NotebookPen },
]
export const data = reactive({
  profile: { assistant: 'OpenMuse', name: '本地用户' },
  models: [],
  chats: [],
  running: [],
  goal: [],
  memory: [],
  activity: [],
  schedule: [],
  document: [],
})
export const ui = reactive({
  page: 'chat',
  chat: '',
  messages: [],
  mobile: false,
  menu: '',
  modal: '',
  toast: '',
  draft: '',
  file: null,
  mode: '',
  loading: false,
  disconnected: false,
})
export const selected = computed(() => data.models.find((m) => m.id === data.profile.model))
export const current = computed(() => data.chats.find((c) => c.id === ui.chat))
export const running = computed(() => data.running.includes(ui.chat))
export const input = ref(null)
const md = new MarkdownIt({ html: false, breaks: true })
md.disable('image')
md.renderer.rules.link_open = (tokens, i, options, env, self) => {
  const t = tokens[i]
  if (!/^https?:\/\//i.test(t.attrGet('href'))) t.attrSet('href', '#')
  t.attrSet('target', '_blank')
  t.attrSet('rel', 'noopener noreferrer')
  return self.renderToken(tokens, i, options)
}
export const render = (text) => md.render(text || '')
export const time = (n) =>
  new Date(n).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
export const repeatText = { once: '仅一次', daily: '每天', weekly: '每周' }
export const progress = (g) =>
  g.done ? 100 : Math.round((100 * g.steps.filter((s) => s.done).length) / (g.steps.length || 1))
export const clone = (x) => JSON.parse(JSON.stringify(x))
let toastId
export function notify(text) {
  ui.toast = text
  clearTimeout(toastId)
  toastId = setTimeout(() => (ui.toast = ''), 3600)
}
export async function api(path, payload = {}) {
  const res = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (res.status === 413) throw Error('提交内容过长')
  const response = await res.json()
  if (!res.ok) throw Error(response.error || '操作失败')
  return response
}
let version = 0,
  chatVersion = 0
export async function refresh() {
  const seq = ++version
  try {
    const state = await api('state')
    if (seq === version) {
      const scheduled = state.schedule.find(
        (task) =>
          task.lastRun && data.schedule.some((old) => old.id === task.id && old.lastRun !== task.lastRun),
      )
      if (scheduled) notify((scheduled.error ? '任务启动失败 · ' : '已启动定时任务 · ') + scheduled.title)
      Object.assign(data, state)
      ui.disconnected = false
    }
  } catch {
    ui.disconnected = true
  }
}
export async function loadChat() {
  if (!ui.chat) return
  const seq = ++chatVersion,
    id = ui.chat
  const response = await api('history', { id })
  if (seq === chatVersion && id === ui.chat) {
    ui.messages = response.messages
    if (!response.running && data.running.includes(id)) await refresh()
  }
}
export async function watchServer() {
  let lastRefresh = 0
  for (;;) {
    if (Date.now() - lastRefresh > 4500) {
      await refresh()
      lastRefresh = Date.now()
    }
    if (running.value || ui.messages.at(-1)?.status === 'running')
      await loadChat().catch(() => (ui.disconnected = true))
    await new Promise((resolve) => setTimeout(resolve, running.value ? 350 : 1000))
  }
}
export function close() {
  ui.menu = ui.modal = ''
  ui.mobile = false
}
export function go(page) {
  close()
  ui.page = page
}
const drafts = new Map()
export async function openChat(id = '') {
  go('chat')
  if (ui.chat !== id) {
    drafts.set(ui.chat, { draft: ui.draft, mode: ui.mode, file: ui.file })
    Object.assign(ui, drafts.get(id) || { draft: '', mode: '', file: null })
    ui.chat = id
    ui.messages = []
  }
  if (id) await loadChat()
  else input.value?.focus()
}
export function modal(name, props = {}) {
  close()
  ui.params = clone(props)
  ui.modal = name
}
export async function mutate(path, body) {
  const res = await api(path, body)
  await refresh()
  return res
}
export async function edit(kind, item) {
  if (kind === 'document' && item?.id) item = await api('document', { id: item.id })
  modal('edit', { kind, item: item || {} })
}
export function askDelete(kind, item) {
  modal('delete', { kind, item })
}
export async function changeModel(id) {
  close()
  await mutate('select', { id })
}
export async function send() {
  if (ui.loading || running.value || !ui.draft.trim()) return
  if (!selected.value) {
    modal('model')
    return
  }
  ui.loading = true
  const origin = ui.chat
  try {
    const { chat } = await api('send', {
      text: ui.draft,
      chat: origin,
      file: ui.file,
      mode: ui.mode,
      model: selected.value.id,
    })
    drafts.delete(origin)
    if (ui.chat === origin) {
      Object.assign(ui, { chat, draft: '', file: null, mode: '' })
      data.running.push(chat)
      await loadChat()
    }
    await refresh()
  } finally {
    ui.loading = false
  }
}
export function download(title, text) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }))
  a.download = title.replace(/[/\\:*?"<>|]/g, '_') + '.md'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
