<script setup>
import { ref, onMounted, onErrorCaptured } from 'vue'
import {
  PanelLeft,
  SquarePen,
  Search,
  Settings2,
  ChevronDown,
  Check,
  Plus,
  Settings,
  ChevronRight,
  Ellipsis,
  Boxes,
  Command,
  History,
} from 'lucide-vue-next'
import {
  ui,
  data,
  sections,
  selected,
  go,
  openChat,
  watchServer,
  modal,
  changeModel,
  notify,
  close,
} from './state'
import Chat from './Chat.vue'
import Library from './Library.vue'
import Dialogs from './Dialogs.vue'
const collapsed = ref(localStorage.getItem('sidebar') === 'closed')
const historyOpen = ref(true)
function toggle() {
  if (innerWidth <= 800) ui.mobile = !ui.mobile
  else {
    collapsed.value = !collapsed.value
    localStorage.setItem('sidebar', collapsed.value ? 'closed' : 'open')
  }
}
function keydown(e) {
  if (e.key === 'Escape') close()
  if (ui.modal) return
  if (e.metaKey || e.ctrlKey) {
    if (e.key.toLowerCase() === 'k') {
      e.preventDefault()
      modal('search')
    }
    if (e.key.toLowerCase() === 'o' && e.shiftKey) {
      e.preventDefault()
      openChat()
    }
  }
}
onMounted(() => {
  window.addEventListener('keydown', keydown)
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.popup-area')) ui.menu = ''
  })
  watchServer()
})
onErrorCaptured((e) => {
  notify(e.message || '出现错误，请重试')
  return false
})
</script>
<template>
  <div class="workspace" :class="{ collapsed, mobile: ui.mobile }">
    <div v-if="ui.mobile" class="scrim mobile-only" @click="ui.mobile = false"></div>
    <aside>
      <div class="brand row">
        <button class="row" @click="openChat()"><img width="35" src="/mark.svg" />OpenMuse</button>
        <button class="icon" title="收起侧边栏" @click="toggle"><PanelLeft :size="18" /></button>
      </div>
      <nav>
        <button class="nav new" @click="openChat()">
          <SquarePen />新对话 <Plus class="push" :size="17" />
        </button>
        <button class="nav" @click="modal('search')">
          <Search />搜索对话 <kbd class="push"><Command :size="12" /> K</kbd>
        </button>
        <template v-for="(item, key) in sections" :key="key">
          <button v-if="key !== 'activity'" class="nav" :class="{ active: ui.page === key }" @click="go(key)">
            <component :is="item.icon" />{{ item.label
            }}<small v-if="key === 'goal' && data.goal.length" class="push">{{
              data.goal.filter((g) => !g.done).length
            }}</small>
          </button>
        </template>
      </nav>
      <div class="recent">
        <button class="recent-head row" @click="historyOpen = !historyOpen">
          最近对话 <ChevronDown :size="14" :class="{ turn: !historyOpen }" />
        </button>
        <template v-if="historyOpen">
          <div class="empty-history" v-if="!data.chats.length">暂无对话记录</div>
          <div
            v-for="c in data.chats"
            :key="c.id"
            class="recent-item row"
            :class="{ active: ui.page === 'chat' && ui.chat === c.id }"
          >
            <button class="truncate" @click="openChat(c.id)">
              <i v-if="data.running.includes(c.id)" class="dot"></i>{{ c.title }}
            </button>
            <button class="icon" title="管理对话" @click="modal('rename', c)"><Ellipsis :size="16" /></button>
          </div>
        </template>
      </div>
      <div class="side-footer">
        <button class="nav" @click="modal('models')">
          <Boxes />模型管理<ChevronRight class="push" :size="15" />
        </button>
        <button class="row user" @click="modal('profile')">
          <span class="avatar">{{ data.profile.name.slice(0, 1) }}</span
          ><span class="truncate">{{ data.profile.name }}</span
          ><Settings class="push" :size="18" />
        </button>
      </div>
    </aside>
    <main :class="{ home: ui.page === 'chat' && !ui.chat }">
      <header>
        <button class="icon show-side" @click="toggle" title="展开侧边栏"><PanelLeft /></button>
        <div class="popup-area" v-if="ui.page === 'chat'">
          <button class="model-label row" @click="ui.menu = ui.menu === 'models' ? '' : 'models'">
            <Boxes :size="19" /><span class="truncate">{{ selected?.name || '选择模型' }}</span
            ><ChevronDown :size="15" />
          </button>
          <div v-if="ui.menu === 'models'" class="popup models">
            <small>当前模型</small>
            <button v-for="m in data.models" :key="m.id" @click="changeModel(m.id)">
              <span class="truncate">{{ m.name }}</span
              ><Check v-if="selected?.id === m.id" class="push" />
            </button>
            <button @click="modal('model')"><Plus />添加模型</button>
            <button @click="modal('models')"><Settings2 />模型管理</button>
          </div>
        </div>
        <span v-else class="crumb">{{ sections[ui.page].label }}</span>
        <div class="push row status" :class="{ bad: ui.disconnected }">
          <i class="dot"></i>{{ ui.disconnected ? '服务已断开' : '本地运行' }}
        </div>
        <button
          class="icon activity"
          :class="{ active: ui.page === 'activity' }"
          @click="go('activity')"
          title="活动记录"
        >
          <History /><i v-if="data.running.length" class="dot"></i>
        </button>
      </header>
      <Chat v-if="ui.page === 'chat'" />
      <Library v-else :key="ui.page" />
    </main>
    <Dialogs v-if="ui.modal" :key="ui.modal" />
    <Transition
      ><div class="toast" v-if="ui.toast" role="status">{{ ui.toast }}</div></Transition
    >
  </div>
</template>
