import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const repoName = process.env.GH_PAGES_REPO || 'my-react-app'
const base = process.env.GITHUB_PAGES === 'true' ? `/${repoName}/` : '/'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base,
})
