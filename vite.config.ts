import { env } from 'node:process'
import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackRouter } from '@tanstack/router-plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function resolveBasePath(): string {
  const configured = env.VITE_BASE_PATH?.trim()
  if (configured !== undefined && configured !== '') {
    const withLeading = configured.startsWith('/') ? configured : `/${configured}`
    return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
  }
  // Root locally, repository subpath fallback on GitHub Actions.
  return env.GITHUB_ACTIONS === 'true' ? '/rivet/' : '/'
}

const config = defineConfig({
  base: resolveBasePath(),
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    tailwindcss(),
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    viteReact(),
  ],
})

export default config
