import { resolve } from 'node:path';
import { rmSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';

function phpHotFile() {
    const hotFile = resolve(import.meta.dirname, 'public/hot');

    return {
        name: 'php-hot-file',
        configResolved(config) {
            if (config.command === 'build') {
                rmSync(hotFile, { force: true });
            }
        },
        configureServer(server) {
            rmSync(hotFile, { force: true });
            server.httpServer?.once('listening', () => {
                const address = server.httpServer.address();
                const port = typeof address === 'object' && address ? address.port : server.config.server.port;
                const host = server.config.server.host === '0.0.0.0' ? 'localhost' : server.config.server.host;
                writeFileSync(hotFile, `http://${host}:${port}`);
            });
            server.httpServer?.once('close', () => rmSync(hotFile, { force: true }));
        },
    };
}

export default defineConfig(({ command }) => ({
    root: import.meta.dirname,
    base: command === 'build' ? '/dist/' : '/',
    publicDir: false,
    plugins: [phpHotFile()],
    server: {
        host: 'localhost',
        port: 5173,
        strictPort: true,
    },
    build: {
        outDir: 'public/dist',
        emptyOutDir: true,
        manifest: true,
        rollupOptions: {
            input: {
                app: resolve(import.meta.dirname, 'public/assets/app.js'),
            },
        },
    },
}));