<template>
  <div class="wave-preview" ref="containerRef">
    <!-- 工具栏 -->
    <div class="wave-preview__toolbar">
      <button class="toolbar-btn" @click="zoomOut" title="缩小">－</button>
      <span class="toolbar-zoom" @click="resetZoom">{{ Math.round(zoom * 100) }}%</span>
      <button class="toolbar-btn" @click="zoomIn" title="放大">＋</button>
      <button class="toolbar-btn toolbar-btn--text" @click="fitWidth" title="适应宽度">适应宽度</button>
      <div class="toolbar-spacer" />
      <span v-if="docStore.parseError" class="toolbar-error">
        ⚠ {{ docStore.parseError }}
      </span>
      <span v-else-if="docStore.signalCount > 0" class="toolbar-info">
        {{ docStore.signalCount }} 信号 · {{ docStore.maxCycles }} 周期
      </span>
    </div>

    <!-- SVG 滚动视口 -->
    <div
      class="wave-preview__viewport"
      ref="viewportRef"
      @wheel="onWheel"
    >
      <div
        class="wave-preview__stage"
        ref="canvasRef"
        :style="{ transform: `scale(${zoom})`, transformOrigin: 'top left' }"
      >
        <!-- wavedrom 渲染卡片容器（纯白背景高对比度） -->
        <div
          id="WaveDrom_Display_0"
          ref="waveDisplayRef"
          class="wave-display-card"
        />

        <!-- 空状态 -->
        <div v-if="!hasContent" class="wave-preview__empty">
          <div class="wave-preview__empty-icon">〜</div>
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
const canvasRef = ref<HTMLElement | null>(null)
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

    const bricksPerChar = Math.max(1, Math.round(signal.period * 2))

    signal.cycles.forEach((cycle, idx) => {
      const startBrick = idx * bricksPerChar
      const brickGroup = uses.slice(startBrick, startBrick + bricksPerChar)
      if (!brickGroup.length) return

      // 避免重复包装
      if (brickGroup[0].parentElement?.classList.contains('wave-cycle')) return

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

// =================== 缩放 ===================

function zoomIn(): void { zoom.value = Math.min(3, zoom.value + 0.1) }
function zoomOut(): void { zoom.value = Math.max(0.3, zoom.value - 0.1) }
function resetZoom(): void { zoom.value = 1 }

function fitWidth(): void {
  const canvas = canvasRef.value
  const container = containerRef.value
  if (!canvas || !container) return
  const svgEl = canvas.querySelector('svg')
  if (!svgEl) return
  const svgWidth = svgEl.getBoundingClientRect().width / zoom.value
  const containerWidth = container.clientWidth - 32
  zoom.value = Math.max(0.3, Math.min(3, containerWidth / svgWidth))
}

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

<style scoped>
.wave-preview {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--color-preview-bg);
  overflow: hidden;
}

.wave-preview__toolbar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  height: 36px;
  background: var(--color-toolbar-bg);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
}

.toolbar-btn {
  padding: 2px 8px;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  color: var(--color-text);
  cursor: pointer;
  font-size: 13px;
  transition: background 0.1s;
}

.toolbar-btn:hover {
  background: var(--color-btn-hover);
}

.toolbar-btn--active {
  background: rgba(88, 166, 255, 0.2);
  color: var(--color-accent);
  border-color: var(--color-accent);
}

.toolbar-divider {
  width: 1px;
  height: 14px;
  background: var(--color-border);
  margin: 0 4px;
}

.toolbar-zoom {
  min-width: 46px;
  text-align: center;
  font-size: 12px;
  color: var(--color-text-muted);
  cursor: pointer;
  user-select: none;
}

.toolbar-spacer {
  flex: 1;
}

.toolbar-error {
  font-size: 12px;
  color: var(--color-error);
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wave-preview__viewport {
  flex: 1;
  width: 100%;
  height: 100%;
  overflow-y: auto;
  overflow-x: auto;
  padding: 24px;
  background: var(--color-preview-bg);
  box-sizing: border-box;
}

/* 优雅暗色滚动条 */
.wave-preview__viewport::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.wave-preview__viewport::-webkit-scrollbar-track {
  background: rgba(0, 0, 0, 0.1);
}

.wave-preview__viewport::-webkit-scrollbar-thumb {
  background: var(--color-border);
  border-radius: 4px;
}

.wave-preview__viewport::-webkit-scrollbar-thumb:hover {
  background: var(--color-text-muted);
}

.wave-preview__stage {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 100%;
  min-height: 100%;
}

.wave-display-card {
  display: inline-block;
  min-width: 320px;
  padding: 24px 30px;
  background: #ffffff;
  border: 1px solid #d0d7de;
  border-radius: var(--radius-md);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  transition: box-shadow 0.2s ease;
}

.wave-preview__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  width: 100%;
  color: var(--color-text-muted);
  gap: 8px;
}

.wave-preview__empty-icon {
  font-size: 48px;
  opacity: 0.3;
}
</style>
