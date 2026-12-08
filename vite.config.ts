import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv, type ProxyOptions } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  // Server-side OpenRouter / OpenAI-compatible proxy settings from `.env.local`.
  // Keys stay strictly on the server side and are never bundled into client code.
  const rawBase = (
    env.LLM_BASE_URL ||
    env.FREELLMAPI_URL ||
    'https://openrouter.ai/api/v1'
  ).replace(/\/+$/, '');
  const apiKey = env.LLM_API_KEY || '';
  const model = env.LLM_MODEL || env.VITE_AI_MODEL || '';
  const hasV1Suffix = /\/v1$/i.test(rawBase);

  const llmProxy: Record<string, ProxyOptions> = {
    '/llm': {
      target: rawBase,
      changeOrigin: true,
      rewrite: (path) => (hasV1Suffix ? path.replace(/^\/llm\/v1/i, '') : path.replace(/^\/llm/i, '')),
      headers: {
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        'HTTP-Referer': 'http://localhost:5173',
        'X-Title': 'Decodify',
      },
    },
  };

  return {
    // Relative base keeps the build portable: Vercel, Netlify, GitHub Pages,
    // or even opening `dist/index.html` from disk all work.
    base: './',
    define: {
      __DECODIFY_LLM_MODEL__: JSON.stringify(model),
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      open: false,
      proxy: llmProxy,
    },
    preview: {
      proxy: llmProxy,
    },
    build: {
      target: 'es2022',
      assetsInlineLimit: 0,
    },
  };
});
