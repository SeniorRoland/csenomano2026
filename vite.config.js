import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** A beágyazott kódot a lap végére teszi (így a betöltő képernyő azonnal látszik), és elkészíti az offline működéshez a sw.js-t. */
const mobileApp = () => ({
  name: 'mobile-app', enforce: 'post', apply: 'build',
  generateBundle: { order: 'post', handler(_, bundle) {
    const page = bundle['index.html']; let html = String(page.source); const a = html.indexOf('<script type="module"'), end = '</script>', b = html.indexOf(end, a) + end.length;
    if (a < 0 || Object.keys(bundle).some(f => f.endsWith('.js'))) this.error('A játék kódja nem került be az index.html-be.');
    const code = html.slice(a, b); html = html.slice(0, a) + html.slice(b); const body = html.lastIndexOf('</body>'); page.source = html = html.slice(0, body) + code + '\n' + html.slice(body);
    const files = readdirSync('public').filter(f => /^icon|webmanifest$/.test(f)).sort(), hash = createHash('sha256').update(html); for (const f of files) hash.update(readFileSync('public/' + f));
    const sw = readFileSync('src/sw.js', 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(['./', ...files.map(f => './' + f)]));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
  } },
});
// Egyetlen, dupla kattintással megnyitható HTML fájl készül; webről megnyitva telepíthető is.
export default defineConfig({ base: './', plugins: [viteSingleFile(), mobileApp()], build: { chunkSizeWarningLimit: 4000 }, server: { port: 5199, strictPort: true }, preview: { port: 5198, strictPort: true } });
