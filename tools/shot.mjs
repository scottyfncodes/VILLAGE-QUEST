// node tools/shot.mjs out.png "url-path" [w h dpr] — screenshots the dev server once window.ready is set
import { createRequire } from 'module'; const { chromium } = createRequire('/')('playwright');
const [out, path, w = 1280, h = 720, dpr = 1] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) console.log(m.type(), m.text().slice(0, 1800)); }); p.on('pageerror', (e) => console.log('PAGEERR', e.message, e.stack?.slice(0, 400)));
await p.goto('http://localhost:5173' + path); await p.waitForFunction('window.ready', null, { timeout: 90000 }).catch((e) => console.log('timeout'));
await p.screenshot({ path: out }); await b.close();
