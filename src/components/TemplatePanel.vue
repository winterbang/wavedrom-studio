<template>
  <div class="fixed inset-0 z-[1000] flex items-center justify-center bg-black/65 backdrop-blur-sm" @click.self="$emit('close')">
    <div class="flex max-h-[85vh] max-w-[92vw] flex-col overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-header-bg)] shadow-2xl" style="width:720px">
      <div class="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-3.5">
        <h3 class="text-[15px] font-semibold text-[var(--color-text)]">时序图模板库</h3>
        <button class="cursor-pointer border-none bg-transparent p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)]" @click="$emit('close')"><X :size="16" /></button>
      </div>

      <div class="flex flex-col gap-4 overflow-y-auto p-5">
        <div class="flex gap-2">
          <button
            v-for="cat in categories"
            :key="cat"
            class="rounded border border-[var(--color-border)] bg-[var(--color-chip-bg)] px-3 py-1.5 text-[13px] text-[var(--color-text-muted)] hover:border-[var(--color-accent)] hover:bg-[rgba(88,166,255,0.15)] hover:text-[var(--color-accent)]"
            :class="currentCategory === cat ? 'border-[var(--color-accent)] bg-[rgba(88,166,255,0.15)] text-[var(--color-accent)]' : ''"
            @click="currentCategory = cat"
          >
            {{ cat }}
          </button>
        </div>

        <div class="grid gap-3.5" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">
          <div
            v-for="item in filteredTemplates"
            :key="item.id"
            class="flex flex-col gap-2 rounded border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 hover:border-[var(--color-accent)]"
          >
            <div class="text-sm font-semibold text-[var(--color-text)]">{{ item.name }}</div>
            <div class="flex-1 text-xs leading-normal text-[var(--color-text-muted)]">{{ item.description }}</div>
            <div class="mt-1.5 flex justify-end">
              <button class="cursor-pointer rounded border-none bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-[#0d1117] hover:brightness-110" @click="requestApply(item.code)">
                应用模板
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <ConfirmDialog
    :open="Boolean(pendingCode)"
    title="应用模板"
    message="应用新模板将覆盖当前编辑区内容，确定继续吗？"
    confirm-text="应用"
    cancel-text="取消"
    danger
    @confirm="confirmApply"
    @cancel="pendingCode = null"
  />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { X } from '@lucide/vue'
import { PRESET_TEMPLATES } from '../templates/presets'
import { useDocumentStore } from '../store/document'
import ConfirmDialog from './ConfirmDialog.vue'

const emit = defineEmits<{
  (e: 'close'): void
}>()

const docStore = useDocumentStore()
const categories = ['全部', '基础与时钟', '总线协议', '串行接口'] as const
const currentCategory = ref<string>('全部')
const pendingCode = ref<string | null>(null)

const filteredTemplates = computed(() => {
  if (currentCategory.value === '全部') return PRESET_TEMPLATES
  return PRESET_TEMPLATES.filter((t) => t.category === currentCategory.value)
})

function requestApply(code: string): void {
  if (docStore.isDirty) {
    pendingCode.value = code
    return
  }
  applyTemplate(code)
}

function applyTemplate(code: string): void {
  docStore.updateSource(code)
  docStore.triggerParse(code)
  emit('close')
}

function confirmApply(): void {
  if (pendingCode.value) {
    applyTemplate(pendingCode.value)
  }
  pendingCode.value = null
}
</script>
