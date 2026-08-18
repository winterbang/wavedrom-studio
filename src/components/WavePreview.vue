<template>
  <div class="relative flex h-full flex-col overflow-hidden bg-[var(--color-preview-bg)]" ref="containerRef">
    <!-- SVG 滚动视口 -->
    <div
      class="box-border h-full w-full flex-1 overflow-x-auto overflow-y-auto bg-white p-0"
      ref="viewportRef"
      @wheel="onWheel"
    >
      <div
        id="WaveDrom_Display_0"
        ref="waveDisplayRef"
        class="inline-flex min-h-full min-w-full flex-col items-start"
        :style="{ transform: `scale(${zoom})`, transformOrigin: 'top left' }"
      >
        <!-- 空状态 -->
        <div v-if="!hasContent" class="flex h-full w-full flex-col items-center justify-center gap-2 text-[var(--color-text-muted)]">
          <div class="text-5xl opacity-30">〜</div>
          <p>在下方编辑器中输入 WaveJSON</p>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, computed, nextTick } from 'vue'
import { useDocumentStore } from '../store/document'
import { bindPreviewToEditor } from '../sync/preview-to-editor'
import { triggerEditorHighlight } from '../sync/editor-to-preview'
import type * as Monaco from 'monaco-editor'

const props = defineProps<{
  editor: Monaco.editor.IStandaloneCodeEditor | null
}>()

const docStore = useDocumentStore()
const containerRef = ref<HTMLElement | null>(null)
const waveDisplayRef = ref<HTMLElement | null>(null)
const zoom = ref(1)

const hasContent = computed(() => docStore.signalCount > 0 && !docStore.parseError)

let cleanupPreviewSync: (() => void) | null = null

// =================== 渲染 ===================

/**
 * 触发 wavedrom 渲染
 * waveData 更新时自动重新渲染
 */
async function render(): Promise<void> {
  if (!waveDisplayRef.value || !docStore.waveData) return

  await nextTick()

  const WaveDrom = window.WaveDrom
  if (!WaveDrom || typeof WaveDrom.RenderWaveForm !== 'function') {
    console.warn('[WavePreview] WaveDrom.RenderWaveForm 未就绪')
    return
  }

  try {
    const rawData = docStore.waveData as Record<string, unknown>
    const userConfig = (rawData.config as Record<string, unknown>) || {}
    
    // 默认使用经典 default 浅色皮肤（黑线白底）
    const effectiveSkin = userConfig.skin || 'default'
    const sourceWithSkin = {
      ...rawData,
      config: {
        ...userConfig,
        skin: effectiveSkin,
      },
    }

    WaveDrom.RenderWaveForm(0, sourceWithSkin, 'WaveDrom_Display_')

    // 注入 data-* 属性（双向高亮必需）
    if (docStore.positionMap && waveDisplayRef.value) {
      injectDataAttributes(waveDisplayRef.value, docStore.positionMap)

      // 重新渲染后立即恢复当前编辑器光标对应的高亮
      triggerEditorHighlight(
        props.editor,
        () => docStore.positionMap,
        () => waveDisplayRef.value
      )
    }
  } catch (err) {
    console.error('[WavePreview] 渲染失败:', err)
  }
}

/**
 * 注入 data-* 属性到渲染后的 SVG
 */
function injectDataAttributes(container: Element, positionMap: typeof docStore.positionMap): void {
  if (!positionMap) return

  positionMap.signals.forEach((signal) => {
    const rawIdx = signal.signalIndex
    // 找到对应的信号 <g> 元素（wavedrom 的命名规则使用在原始 signal 数组中的下标）
    const laneEl = container.querySelector(`[id="wavelane_${rawIdx}_0"]`)
    if (!laneEl) return

    laneEl.setAttribute('data-signal-name', signal.signalName)
    laneEl.setAttribute('data-signal-index', String(rawIdx))

    const drawEl = container.querySelector(`[id="wavelane_draw_${rawIdx}_0"]`)
    if (!drawEl) return

    // 给每个周期的 use 元素组添加包装 g
    const uses = Array.from(drawEl.querySelectorAll('use'))
    if (!uses.length) return

    const wrappedGroups = new Set<string>()

    signal.cycles.forEach((cycle) => {
      if (wrappedGroups.has(cycle.svgGroupId)) return
      const brickGroup = uses.slice(cycle.brickStart, cycle.brickStart + cycle.brickCount)
      if (!brickGroup.length) return

      // 避免重复包装
      if (brickGroup[0].parentElement?.classList.contains('wave-cycle')) return
      wrappedGroups.add(cycle.svgGroupId)

      const wrapG = document.createElementNS('http://www.w3.org/2000/svg', 'g')
      wrapG.setAttribute('data-wave-id', cycle.svgGroupId)
      wrapG.setAttribute('data-signal-index', String(rawIdx))
      wrapG.setAttribute('data-signal-name', signal.signalName)
      wrapG.setAttribute('data-cycle-source', String(cycle.sourceIndex))
      wrapG.setAttribute('data-cycle-visual', String(cycle.visualIndex))
      wrapG.setAttribute('data-char', cycle.char)
      wrapG.classList.add('wave-cycle')

      const first = brickGroup[0]
      drawEl.insertBefore(wrapG, first)
      brickGroup.forEach((b) => wrapG.appendChild(b))
    })
  })
}

// 监听 waveData 变化，重新渲染
watch(() => docStore.waveData, render, { immediate: true })

// 监听 positionMap 变化，重新绑定 preview→editor 同步
watch(
  () => docStore.positionMap,
  () => {
    if (cleanupPreviewSync) cleanupPreviewSync()
    if (containerRef.value && props.editor) {
      cleanupPreviewSync = bindPreviewToEditor(
        containerRef.value,
        () => props.editor,
        () => docStore.positionMap
      )
    }
  }
)

// 编辑器实例变化时重新绑定
watch(() => props.editor, () => {
  if (cleanupPreviewSync) cleanupPreviewSync()
  if (containerRef.value && props.editor) {
    cleanupPreviewSync = bindPreviewToEditor(
      containerRef.value,
      () => props.editor,
      () => docStore.positionMap
    )
  }
})

const viewportRef = ref<HTMLElement | null>(null)

function onWheel(e: WheelEvent): void {
  // 按住 Ctrl 或 Cmd 滚轮缩放画布
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault()
    const delta = e.deltaY > 0 ? -0.08 : 0.08
    zoom.value = Math.max(0.2, Math.min(3, Number((zoom.value + delta).toFixed(2))))
  }
  // 未按修饰键时，允许浏览器执行原生的纵向/横向滚动
}

onMounted(() => {
  // 确保 WaveDrom 脚本加载完成后立刻渲染（带就绪检测）
  const tryRender = (attempts = 0) => {
    if (window.WaveDrom && typeof window.WaveDrom.RenderWaveForm === 'function') {
      render()
    } else if (attempts < 20) {
      setTimeout(() => tryRender(attempts + 1), 50)
    }
  }
  tryRender()

  if (containerRef.value && props.editor) {
    cleanupPreviewSync = bindPreviewToEditor(
      containerRef.value,
      () => props.editor,
      () => docStore.positionMap
    )
  }
})

onUnmounted(() => {
  if (cleanupPreviewSync) cleanupPreviewSync()
})
</script>
