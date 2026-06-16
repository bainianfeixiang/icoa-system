import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export default defineConfig(({ mode }) => {
  const isAndroid = mode === 'android' || process.env.npm_lifecycle_event === 'build:android'

  return {
    base: process.env.VITE_BASE_PATH || (isAndroid ? './' : '/icoa/'),
    plugins: [
      vue(),
      {
        name: 'icoa-mobile-app-entry',
        transformIndexHtml(html) {
          if (!isAndroid) return html
          return readFileSync(resolve(__dirname, 'public/mobile-prototype.html'), 'utf-8')
        }
      }
    ],
    resolve: {
      alias: {
        vue: 'vue/dist/vue.esm-bundler.js'
      }
    },
    server: {
      proxy: {
        '/icoa/api': {
          target: 'http://127.0.0.1:8081',
          changeOrigin: true,
          rewrite: path => path.replace(/^\/icoa/, '')
        }
      }
    }
  }
})
