<template>
  <header class="flex h-[42px] shrink-0 select-none items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-header-bg)] px-4">
    <div class="flex items-center gap-2">
      <span class="text-[20px] text-[var(--color-accent)]">〜</span>
      <span class="text-sm font-semibold text-[var(--color-text)]">WaveDrom Studio</span>
    </div>

    <div class="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overflow-y-hidden">
      <div
        v-for="tab in docStore.tabs"
        :key="tab.id"
        class="flex h-6 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border border-[var(--color-border)] bg-[var(--color-chip-bg)] px-2 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
        :class="tab.id === docStore.activeTabId ? 'border-[var(--color-accent)] bg-[var(--color-header-bg)] text-[var(--color-text)]' : ''"
        @click="docStore.switchToTab(tab.id)"
      >
        <input
          v-if="tab.id === docStore.activeTabId && isRenaming"
          v-model="projectNameDraft"
          autofocus
          class="w-[130px] rounded border border-[var(--color-accent)] bg-[var(--color-chip-bg)] px-1 py-[1px] text-xs text-[var(--color-text)] outline-none"
          @click.stop
          @keydown.enter="commitRename"
          @keydown.esc.prevent="cancelRename"
          @blur="onRenameBlur"
        />
        <span v-else class="max-w-[180px] overflow-hidden text-ellipsis" :title="tab.projectName" @dblclick.stop="startRename">
          {{ tab.projectName }}
        </span>
        <span v-if="tab.isDirty" class="text-[10px] text-[var(--color-warning)]">●</span>
        <button
          class="cursor-pointer border-none bg-transparent p-0 px-0.5 text-xs leading-none text-[var(--color-text-muted)] disabled:cursor-not-allowed disabled:opacity-40"
          :disabled="docStore.tabs.length <= 1"
          title="关闭文档"
          @click.stop="emit('request-close-tab', tab.id)"
        >
          <X :size="12" />
        </button>
      </div>
      <button class="flex h-6 w-6 items-center justify-center rounded border border-[var(--color-border)] bg-transparent text-[var(--color-text-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]" title="新建文档 (Ctrl+N)" @click="docStore.addTab"><Plus :size="16" /></button>
    </div>

    <div class="relative ml-auto flex items-center">
      <button class="rounded border border-[var(--color-border)] bg-transparent p-2 text-[var(--color-text)] hover:bg-[var(--color-btn-hover)]" title="设置" @click="showMenu = !showMenu"><Settings :size="16" /></button>
      <div v-if="showMenu" class="absolute right-0 top-[38px] z-[60] min-w-[180px] rounded-md border border-[var(--color-border)] bg-[var(--color-header-bg)] p-2 shadow-lg">
        <button class="block w-full rounded px-3 py-2 text-left text-[13px] text-[var(--color-text)] hover:bg-[var(--color-btn-hover)]" @click="runMenu(() => emit('template'))">模板库</button>
        <button class="block w-full rounded px-3 py-2 text-left text-[13px] text-[var(--color-text)] hover:bg-[var(--color-btn-hover)]" @click="runMenu(() => emit('export'))">导出 SVG / PNG</button>
        <button class="block w-full rounded px-3 py-2 text-left text-[13px] text-[var(--color-text)] hover:bg-[var(--color-btn-hover)]" @click="runMenu(startRename)">重命名项目</button>
        <div class="mx-2 my-1.5 h-px bg-[var(--color-border)]" />
        <button class="block w-full rounded px-3 py-2 text-left text-[13px] text-[var(--color-text)] hover:bg-[var(--color-btn-hover)]" @click="runMenu(() => emit('new-file'))">新建</button>
        <button class="block w-full rounded px-3 py-2 text-left text-[13px] text-[var(--color-text)] hover:bg-[var(--color-btn-hover)]" @click="runMenu(() => emit('open-file'))">打开</button>
        <button class="block w-full rounded px-3 py-2 text-left text-[13px] text-[var(--color-text)] hover:bg-[var(--color-btn-hover)]" @click="runMenu(() => emit('save-file'))">保存</button>
        <div class="mx-2 my-1.5 h-px bg-[var(--color-border)]" />
        <button class="block w-full rounded px-3 py-2 text-left text-[13px] text-[var(--color-text)] hover:bg-[var(--color-btn-hover)]" @click="runMenu(() => emit('toggle-theme'))">
          {{ themeStore.currentTheme === 'light' ? '切换深色模式' : '切换浅色模式' }}
        </button>
      </div>
    </div>
    <div v-if="showMenu" class="fixed inset-0 z-50" @click="showMenu = false" />
  </header>
</template>

<script setup lang="ts">
import { ref, nextTick } from 'vue'
import { Settings, Plus, X } from '@lucide/vue'
import { useDocumentStore } from '../store/document'
import { useThemeStore } from '../store/theme'

const emit = defineEmits<{
  (e: 'template'): void
  (e: 'export'): void
  (e: 'new-file'): void
  (e: 'open-file'): void
  (e: 'save-file'): void
  (e: 'toggle-theme'): void
  (e: 'request-close-tab', id: string): void
}>()

const docStore = useDocumentStore()
const themeStore = useThemeStore()
const isRenaming = ref(false)
const projectNameDraft = ref('')
const showMenu = ref(false)
const skipNextBlur = ref(false)

function startRename(): void {
  projectNameDraft.value = docStore.projectName
  isRenaming.value = true
  nextTick(() => {
    document.querySelector<HTMLInputElement>('.tab-item__rename')?.focus()
  })
}

function commitRename(): void {
  const name = projectNameDraft.value.trim()
  if (name) docStore.setProjectName(name)
  isRenaming.value = false
}

function cancelRename(): void {
  skipNextBlur.value = true
  isRenaming.value = false
}

function onRenameBlur(): void {
  if (skipNextBlur.value) {
    skipNextBlur.value = false
    return
  }
  commitRename()
}

function runMenu(action: () => void): void {
  showMenu.value = false
  action()
}
</script>
