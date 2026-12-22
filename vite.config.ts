import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { studioApi } from './server/studioApi'

export default defineConfig({
  plugins: [react(), tailwindcss(), studioApi()],
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/src/data/catalog.json')) return 'catalog-data'
          if (id.includes('/src/data/taxonomy.v2.json')) return 'taxonomy-data'
          // 공개 목록 인덱스는 따로 묶어, 데이터만 바뀌거나 코드만 바뀔 때 나머지는 브라우저 캐시를 그대로 쓰게 한다 (plan P6-1).
          if (id.includes('/src/data/generated/public-band-index.json')) return 'band-index'
          if (id.includes('node_modules')) return 'vendor'
        },
      },
    },
  },
})
