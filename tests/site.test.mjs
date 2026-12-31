// Opens the built site in Chrome and checks that every page works. Everything outside the site is blocked, so the real database is never touched.
//   npm run build && npm run test:site        (CHROME_PATH picks another browser)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const dist = fileURLToPath(new URL('../dist/BS3CC/browser/', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

let server, browser, site;

before(async () => {
  // Like the live hosting: a file when there is one, otherwise the app's first page.
  server = http.createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const file = extname(path) ? path : '/index.html';
    const body = await readFile(join(dist, file)).catch(() => null);
    res.writeHead(body ? 200 : 404, { 'content-type': types[extname(file).toLowerCase()] ?? 'application/octet-stream' });
    res.end(body);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  site = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : { channel: 'chrome' });
});
after(async () => { await browser?.close(); server?.close(); });

/** Opens a page and collects what broke on it. Without its database the site must still draw every page. */
async function open(t, path, { width = 1280 } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: 'block' });
  t.after(() => context.close());
  const page = await context.newPage();
  const broken = [];
  page.on('pageerror', (e) => broken.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && /^ERROR|\bNG0/.test(m.text())) broken.push(m.text()); }); // how Angular reports an error
  page.on('response', (r) => { if (r.url().startsWith(site) && r.status() >= 400) broken.push(`${r.status()} ${r.url()}`); });
  await context.route((url) => !url.href.startsWith(site), (route) => route.abort());
  await page.goto(site + path, { waitUntil: 'load' });
  return { page, broken };
}

const pages = [
  ['/', 'BS3CC | Create, organize, and stay consistent with your spiritual goals', 'app-bible-reading .picker'],
  ['/gems', 'BS3CC | Community Gems', 'app-community-gems'],
  ['/schedule', 'BS3CC | Schedule Creator', 'app-schedule-creator button'],
  ['/settings', 'BS3CC | Settings', 'app-settings .log-in'],
];
for (const [path, title, part] of pages) {
  for (const width of [1280, 390]) {
    test(`${path} opens at ${width} pixels wide`, async (t) => {
      const { page, broken } = await open(t, path, { width });
      await page.locator(part).first().waitFor({ state: 'attached' });
      assert.equal(await page.title(), title);
      assert.match(await page.locator('app-footer').innerText(), /JarVonDigital/);
      assert.deepEqual(broken, []);
    });
  }
}

test('files for phones and offline use are in the build', async () => {
  for (const f of ['manifest.webmanifest', 'ngsw-worker.js', 'ngsw.json', 'icons/icon-192x192.png']) {
    assert.equal((await fetch(`${site}/${f}`)).status, 200, f);
  }
});
