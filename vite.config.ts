import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Use repo subpath when building for GitHub Pages; root for local/Vercel.
  base: process.env.GITHUB_PAGES ? '/souq-online/' : '/',
});
