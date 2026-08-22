import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import commonjs from 'vite-plugin-commonjs'
import { resolve } from 'path'

// Monaco Editor 需要特殊处理 worker
export default defineConfig({
  plugins: [vue(), tailwindcss(), (commonjs as any)()],
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, 'src'),
      '@engine': resolve(import.meta.dirname, 'engine'),
    },
  },
  optimizeDeps: {
    exclude: ['monaco-editor'],
    include: ['onml', 'bit-field', 'tspan', 'json5', 'logidrom'],
  },
  build: {
    commonjsOptions: {
      include: [/engine\/wavedrom/, /node_modules/],
      transformMixedEsModules: true,
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('monaco-editor')) {
            return 'monaco-editor'
          }
        },
      },
    },
  },
  worker: {
    format: 'es',
  },
})
