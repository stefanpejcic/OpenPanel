// usage: node shoot.mjs [--admin] [--dark] [page-key[:shot,...] ...]   e.g. node shoot.mjs mysql/databases domains/domains:suspend
// PAGES=3 opens three pages at once, AUDIT=1 prints names, addresses and long tokens left in the page after masking
// RELEASE=2.2.0 OLD_RELEASE=2.1.3 writes the new version where the demo still shows the old one
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
// --admin switches to the OpenAdmin demo (port 2087) and its own manifest
const admin = process.argv.includes('--admin');
const { BASE_URL, STATE_PATH, OUT_DIR, VIEWPORT_WIDTH, pages, globalPrepare } = await import(admin ? './admin-shots.mjs' : './shots.mjs');

if (!existsSync(STATE_PATH)) {
  console.error(`No session found, run \`node login.mjs${admin ? ' --admin' : ''}\` first.`);
  process.exit(1);
}

// --dark shoots the same pages in dark mode, saved next to the light ones with a _dark suffix
const dark = process.argv.includes('--dark');
const args = process.argv.slice(2).filter(a => a !== '--admin' && a !== '--dark');
const keys = args.length ? args : Object.keys(pages);
const browser = await chromium.launch();
const contextOptions = {
  // narrow enough that the content column is close to the docs column width, so UI text isn't shrunk much
  viewport: { width: VIEWPORT_WIDTH, height: 900 },
  deviceScaleFactor: 2,
  ignoreHTTPSErrors: true,
  colorScheme: dark ? 'dark' : 'light',
  locale: 'en-US',
};
const ctx = await browser.newContext({ ...contextOptions, storageState: STATE_PATH });
// logged-out context for the login and password reset pages
const anonCtx = await browser.newContext(contextOptions);

// a selector that's gone should fail the shot quickly, not after Playwright's 30 seconds
for (const c of [ctx, anonCtx]) { c.setDefaultTimeout(8000); c.setDefaultNavigationTimeout(40000); }

// never let a shot change anything on the demo server
for (const c of [ctx, anonCtx]) await c.route('**/*', route => (route.request().method() === 'GET' ? route.continue() : route.abort()));

// the demo's own account strip on the right takes width from the panel, a real server doesn't have it
if (admin) for (const c of [ctx, anonCtx]) await c.addInitScript(() => {
  new MutationObserver(() => {
    const html = document.documentElement;
    if (html?.classList.contains('demo-on')) html.classList.remove('demo-on');
    document.querySelectorAll('.demo-bar').forEach(e => { if (e.style.display !== 'none') e.style.display = 'none'; });
  }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
});

// main column from the top down to the lowest visible leaf element, so min-height containers don't add empty space
async function contentBox(page, from = 'main') {
  return page.evaluate(from => {
    const main = document.querySelector('main');
    const start = document.querySelector(from) || main;
    const m = main.getBoundingClientRect();
    let bottom = 0;
    for (const el of main.querySelectorAll('*')) {
      if (el.children.length && !['BUTTON', 'SELECT', 'TEXTAREA', 'TABLE', 'svg', 'CANVAS', 'IMG'].includes(el.tagName)) continue;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none' || cs.position === 'fixed') continue;
      bottom = Math.max(bottom, r.bottom);
    }
    const top = start.getBoundingClientRect().top;
    return { x: m.x, y: top, width: m.width, height: Math.min(bottom + 32, m.bottom) - top };
  }, from);
}

// bottom of the page header when it has its own background, 0 otherwise
async function headerBottom(page) {
  return page.evaluate(() => {
    for (let el = document.querySelector('main h1'); el && el.tagName !== 'MAIN'; el = el.parentElement) {
      const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      if (r.height < 400 && (cs.backgroundImage !== 'none' || !/rgba?\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor))) return r.bottom;
    }
    return 0;
  });
}

// union of the from/to element boxes plus padding, clamped to the content area
async function cropBox(page, crop) {
  // a fixed part of the window, for menus and dialogs that open over the page
  if (crop.box) { const [x, y, width, height] = crop.box; return { x, y, width, height }; }
  if (crop === 'content') return contentBox(page);
  if (crop.content) {
    const box = await contentBox(page, crop.content);
    if (crop.maxHeight) box.height = Math.min(box.height, crop.maxHeight);
    return box;
  }
  const { from, to, pad = 0, fromTop = false, clamp = true, height, right = false } = crop;
  const boxes = [];
  for (const sel of [from, to].filter(Boolean)) {
    const box = await page.locator(sel).first().boundingBox();
    if (!box) throw new Error(`nothing visible for selector: ${sel}`);
    boxes.push(box);
  }
  // pages outside the panel layout (login, password reset) have no main, so fall back to the whole page
  const main = (await page.locator('main').first().count()) ? await page.locator('main').first().boundingBox() : { x: 0, y: 0, width: VIEWPORT_WIDTH, height: 1e5 };
  // fromTop: start at the top of main, and only the `to` element sets the bottom
  if (fromTop) boxes.splice(0, 1, { x: main.x, y: main.y, width: main.width, height: 0 });
  // clamp: false for content drawn outside main, like the GoAccess report
  const x1 = Math.max(clamp ? main.x : 0, Math.min(...boxes.map(b => b.x)) - pad);
  const y1 = Math.max(clamp ? main.y : 0, Math.min(...boxes.map(b => b.y)) - pad);
  // right: run to the right edge of main, for elements whose text is narrower than their card
  const x2 = right ? main.x + main.width : Math.min(main.x + main.width, Math.max(...boxes.map(b => b.x + b.width)) + pad);
  const y2 = height ? y1 + height : Math.max(...boxes.map(b => b.y + b.height)) + pad;
  // the padding must not reach into the dark page header above
  const head = await headerBottom(page);
  const top = boxes[0].y >= head - 1 && y1 < head + 8 ? Math.min(head + 8, boxes[0].y) : y1;
  return { x: x1, y: top, width: x2 - x1, height: y2 - top };
}

let failed = 0;
const jobs = [];
for (const arg of keys) {
  // page:shot1,shot2 retakes just those shots, e.g. ones that need a test server
  const [key, only] = arg.split(':');
  const def = pages[key];
  if (!def) {
    console.error(`unknown page: ${key}`);
    failed++;
    continue;
  }
  for (const shot of def.shots) {
    if (!only || only.split(',').includes(shot.name)) jobs.push({ key, def, shot });
  }
}
// PAGES=3 keeps that many pages open at once
async function worker() {
  for (let job; (job = jobs.shift()); ) {
    const { key, def, shot } = job;
    const page = await (def.anonymous ? anonCtx : ctx).newPage();
    try {
      // init runs before any page script, e.g. to set the theme in localStorage
      // every shot starts in light mode unless its init() says otherwise
      await page.addInitScript(theme => {
        localStorage.setItem('color-theme', theme);
        // a tour started by one shot must not carry over into the next
        for (const k of Object.keys(localStorage)) if (/tour/i.test(k)) localStorage.removeItem(k);
      }, dark ? 'dark' : 'light');
      if (def.init) await page.addInitScript(def.init);
      await page.goto(BASE_URL + (shot.url || def.url), { waitUntil: 'domcontentloaded' });
      if (!def.anonymous && new URL(page.url()).pathname.startsWith('/login')) throw new Error(`session expired, run \`node login.mjs${admin ? ' --admin' : ''}\` again`);
      await page.waitForLoadState('load');
      await page.waitForTimeout(800);
      // the page must be tall enough that crops below the fold still render
      // shots with fixed-height UI (drawers, editors) keep a set viewport instead of growing to the page height
      const height = shot.viewportHeight || Math.max(900, await page.evaluate(() => document.documentElement.scrollHeight));
      await page.setViewportSize({ width: shot.viewportWidth || VIEWPORT_WIDTH, height });
      // shot setup first, some pages look rows up by their real names while loading data
      // park the mouse first so a hover set up in prepare() survives
      await page.mouse.move(0, 0);
      // before: page-wide setup the shot's own steps depend on, like dropping rows that aren't fixtures
      if (def.before) await def.before(page);
      if (shot.before) await shot.before(page);
      if (shot.prepare) await shot.prepare(page);
      if (def.prepare) await def.prepare(page);
      await globalPrepare(page);
      if (admin) await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.children.length < 6 && /^\s*Turn on two-factor authentication/.test(e.textContent)).forEach(e => { for (let x = e; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).position === 'fixed') { x.style.display = 'none'; break; } }));
      // as: a second entry for the same docs page, like one shot on another server, writes the same files
      const out = join(OUT_DIR, `${def.out || `${def.as || key}-`}${shot.name}${dark ? '_dark' : ''}.png`);
      mkdirSync(dirname(out), { recursive: true });
      const clip = shot.crop ? await cropBox(page, shot.crop) : undefined;
      await page.screenshot({ path: out, clip, animations: 'disabled', caret: 'hide' });
      console.log(`ok   ${out}`);
      if (process.env.AUDIT) console.log('  seen ' + (await page.evaluate(() => {
        const t = document.body.innerText + ' ' + [...document.querySelectorAll('input,textarea,select')].filter(i => i.offsetParent && i.type !== 'password').map(i => i.value).join(' ');
        const names = t.match(/[\w.+-]*@?[\w-]+(\.[\w-]+)*\.(com|org|net|rs|io|dev|test|localhost|xyz)\b/gi) || [];
        const long = t.match(/\b[A-Za-z0-9_-]{24,}\b/g) || [], ips = t.match(/\b\d+\.\d+\.\d+\.\d+\b/g) || [];
        return [...new Set([...names.filter(n => !/example\.(com|org|net)$/.test(n)), ...long, ...ips.filter(i => !/^(203\.0\.113|127\.|0\.0|10\.|172\.)/.test(i))])].slice(0, 25).join(' ');
      })));
    } catch (err) {
      failed++;
      console.error(`FAIL ${key}-${shot.name}: ${err.message}`);
    } finally {
      await page.close();
    }
  }
}
await Promise.all(Array.from({ length: Number(process.env.PAGES) || 1 }, worker));
await browser.close();
process.exit(failed ? 1 : 0);
