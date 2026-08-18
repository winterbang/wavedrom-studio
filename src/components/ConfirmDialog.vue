<template>
  <div v-if="open" class="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 backdrop-blur-sm" @click.self="emit('cancel')">
    <div class="w-[360px] max-w-[92vw] rounded-md border border-[var(--color-border)] bg-[var(--color-header-bg)] p-5 shadow-2xl">
      <div class="text-[15px] font-semibold text-[var(--color-text)]">{{ title }}</div>
      <div class="mt-2 text-[13px] leading-normal text-[var(--color-text-muted)]">{{ message }}</div>
      <div class="mt-[18px] flex justify-end gap-2">
        <button class="rounded border border-[var(--color-border)] bg-transparent px-3.5 py-1.5 text-[13px] text-[var(--color-text)] hover:bg-[var(--color-btn-hover)]" @click="emit('cancel')">{{ cancelText }}</button>
        <button class="rounded border px-3.5 py-1.5 text-[13px]" :class="danger ? 'border-[var(--color-error)] bg-[var(--color-error)] text-white' : 'border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-btn-hover)]'" @click="emit('confirm')">
          {{ confirmText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  open: boolean
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
}>(), {
  confirmText: '确定',
  cancelText: '取消',
  danger: false,
})

const emit = defineEmits<{
  (e: 'confirm'): void
  (e: 'cancel'): void
}>()
</script>
