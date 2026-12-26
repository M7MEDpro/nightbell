import { defineConfig } from 'vite'
// The one file other sites link to. It is built alone, so its name never changes and it needs nothing else.
export default defineConfig({ publicDir: false, build: { emptyOutDir: false, lib: { entry: 'src/embed.ts', formats: ['es'], fileName: () => 'nightbell.js' } } })
