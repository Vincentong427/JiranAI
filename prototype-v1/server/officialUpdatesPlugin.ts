import { join } from 'node:path'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { createOfficialMonitor } from './officialMonitor.ts'

function attachMonitor(server: ViteDevServer | PreviewServer) {
  const monitor = createOfficialMonitor({
    cacheDir: join(server.config.root, '.jiranai-cache'),
    warn: (message) => server.config.logger.warn(message),
  })

  server.middlewares.use((request, response, next) => {
    if (!monitor.serve(request, response)) next()
  })
  server.httpServer?.once('close', monitor.stop)
  void monitor.start()
}

export function officialUpdatesPlugin(): Plugin {
  return {
    name: 'jiranai-official-updates',
    configureServer: attachMonitor,
    configurePreviewServer: attachMonitor,
  }
}
