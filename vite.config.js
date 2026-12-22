import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({ base: './', server: { port: 8780 }, plugins: [viteSingleFile()], build: { chunkSizeWarningLimit: 2000 } });
