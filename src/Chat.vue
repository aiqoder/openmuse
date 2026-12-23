<script setup>
import { ref, computed, nextTick, watch, onMounted, onUnmounted } from 'vue'
import {
  Plus,
  Mic,
  ArrowUp,
  ArrowUpRight,
  Square,
  SlidersHorizontal,
  RefreshCw,
  Sparkles,
  X,
  FileText,
  Check,
  Copy,
  Download,
  BookmarkPlus,
  ChevronDown,
  Ellipsis,
  RotateCcw,
  Globe,
} from 'lucide-vue-next'
import Postcard from './Postcard.vue'
import {
  ui,
  data,
  current,
  running,
  input,
  tools,
  sections,
  notify,
  send,
  mutate,
  loadChat,
  render,
  edit,
  modal,
  download,
  time,
  repeatText,
} from './state'
const group = ref(0)
const ideas = [
  [
    [
      'coast',
      '旅行规划',
      '设计一场周末旅行',
      '帮我规划一次周末两天一夜的短途旅行。先询问我的出发地、预算和喜好，再给出路线和预算清单。',
    ],
    [
      'write',
      '写作助手',
      '起草一封工作邮件',
      '请帮我起草一封简洁得体的工作邮件，先向我了解收件人和沟通目的。',
    ],
    [
      'health',
      '健康生活',
      '制定一周运动计划',
      '根据我的作息、运动基础和可用设备，为我制定一周运动计划，先了解我的情况。',
    ],
    [
      'space',
      '探索新知',
      '读懂一个科学概念',
      '用日常生活中的例子帮我理解一个有趣的天文学概念，最后用一道小题检验我的理解。',
    ],
  ],
  [
    ['space', '头脑风暴', '寻找创意灵感', '帮我发散出五个小而有趣的创意项目。先问我喜欢的方向。'],
    ['health', '习惯养成', '建立晨间好习惯', '帮我设定一个容易坚持的晨间习惯目标，并拆解成一周的具体步骤。'],
    ['coast', '出行清单', '整理出发前的行李', '根据目的地、旅行时间和出行方式，帮我列一份可勾选的行李清单。'],
    ['write', '工作复盘', '梳理本周工作成果', '引导我复盘本周工作。请逐个提问，最后输出一份结构清晰的周报。'],
  ],
  [
    ['write', '高效学习', '搭建学习路线', '请根据我的目标和时间，设计一条从入门到实践的学习路线。'],
    ['coast', '语言练习', '模拟海外旅行对话', '扮演酒店前台和我练习英语口语，每次只说一句，并帮我纠正表达。'],
    [
      'space',
      '睡前故事',
      '创造奇妙的宇宙',
      '写一篇关于月球邮递员的睡前故事，温暖治愈，有一个意料之外的结尾。',
    ],
    ['health', '时间管理', '优化每日作息', '请先向我了解每天的时间安排和困扰，然后给出更合理的时间表。'],
  ],
]
const tool = computed(() => tools.find((t) => t.id === ui.mode) || tools[0])
const filePicker = ref(null),
  scroller = ref(null),
  recording = ref(false)
let speech
function listen() {
  if (recording.value) {
    speech.stop()
    return
  }
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!Recognition) {
    notify('此浏览器不支持语音输入')
    return
  }
  if (!localStorage.getItem('voice-ok')) {
    if (!confirm('语音由浏览器识别，可能会发送到浏览器厂商。继续使用语音输入？')) return
    localStorage.setItem('voice-ok', '1')
  }
  speech = new Recognition()
  speech.lang = 'zh-CN'
  speech.onresult = (e) => {
    ui.draft += e.results[0][0].transcript
  }
  speech.onerror = () => notify('未识别到语音，请检查麦克风权限和网络')
  speech.onend = () => (recording.value = false)
  speech.start()
  recording.value = true
}
onUnmounted(() => speech?.abort())
function pickFile() {
  ui.menu = ''
  filePicker.value.click()
}
function useTool(mode, draft = ui.draft) {
  ui.menu = ''
  ui.mode = mode
  ui.draft = draft
  input.value.focus()
}
async function attach(e) {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  if (file.size > 320000) {
    notify('请选用 8 万字以内的文本文件')
    return
  }
  const text = await file.text()
  if (text.includes('\0') || !text.trim() || text.length > 80000) {
    notify('请选择非空文本，最多 8 万字符')
    return
  }
  ui.file = { name: file.name, text }
  input.value.focus()
}
function resize() {
  if (!input.value) return
  input.value.style.height = 'auto'
  input.value.style.height = input.value.scrollHeight + 'px'
}
watch(
  () => ui.draft,
  () => nextTick(resize),
)
function bottom() {
  const el = scroller.value
  if (el) el.scrollTop = el.scrollHeight
}
onMounted(() => {
  resize()
  bottom()
})
watch(
  () => ui.messages,
  (_, prev) => {
    const el = scroller.value
    if (
      !el ||
      !prev.length ||
      el.scrollHeight - el.clientHeight - el.scrollTop < 140 ||
      prev.length !== ui.messages.length
    )
      nextTick(bottom)
  },
)
async function decide(m, approve) {
  await mutate('decide', { message: m.id, approve })
  await loadChat()
  notify(approve ? '已保存到' + sections[m.action.kind].label : '已拒绝')
}
function retry(i) {
  const last = ui.messages[i - 1]
  if (last) {
    ui.draft = last.content
    ui.file = last.file
    ui.mode = last.mode || ''
    input.value.focus()
  }
}
async function copy(text) {
  await navigator.clipboard.writeText(text)
  notify('已复制')
}
</script>
<template>
  <div class="chat-layout" :class="{ welcome: !ui.chat }">
    <div class="thread" ref="scroller" v-if="ui.chat">
      <div class="column">
        <div class="thread-title row">
          <span class="truncate">{{ current?.title }}</span
          ><button v-if="current" class="icon" title="管理对话" @click="modal('rename', current)">
            <Ellipsis />
          </button>
        </div>
        <article v-for="(m, i) in ui.messages" :key="m.id" :class="m.role">
          <template v-if="m.role === 'user'">
            <div class="bubble">
              <small v-if="m.file" class="row"><FileText />{{ m.file.name }}</small
              >{{ m.content }}
            </div>
          </template>
          <template v-else>
            <div class="message-name row">
              <img src="/muse.svg" alt="" width="46" />{{ data.profile.assistant
              }}<small>{{ m.model }}</small>
            </div>
            <div class="markdown" v-html="render(m.content)"></div>
            <div v-if="m.action" class="approval">
              <div class="row">
                <component :is="sections[m.action.kind].icon" />{{ sections[m.action.kind].item }} ·
                {{ m.action.data.title }}
              </div>
              <div class="markdown" v-html="render(m.action.data.content)"></div>
              <p v-if="m.action.kind === 'schedule'">
                {{ repeatText[m.action.data.repeat] }} · {{ time(m.action.data.next) }}
              </p>
              <p v-for="s in m.action.data.steps" :key="s.text">○ {{ s.text }}</p>
              <div class="row" v-if="m.action.state === 'pending'">
                <button class="primary" @click="decide(m, true)">批准并保存</button>
                <button class="secondary" @click="decide(m, false)">拒绝</button>
              </div>
              <small v-else>{{ m.action.state === 'approved' ? '已批准' : '已拒绝' }}</small>
            </div>
            <p class="error" v-if="m.error">
              {{ m.error }} <button class="link" @click="modal('models')">检查模型设置</button>
            </p>
            <small v-if="m.status === 'stopped'">已停止生成</small>
            <span v-if="m.status === 'running'" class="typing">正在生成…</span>
            <div class="message-actions row" v-else>
              <template v-if="m.content">
                <button title="复制" @click="copy(m.content)"><Copy /></button>
                <button
                  title="存为作品"
                  @click="edit('document', { title: current?.title, content: m.content })"
                >
                  <BookmarkPlus />
                </button>
                <button title="下载 Markdown" @click="download(current?.title || 'OpenMuse', m.content)">
                  <Download />
                </button>
              </template>
              <button title="重新编辑提问" @click="retry(i)"><RotateCcw /></button>
            </div>
          </template>
        </article>
      </div>
    </div>
    <div v-else class="hero">
      <img src="/muse.svg" width="190" alt="" />
      <h1>
        你好，我是 <span>{{ data.profile.assistant }}</span>
      </h1>
      <p>今天想让我帮你做点什么？</p>
    </div>
    <div class="composer column">
      <div class="file row" v-if="ui.file">
        <FileText />{{ ui.file.name }} <button @click="ui.file = null"><X :size="16" /></button>
      </div>
      <textarea
        ref="input"
        placeholder="发送消息或描述一项任务…"
        rows="1"
        v-model="ui.draft"
        maxlength="32000"
        @keydown.enter="
          (e) => {
            if (!e.shiftKey && !e.isComposing) {
              e.preventDefault()
              send()
            }
          }
        "
      ></textarea>
      <div class="row toolbar">
        <input
          hidden
          ref="filePicker"
          type="file"
          accept=".txt,.md,.csv,.json,.js,.ts,.py,.log,.html,.xml,.yaml,.yml,.css"
          @change="attach"
        />
        <div class="popup-area">
          <button class="circle" title="添加附件" @click="ui.menu = ui.menu === 'add' ? '' : 'add'">
            <Plus :size="21" />
          </button>
          <div v-if="ui.menu === 'add'" class="popup above">
            <button @click="pickFile"><FileText />添加文本文件</button>
            <button @click="modal('web')"><Globe />导入网页</button>
          </div>
        </div>
        <div class="popup-area">
          <button
            class="tool row"
            :class="{ chosen: ui.mode }"
            @click="ui.menu = ui.menu === 'tools' ? '' : 'tools'"
          >
            <component :is="ui.mode ? tool.icon : SlidersHorizontal" :size="17" />{{
              ui.mode ? tool.label : '工具'
            }}<ChevronDown :size="13" />
          </button>
          <div v-if="ui.menu === 'tools'" class="popup above">
            <small>指定助手的任务</small>
            <button v-for="t in tools" :key="t.id" @click="useTool(t.id)">
              <component :is="t.icon" />{{ t.label }}<Check v-if="ui.mode === t.id" class="push" />
            </button>
          </div>
        </div>
        <button class="push icon" :class="{ recording }" title="语音输入" @click="listen">
          <Mic :size="21" />
        </button>
        <button
          v-if="running"
          class="send"
          title="停止生成"
          @click="mutate('stop', { chat: ui.chat }).then(loadChat)"
        >
          <Square fill="currentColor" :size="15" />
        </button>
        <button
          v-else
          class="send"
          :disabled="ui.loading"
          title="发送"
          @click="ui.draft.trim() ? send() : input.focus()"
        >
          <ArrowUp :size="23" stroke-width="2.2" />
        </button>
      </div>
    </div>
    <section v-if="!ui.chat" class="ideas column">
      <div class="row ideas-head">
        <Sparkles :size="17" />灵感推荐<button class="push row" @click="group = (group + 1) % ideas.length">
          <RefreshCw :size="14" />换一批
        </button>
      </div>
      <div class="cards">
        <button
          v-for="card in ideas[group]"
          :key="card[1]"
          class="card"
          :class="card[0]"
          @click="useTool('', card[3])"
        >
          <b>{{ card[1] }}</b
          ><span>{{ card[2] }}</span
          ><ArrowUpRight class="jump" :size="16" />
          <Postcard :art="card[0]" />
        </button>
      </div>
    </section>
    <footer>AI 生成的内容可能不准确，请核实重要信息</footer>
  </div>
</template>
