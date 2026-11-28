import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'
export default defineConfig({ base: "./", plugins: [react()], test: { environment: 'node', exclude: [...configDefaults.exclude, ...(process.env.HELDENBLATT ? [] : ['**/*.local.test.ts'])] } })
