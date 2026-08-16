<template>
  <div class="template-modal" @click.self="$emit('close')">
    <div class="template-dialog">
      <div class="dialog-header">
        <h3>时序图模板库</h3>
        <button class="close-btn" @click="$emit('close')">✕</button>
      </div>

      <div class="dialog-body">
        <div class="category-tabs">
          <button
            v-for="cat in categories"
            :key="cat"
            class="tab-btn"
            :class="{ active: currentCategory === cat }"
            @click="currentCategory = cat"
          >
            {{ cat }}
          </button>
        </div>

        <div class="template-grid">
          <div
            v-for="item in filteredTemplates"
            :key="item.id"
            class="template-card"
          >
            <div class="card-title">{{ item.name }}</div>
            <div class="card-desc">{{ item.description }}</div>
            <div class="card-actions">
              <button class="btn btn-primary" @click="applyTemplate(item.code)">
                应用模板
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { PRESET_TEMPLATES } from '../templates/presets'
import { useDocumentStore } from '../store/document'

const emit = defineEmits<{
  (e: 'close'): void
}>()

const docStore = useDocumentStore()
const categories = ['全部', '基础与时钟', '总线协议', '串行接口'] as const
const currentCategory = ref<string>('全部')

const filteredTemplates = computed(() => {
  if (currentCategory.value === '全部') return PRESET_TEMPLATES
  return PRESET_TEMPLATES.filter((t) => t.category === currentCategory.value)
})

function applyTemplate(code: string): void {
  if (docStore.isDirty && !confirm('应用新模板将覆盖当前编辑区内容，确认继续吗？')) {
    return
  }
  docStore.updateSource(code)
  docStore.triggerParse(code)
  emit('close')
}
</script>

<style scoped>
.template-modal {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(2px);
}

.template-dialog {
  width: 720px;
  max-width: 92vw;
  max-height: 85vh;
  background: var(--color-header-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.dialog-header {
  padding: 14px 20px;
  border-bottom: 1px solid var(--color-border);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.dialog-header h3 {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
}

.close-btn {
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  font-size: 16px;
  padding: 4px;
}

.close-btn:hover {
  color: var(--color-text);
}

.dialog-body {
  padding: 16px 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.category-tabs {
  display: flex;
  gap: 8px;
}

.tab-btn {
  padding: 5px 12px;
  font-size: 13px;
  background: var(--color-chip-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  color: var(--color-text-muted);
  cursor: pointer;
  transition: all 0.15s;
}

.tab-btn.active, .tab-btn:hover {
  background: rgba(88, 166, 255, 0.15);
  color: var(--color-accent);
  border-color: var(--color-accent);
}

.template-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 14px;
}

.template-card {
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition: border-color 0.15s;
}

.template-card:hover {
  border-color: var(--color-accent);
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.card-desc {
  font-size: 12px;
  color: var(--color-text-muted);
  line-height: 1.4;
  flex: 1;
}

.card-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 6px;
}

.btn {
  padding: 5px 12px;
  font-size: 12px;
  border-radius: 4px;
  cursor: pointer;
  border: none;
}

.btn-primary {
  background: var(--color-accent);
  color: #0d1117;
  font-weight: 600;
}

.btn-primary:hover {
  filter: brightness(1.1);
}
</style>
