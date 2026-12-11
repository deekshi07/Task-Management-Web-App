import react from '@vitejs/plugin-react';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Connect, type Plugin } from 'vite';
import { handleWorkspace } from './server/workspace.ts';
import { storeWorkspace } from './server/sqlite.ts';

const attachWorkspace = (middlewares: Connect.Server) => {
  middlewares.use((request, response, next) => {
    if (request.url?.split('?')[0] !== '/api/workspace') return next();

    const method = request.method ?? 'GET';
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) {
      if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(',') : value);
    }
    const body = method === 'GET' || method === 'HEAD'
      ? undefined
      : Readable.toWeb(request) as ReadableStream<Uint8Array>;
    const init = { method, headers, body, duplex: 'half' as const };
    const webRequest = new Request('http://localhost/api/workspace', init);

    void handleWorkspace(webRequest, storeWorkspace).then(async result => {
      const text = await result.text();
      response.statusCode = result.status;
      result.headers.forEach((value, name) => response.setHeader(name, value));
      response.end(text);
    }).catch(next);
  });
};

const workspaceApi: Plugin = {
  name: 'taskglitch-workspace-api',
  configureServer(server) { attachWorkspace(server.middlewares); },
  configurePreviewServer(server) { attachWorkspace(server.middlewares); },
};

export default defineConfig({
  plugins: [react(), workspaceApi],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
});
