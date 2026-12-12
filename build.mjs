// Build: bundle src/main.js and inline into dist/index.html.
// Modules that another agent hasn't delivered yet are stubbed from test/main/<name>-stub.js so the build never breaks.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
const root = path.dirname(new URL(import.meta.url).pathname);
const testLantern = process.env.NS_TEST_LANTERN === '1';
const stubs = {};
for (const f of fs.readdirSync(path.join(root, 'test/main'))) {
  const m = f.match(/^(.+)-stub\.js$/);
  if (m && !fs.existsSync(path.join(root, 'src', m[1] + '.js'))) stubs[m[1]] = path.join(root, 'test/main', f);
}
// NS_FORCE_STUBS=computer,cottage builds against the stubs even when the real module exists (integration tests)
for (const n of (process.env.NS_FORCE_STUBS || '').split(',').map((x) => x.trim()).filter(Boolean)) {
  const f = path.join(root, 'test/main', n + '-stub.js');
  if (fs.existsSync(f)) stubs[n] = f;
}
if (testLantern) stubs.lantern = path.join(root, 'test/main/lantern-teststub.js');
const plugins = [{
  name: 'stub-missing',
  setup(b) {
    b.onResolve({ filter: /^\.\/[\w-]+\.js$/ }, (a) => {
      const name = a.path.slice(2, -3);
      if (stubs[name] && a.resolveDir === path.join(root, 'src')) return { path: stubs[name] };
      return undefined;
    });
  },
}];
for (const k of Object.keys(stubs)) console.log(`[build] src/${k}.js ${testLantern && k === 'lantern' ? 'replaced by test stub' : fs.existsSync(path.join(root, 'src', k + '.js')) ? 'forced to stub' : 'missing, using stub'}`);
const res = await build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true, format: 'iife', minify: true, write: false, target: ['es2020'], legalComments: 'none', plugins,
});
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const shell = fs.readFileSync(path.join(root, 'src/shell.html'), 'utf8');
const out = shell.replace('<!--SCRIPT-->', () => `<script>${js}</script>`);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/index.html'), out);
console.log('[build] dist/index.html', (out.length / 1024).toFixed(0), 'KB');
