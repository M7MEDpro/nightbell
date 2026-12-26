import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Relative paths, so the build also works from a sub-folder such as Pages.
export default defineConfig({
  base: './',
  plugins: [react(), { name: 'nightbell.js in development', configureServer: (s) => { s.middlewares.use((q: { url?: string }, _, next) => { if (q.url === '/nightbell.js') q.url = '/src/embed.ts'; next() }) } }],
  build: { rolldownOptions: { input: { index: 'index.html', chat: 'chat.html', desk: 'desk.html' } } },
  test: { include: ['src/**/*.test.ts', 'supabase/functions/**/*.test.ts'] },
})
