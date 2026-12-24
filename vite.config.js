import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// Egyetlen, dupla kattintással megnyitható HTML fájl készül.
export default defineConfig({ base: './', plugins: [viteSingleFile()], build: { chunkSizeWarningLimit: 4000 }, server: { port: 5199, strictPort: true } });
