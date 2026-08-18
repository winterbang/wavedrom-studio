<template>
  <div class="absolute bottom-8 right-4 z-20 overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-header-bg)] shadow-xl backdrop-blur-md transition-all duration-200" :class="isCollapsed ? 'w-[140px]' : 'w-[240px]'">
    <div class="flex cursor-pointer select-none items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-toolbar-bg)] px-3 py-2" @click="isCollapsed = !isCollapsed">
      <span class="text-xs font-semibold text-[var(--color-text)]">波形字符速查</span>
      <span class="text-[11px] text-[var(--color-text-muted)]">{{ isCollapsed ? '▲ 展开' : '▼ 收起' }}</span>
    </div>

    <div v-show="!isCollapsed" class="grid max-h-[220px] grid-cols-2 gap-1 overflow-y-auto p-2">
      <div
        v-for="item in CHAR_LIST"
        :key="item.char"
        class="flex cursor-pointer items-center gap-1.5 rounded px-1.5 py-1 hover:bg-[rgba(88,166,255,0.15)]"
        :title="item.desc + ' (点击插入)'"
        @click="insertChar(item.char)"
      >
        <span class="min-w-[20px] rounded bg-[rgba(88,166,255,0.12)] px-1.5 py-px text-center font-mono text-xs font-bold text-[var(--color-accent)]">{{ item.char }}</span>
        <span class="overflow-hidden text-ellipsis whitespace-nowrap text-[11px] text-[var(--color-text-muted)]">{{ item.name }}</span>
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
