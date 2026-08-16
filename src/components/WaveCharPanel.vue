<template>
  <div class="wave-char-panel" :class="{ 'wave-char-panel--collapsed': isCollapsed }">
    <div class="panel-header" @click="isCollapsed = !isCollapsed">
      <span class="panel-title">波形字符速查</span>
      <span class="panel-toggle">{{ isCollapsed ? '▲ 展开' : '▼ 收起' }}</span>
    </div>

    <div v-show="!isCollapsed" class="panel-content">
      <div
        v-for="item in CHAR_LIST"
        :key="item.char"
        class="char-item"
        :title="item.desc + ' (点击插入)'"
        @click="insertChar(item.char)"
      >
        <span class="char-badge">{{ item.char }}</span>
        <span class="char-name">{{ item.name }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type * as Monaco from 'monaco-editor'

const props = defineProps<{
  editor: Monaco.editor.IStandaloneCodeEditor | null
}>()

const isCollapsed = ref(false)

const CHAR_LIST = [
  { char: 'p', name: '正时钟', desc: '正时钟脉冲 ‾|_' },
  { char: 'n', name: '负时钟', desc: '负时钟脉冲 _|‾' },
  { char: '0', name: '低电平', desc: '常量低电平 ___' },
  { char: '1', name: '高电平', desc: '常量高电平 ‾‾‾' },
  { char: 'x', name: '不定态', desc: '未定/无效态 XXX' },
  { char: 'z', name: '高阻态', desc: '三态/高阻 ---' },
  { char: '=', name: '有效数据', desc: '总线数据有效 ═══' },
  { char: '2', name: '数据颜色2', desc: '彩色总线包 2' },
  { char: '3', name: '数据颜色3', desc: '彩色总线包 3' },
  { char: '4', name: '数据颜色4', desc: '彩色总线包 4' },
  { char: 'u', name: '上拉', desc: '弱上拉 ↑‾‾' },
  { char: 'd', name: '下拉', desc: '弱下拉 ↓__' },
  { char: '.', name: '延续前态', desc: '保持上个波形周期' },
  { char: '|', name: '阶段间隔', desc: '周期阶段分割竖线' },
]

function insertChar(char: string): void {
  if (!props.editor) return
  const position = props.editor.getPosition()
  if (!position) return

  props.editor.executeEdits('insert-wave-char', [
    {
      range: {
        startLineNumber: position.lineNumber,
        startColumn: position.column,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      },
      text: char,
      forceMoveMarkers: true,
    },
  ])
  props.editor.focus()
}
</script>

<style scoped>
.wave-char-panel {
  position: absolute;
  right: 16px;
  bottom: 32px;
  width: 240px;
  background: rgba(22, 27, 34, 0.95);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(8px);
  z-index: 20;
  overflow: hidden;
  transition: all 0.2s ease;
}

.wave-char-panel--collapsed {
  width: 140px;
}

.panel-header {
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.03);
  border-bottom: 1px solid var(--color-border);
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  user-select: none;
}

.panel-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text);
}

.panel-toggle {
  font-size: 11px;
  color: var(--color-text-muted);
}

.panel-content {
  padding: 8px;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
  max-height: 220px;
  overflow-y: auto;
}

.char-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.1s;
}

.char-item:hover {
  background: rgba(88, 166, 255, 0.15);
}

.char-badge {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  color: var(--color-accent);
  background: rgba(88, 166, 255, 0.12);
  padding: 1px 6px;
  border-radius: 3px;
  min-width: 20px;
  text-align: center;
}

.char-name {
  font-size: 11px;
  color: var(--color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
