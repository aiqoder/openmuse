<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { X, Plus, Check, Trash2, Pencil, Download, Eye, EyeOff, ArrowLeft } from 'lucide-vue-next'
import {
  data,
  ui,
  selected,
  sections,
  openChat,
  modal,
  close,
  notify,
  mutate,
  changeModel,
  api,
  askDelete,
  render,
  download,
  time,
  repeatText,
} from './state'
const params = ui.params
const { kind, item } = params
const section = sections[kind]
const type = ui.modal
const title = {
  web: '导入网页',
  profile: '个人设置',
  rename: '管理对话',
  delete: '确认删除',
  models: '模型管理',
  search: '搜索对话',
  model: item ? '编辑模型' : '添加模型',
  edit: (item?.id ? '编辑' : '新建') + (section?.item || ''),
}[type]
const busy = ref(''),
  error = ref(''),
  info = ref(''),
  showKey = ref(false)
const form = ref({
  protocol: 'openai',
  name: '',
  base: 'http://localhost:11434/v1',
  model: '',
  token: '',
  enabled: true,
  title: '',
  content: '',
  steps: [],
  repeat: 'once',
  next: Date.now() + 3600000,
  ...(type === 'profile' ? data.profile : type === 'rename' ? ui.params : item),
})
const date = new Date(form.value.next)
const when = ref(new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16))
const preview = ref(type === 'edit' && kind === 'document' && !!item?.id)
const options = ref([]),
  query = ref(''),
  found = ref([]),
  first = ref(null)
const results = computed(() =>
  query.value.trim() ? data.chats.filter((c) => found.value.includes(c.id)) : data.chats,
)
const presets = [
  ['Ollama', 'http://localhost:11434/v1'],
  ['LM Studio', 'http://localhost:1234/v1'],
  ['OpenAI', 'https://api.openai.com/v1'],
  ['Claude', 'https://api.anthropic.com/v1'],
  ['DeepSeek', 'https://api.deepseek.com/v1'],
]
let timer
watch(query, (q) => {
  clearTimeout(timer)
  if (q.trim())
    timer = setTimeout(async () => {
      try {
        const ids = await api('search', { query: q })
        if (q === query.value) found.value = ids
      } catch (e) {
        error.value = e.message
      }
    }, 180)
})
onMounted(() => first.value?.focus())
function preset(base) {
  const f = form.value
  f.protocol = base.includes('anthropic.com') ? 'anthropic' : 'openai'
  if (f.base === base) return
  Object.assign(f, { base, token: '', model: '', clear: true })
  options.value = []
}
watch(
  () => form.value.base,
  () => {
    options.value = []
    info.value = ''
  },
)
async function act(action) {
  if (busy.value) return
  busy.value = action
  error.value = info.value = ''
  const f = form.value
  try {
    if (type === 'web') {
      const file = await api('web', { url: f.url })
      if (ui.modal === 'web' && ui.params === params) {
        ui.file = file
        close()
        notify('网页已添加到对话，发送前可移除')
      }
      return
    }
    if (action === 'test') {
      await api('test', f)
      info.value = '连接成功，已收到模型回复'
      return
    }
    if (action === 'models') {
      options.value = await api('models', f)
      if (!options.value.length) throw Error('没有可用模型，请手动输入模型 ID')
      if (!f.model) f.model = options.value[0]
      info.value = '已找到 ' + options.value.length + ' 个模型'
      return
    }
    if (type === 'delete') {
      await mutate('delete', { kind, id: item.id })
      if (kind === 'chat' && ui.chat === item.id) await openChat()
      if (kind === 'model') return modal('models')
    } else if (type === 'edit') {
      if (kind === 'schedule') f.next = +new Date(when.value)
      await mutate('save', { kind, data: f })
    } else await mutate(type, f)
    if (ui.params === params) close()
    notify(type === 'delete' ? '已删除' : type === 'model' ? '模型已保存并选用' : '已保存')
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = ''
  }
}
</script>
<template>
  <div class="scrim" @mousedown.self="close">
    <form
      class="dialog"
      :class="{ wide: kind === 'document' && type === 'edit' }"
      role="dialog"
      aria-modal="true"
      :aria-label="title"
      @submit.prevent="act('save')"
    >
      <div class="row dialog-top">
        <button class="icon" type="button" v-if="type === 'model'" @click="modal('models')">
          <ArrowLeft />
        </button>
        <h3>{{ title }}</h3>
        <button type="button" class="icon push" @click="close" title="关闭"><X /></button>
      </div>
      <div class="fields">
        <template v-if="type === 'web'">
          <label
            >公开网页地址<input type="url" ref="first" v-model="form.url" required placeholder="https://…"
          /></label>
          <small>由本机访问该地址，不携带登录信息。仅导入静态文字，最多 8 万字符，会替换当前附件。</small>
        </template>
        <template v-if="type === 'profile'">
          <label>你的名字<input v-model="form.name" required maxlength="40" /></label>
          <label>助手名称<input v-model="form.assistant" required maxlength="40" /></label>
          <label
            >自定义指令<textarea
              rows="6"
              v-model="form.instructions"
              maxlength="4000"
              placeholder="希望助手了解什么，或如何回答你？"
            ></textarea>
          </label>
          <small>指令会在每次请求时发送到所选模型，修改后对后续消息生效。</small>
        </template>
        <template v-if="type === 'models'">
          <p class="muted">
            支持 OpenAI Chat Completions 和 Anthropic Messages 兼容服务。选中的模型也会用于定时任务。
          </p>
          <div class="row model-entry" v-for="m in data.models" :key="m.id">
            <button type="button" class="model-name" @click="changeModel(m.id)">
              <b>{{ m.name }}</b
              ><small>{{ m.model }} · {{ m.base }}</small>
            </button>
            <Check v-if="selected?.id === m.id" class="push" />
            <button type="button" class="icon" title="编辑" @click="modal('model', { item: m })">
              <Pencil />
            </button>
            <button type="button" class="icon" title="删除" @click="askDelete('model', m)"><Trash2 /></button>
          </div>
          <button type="button" class="primary" @click="modal('model')"><Plus />添加模型</button>
        </template>
        <template v-if="type === 'model'">
          <small>选择预设或填写自定义服务地址。</small>
          <div class="row presets">
            <button
              type="button"
              v-for="[name, base] in presets"
              :class="{ chosen: form.base === base }"
              @click="preset(base)"
              :key="name"
            >
              {{ name }}
            </button>
          </div>
          <label
            >接口协议<select v-model="form.protocol">
              <option value="openai">OpenAI Chat Completions</option>
              <option value="anthropic">Anthropic Messages</option>
            </select></label
          >
          <label
            >服务地址 · Base URL<input
              type="url"
              v-model.trim="form.base"
              required
              placeholder="https://example.com/v1"
          /></label>
          <label
            >API Key（可选）
            <div class="key-field">
              <input
                :type="showKey ? 'text' : 'password'"
                autocomplete="off"
                v-model="form.token"
                :placeholder="form.hasKey && !form.clear ? '已保存，留空保留原密钥' : '本地服务可留空'"
              /><button class="icon" type="button" @click="showKey = !showKey">
                <component :is="showKey ? EyeOff : Eye" />
              </button></div
          ></label>
          <label v-if="form.hasKey && !form.token" class="row check"
            ><input type="checkbox" v-model="form.clear" />清除已保存的密钥</label
          >
          <label
            ><span class="row"
              >模型 ID
              <button type="button" class="link push" @click="act('models')" :disabled="!!busy">
                {{ busy === 'models' ? '获取中…' : '获取模型列表' }}
              </button></span
            >
            <input
              required
              v-model.trim="form.model"
              list="model-list"
              placeholder="输入服务端实际模型名称"
            />
            <datalist id="model-list">
              <option v-for="m in options" :key="m">{{ m }}</option>
            </datalist>
            <select
              v-if="options.length"
              aria-label="选择已获取的模型"
              @change="form.model = $event.target.value"
              :value="form.model"
            >
              <option v-for="m in options" :key="m" :value="m">{{ m }}</option>
            </select>
          </label>
          <label
            >显示名称（可选）<input v-model.trim="form.name" placeholder="默认使用模型 ID" maxlength="100"
          /></label>
          <small
            >连接远程服务时，对话、附件、已启用的记忆和进行中的目标会发送到该地址。密钥加密保存在本机。</small
          >
        </template>
        <template v-if="type === 'rename'">
          <label>对话名称<input v-model="form.title" required maxlength="120" /></label>
          <button class="danger-text row" type="button" @click="askDelete('chat', form)">
            <Trash2 :size="16" />删除对话
          </button>
        </template>
        <template v-if="type === 'delete'"
          ><p>删除「{{ item.title || item.name }}」后无法恢复。</p></template
        >
        <template v-if="type === 'search'">
          <input
            ref="first"
            type="search"
            placeholder="搜索对话标题和内容…"
            v-model="query"
            maxlength="200"
          />
          <p v-if="!results.length" class="muted">没有找到对话</p>
          <button
            type="button"
            v-for="c in results"
            class="row search-result"
            :key="c.id"
            @click="openChat(c.id)"
          >
            <span class="truncate">{{ c.title }}</span
            ><small class="push">{{ time(c.updated) }}</small>
          </button>
        </template>
        <template v-if="type === 'edit'">
          <label
            >标题<input required v-model="form.title" maxlength="120" :placeholder="section.item + '名称'"
          /></label>
          <div class="row" v-if="kind === 'document'">
            <button type="button" class="link" @click="preview = !preview">
              {{ preview ? '编辑 Markdown' : '预览' }}
            </button>
            <button type="button" class="link push" @click="download(form.title || '文档', form.content)">
              <Download :size="15" />下载
            </button>
          </div>
          <div class="markdown preview" v-if="preview" v-html="render(form.content)"></div>
          <label v-else
            >{{ kind === 'schedule' ? '执行时发送给模型的指令' : '内容'
            }}<textarea
              :rows="kind === 'document' ? 14 : 4"
              v-model="form.content"
              :required="kind !== 'goal'"
              :maxlength="kind === 'document' ? 250000 : 12000"
              placeholder="输入内容…"
            ></textarea>
          </label>
          <template v-if="kind === 'goal'">
            <div v-for="(step, i) in form.steps" class="row" :key="i">
              <input type="checkbox" v-model="step.done" /><input
                required
                placeholder="输入一个步骤"
                v-model="step.text"
                maxlength="500"
              /><button class="icon" type="button" @click="form.steps.splice(i, 1)"><X /></button>
            </div>
            <button type="button" class="link" @click="form.steps.push({ text: '', done: false })">
              <Plus :size="16" />添加步骤
            </button>
          </template>
          <template v-if="kind === 'schedule'">
            <label>首次或下次执行<input type="datetime-local" v-model="when" required /></label>
            <label
              >重复<select v-model="form.repeat">
                <option v-for="(label, key) in repeatText" :value="key" :key="key">{{ label }}</option>
              </select></label
            >
            <small>运行时使用默认模型「{{ selected?.name || '尚未选择' }}」。请保持本地服务运行。</small>
          </template>
          <label class="row check" v-if="['memory', 'schedule'].includes(kind)"
            ><input type="checkbox" v-model="form.enabled" />启用{{ section.item }}</label
          >
        </template>
      </div>
      <p class="error" role="alert" v-if="error">{{ error }}</p>
      <p class="success" v-if="info">{{ info }}</p>
      <div class="row dialog-actions" v-if="!['models', 'search'].includes(type)">
        <button class="link" type="button" v-if="type === 'model'" :disabled="!!busy" @click="act('test')">
          {{ busy === 'test' ? '测试中…' : '测试连接' }}
        </button>
        <button class="secondary push" type="button" @click="close">取消</button>
        <button class="primary" :class="{ danger: type === 'delete' }" :disabled="!!busy">
          {{
            type === 'web'
              ? busy
                ? '读取中…'
                : '导入网页'
              : type === 'delete'
                ? '确认删除'
                : type === 'model'
                  ? '保存并使用'
                  : '保存'
          }}
        </button>
      </div>
    </form>
  </div>
</template>
