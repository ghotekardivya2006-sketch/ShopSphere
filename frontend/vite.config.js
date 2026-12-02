import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const isGitHubPagesBuild = (env.GITHUB_PAGES || process.env.GITHUB_PAGES) === 'true'
  return {
    base: isGitHubPagesBuild ? '/ShopSphere/' : '/',
    plugins: [react()],
    server: {
      proxy: {
        '/api': {
          target: env.SHOPSPHERE_API_ORIGIN || process.env.SHOPSPHERE_API_ORIGIN || 'http://127.0.0.1:3001',
          changeOrigin: true,
        },
      },
    },
  }
})
