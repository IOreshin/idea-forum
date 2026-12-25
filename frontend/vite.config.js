import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// В dev-режиме запросы /api проксируются на FastAPI, чтобы не возиться с CORS.
export default defineConfig({
    plugins: [react()],
    // Относительные пути: приложение можно раздавать из любой папки/префикса
    base: process.env.VITE_BASE || '/',
    server: {
        port: 5173,
        proxy: {
            '/api': 'http://localhost:8000',
            '/uploads': 'http://localhost:8000',
        },
    },
});
