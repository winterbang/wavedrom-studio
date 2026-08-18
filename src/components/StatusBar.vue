<template>
  <footer class="flex h-6 shrink-0 items-center gap-3 border-t border-[var(--color-border)] bg-[var(--color-statusbar-bg)] px-4 text-xs">
    <span v-if="docStore.parseError" class="text-[var(--color-error)]">
      ✖ {{ docStore.parseError }}
    </span>
    <span v-else class="text-[var(--color-text-muted)]">
      {{ docStore.signalCount }} 信号 · {{ docStore.maxCycles }} 周期
    </span>
  </footer>
</template>

<script setup lang="ts">
import { useDocumentStore } from '../store/document'

const docStore = useDocumentStore()
</script>
