import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Only in Vite dev/preview. Local imports stay local and the original gallery
// resolves from its public production store, even in a fresh source checkout.
const mediaPreview: Plugin = {
  name: 'chetz-media-preview',
  configureServer(server) {
    server.middlewares.use(serveMedia);
  },
  configurePreviewServer(server) {
    server.middlewares.use(serveMedia);
  },
};
function serveMedia(
  req: { url?: string },
  res: { writeHead: (code: number, headers: Record<string, string>) => unknown; end: () => void },
  next: () => void,
) {
  const url = req.url?.split('?')[0] ?? '';
  if (!/^\/media\/(design|photography|motion)\/(?!art-)[a-z0-9-]+\.(webp|mp4)$/.test(url)) return next();
  res.writeHead(302, { Location: 'https://ykergeoshvnkeacf.public.blob.vercel-storage.com' + url });
  res.end();
}
export default defineConfig({
  plugins: [react(), tailwindcss(), mediaPreview],
  build: { chunkSizeWarningLimit: 1200 },
});
