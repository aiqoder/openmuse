<script setup>
import { computed } from 'vue'
import { Plus, Trash2, Pencil, Play, Check, FileText } from 'lucide-vue-next'
import {
  ui,
  data,
  sections,
  edit,
  askDelete,
  time,
  progress,
  mutate,
  openChat,
  clone,
  notify,
  repeatText,
} from './state'
const kind = ui.page
const section = sections[kind]
const items = computed(() => data[kind])
async function patch(item, index) {
  const next = clone(item)
  if (kind === 'goal') {
    if (next.steps.length) next.steps[index].done = !next.steps[index].done
    else next.done = !next.done
  } else next.enabled = !next.enabled
  await mutate('save', { kind, data: next })
}
async function run(item) {
  const result = await mutate('run', { id: item.id })
  if (result.error) return notify(result.error)
  openChat(result.chat)
}
</script>
<template>
  <div class="library">
    <div class="column">
      <div class="row">
        <h2>{{ section.label }}</h2>
        <button class="primary push" v-if="section.item" @click="edit(kind)">
          <Plus />新建{{ section.item }}
        </button>
      </div>
      <p class="muted">{{ section.description }}</p>
      <div class="blank" v-if="!items.length">
        <component :is="section.icon" :size="36" />
        <p>暂无{{ section.item || section.label }}</p>
        <button class="link" v-if="section.item" @click="edit(kind)">创建第一个{{ section.item }}</button>
      </div>
      <template v-for="item in items" :key="item.id">
        <div v-if="kind === 'activity'" class="row activity-entry">
          <i class="dot"></i><span>{{ item.title }}</span>
          <button v-if="item.chat" class="link" @click="openChat(item.chat)">查看</button>
          <small class="push">{{ time(item.updated) }}</small>
        </div>
        <div v-else class="entry">
          <div class="row">
            <FileText v-if="kind === 'document'" />
            <button class="entry-title" @click="edit(kind, item)">{{ item.title }}</button>
            <div class="push row">
              <button
                v-if="kind === 'memory' || kind === 'schedule'"
                class="switch"
                :class="{ on: item.enabled }"
                role="switch"
                :aria-checked="item.enabled"
                :title="item.enabled ? '暂停' : '启用'"
                @click="patch(item)"
              ></button>
              <button class="icon" title="编辑" @click="edit(kind, item)"><Pencil /></button>
              <button class="icon" title="删除" @click="askDelete(kind, item)"><Trash2 /></button>
            </div>
          </div>
          <p v-if="item.content">{{ item.content }}</p>
          <template v-if="kind === 'goal'">
            <div class="row">
              <div class="track"><div :style="{ width: progress(item) + '%' }"></div></div>
              <small>{{ progress(item) }}%</small>
            </div>
            <button
              class="row step"
              v-for="(s, i) of item.steps.length ? item.steps : [{ text: '完成目标', done: item.done }]"
              :class="{ done: s.done }"
              @click="patch(item, i)"
              :key="i"
            >
              <span><Check v-if="s.done" :size="13" /></span>{{ s.text }}
            </button>
          </template>
          <div v-if="kind === 'schedule'">
            <div class="row schedule-row">
              <small
                >{{ item.enabled ? '下次执行' : '未启用' }} · {{ time(item.next) }} ·
                {{ repeatText[item.repeat] }}</small
              >
              <button
                class="link push"
                v-if="data.chats.some((c) => c.id === item.chat)"
                @click="openChat(item.chat)"
              >
                上次结果
              </button>
              <button class="secondary" @click="run(item)"><Play :size="13" />立即运行</button>
            </div>
            <p class="error" v-if="item.error">{{ item.error }}</p>
          </div>
          <small v-if="kind === 'document'">更新于 {{ time(item.updated) }}</small>
        </div>
      </template>
    </div>
  </div>
</template>
