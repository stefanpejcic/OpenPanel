// OpenAdmin screenshot manifest: one entry per docs/admin page, same conventions as shots.mjs
export const BASE_URL = process.env.ADMIN_URL || 'https://demo.openpanel.com:2087';
// a server other than the demo gets its own session file
export const STATE_PATH = process.env.ADMIN_URL ? `.auth/admin_state_${new URL(process.env.ADMIN_URL).hostname}.json` : '.auth/admin_state.json';
export const OUT_DIR = process.env.OUT_DIR || '../../static/img/openadmin-screenshots';
// below 1200px the admin header's resource bar is pinned to the bottom of the screen
export const VIEWPORT_WIDTH = 1280;

import { rename, all, click, fill, fillVisible, selectFirst, maskIPs, hideNotices, hideText, markCard, tab, markSection, markSectionId, clickAlpine, bulkSelect, onlyRows, fitBulkBar, firstRows } from './helpers.mjs';

// the server's own uploaded logo is replaced with the OpenPanel one in the branding shot
const DOCS_LOGO = 'data:image/svg+xml;base64,' + (await import('node:fs')).readFileSync(new URL('../../static/img/logo.svg', import.meta.url)).toString('base64');
const showDocsLogo = page => page.evaluate(src => document.querySelectorAll('img[alt="Logo Preview"], img[alt="Dark logo preview"]').forEach(i => { i.src = src; }), DOCS_LOGO);

// demo host names and addresses -> example ones
const DEMO_NAMES = {
  // the e2e test server, longer names first so the short ones don't match inside them
  stefan2stefan2: 'anna',
  testinguser2: 'lucas',
  e2elocal: 'admin',
  dashmail: 'oliver',
  dashdb: 'sofia',
  dashftp: 'nina',
  dashbox: 'peter',
  dashdom: 'laura',
  'daliradi.com': 'mycafe.com',
  'wrerrw@': 'info@',
  daliradi_com: 'mycafe_com',
  _tests_openpanel_org: '_example_com',
  'localhost/openpanel-before': 'docker.io/library/redis',
  'github-actions-e2e': 'admin@example.com',
  'quota-test@': 'sales@',
  'playwright.git.tests': 'server.example.com',
  'server.tests.openpanel.org': 'server.example.com',
  fervent_hofstadter3: 'owner',
  ' (test)': '',
  // op-alma-ce test VM used for the Security center
  'sub.cetest1.com': 'blog.example.com',
  'cetest1.com': 'example.com',
  'panel.localhost': 'server.example.com',
  'quick_falcon4': 'admin',
  // second test server used for pages the demo can't show
  '185.7.32.112': '203.0.113.10',
  'stefan.openpanel.org': 'server.example.com',
  'petar.openpanel.org': 'server2.example.com',
  'lazar.openpanel.org': 'server3.example.com',
  'asdadsadsadasdas@': 'info@',
  'asdadsadsdasdas@': 'info@',
  'assaasas@': 'sales@',
  'dsffds@': 'support@',
  'newone@': 'john@',
  'ftpdemo@static.test.rs': 'ftpuser@example.com',
  'static-custom-root': 'example.com',
  'example.test.rs': 'example.com',
  'proba.com': 'example.org',
  varnish2: 'lucas',
  'sfdddfdf@': 'support@',
  'shop.test.rs': 'shop.example.com',
  'ols.test.rs': 'store.example.com',
  ols_test_rs: 'store_example_com',
  example_test_rs: 'example_com',
  olstest: 'emma',
  // bulk action fixtures on the test server
  bulkuser: 'maria',
  'bulk@example.com': 'maria@example.com',
  'stefan@test.rs': 'john@example.com',
  stefan: 'administrator',
  tmpuser1: 'olivia',
  'tmp1@example.com': 'olivia@example.com',
  bulkadmin1: 'support_admin',
  bulkadmin2: 'billing_admin',
  bulkres1: 'webagency',
  bulkres2: 'hostpro',
  // reseller package fixtures on the test server
  tstreseller29428: 'webagency',
  tstreseller59185: 'hostpro',
  probaproba: 'designstudio',
  bulkplan1: 'Starter plan',
  bulkplan2: 'Business plan',
  'Bulk test': 'Small sites',
  ecstatic_hofstadter9: 'owner',
  'root@stefan': 'root@server',
  'website-builder.tests.openpanel.org': 'portfolio.example.com',
  'redirect.tests.openpanel.org': 'old.example.com',
  'python.tests.openpanel.org': 'api.example.com',
  'nodejs.tests.openpanel.org': 'app.example.com',
  'files.tests.openpanel.org': 'files.example.com',
  'php.tests.openpanel.org': 'shop.example.com',
  'to-be-removed.com': 'example.net',
  'anotheruser.com': 'maria-design.com',
  testinguser: 'john',
  anotheruser: 'maria',
  dorotea: 'agency',
  wpxss: 'shopowner',
  'test@test.com': 'john@example.com',
  musing_johnson7: 'owner',
  'dorotea.': 'agency.',
  'wp.tests.openpanel.org': 'blog.example.com',
  'tests.openpanel.org': 'example.com',
  'demo.openpanel.com': 'server.example.com',
  'demo.openpanel.org': 'example.com',
  'server.pejcic.rs': 'server.example.com',
  'agency.rs': 'agency.example.com',
  'agency.com': 'agency.example.net',
  'agency.eu': 'agency.example.org',
  'agency.net': 'studio.example.com',
  'agency.us': 'news.example.com',
  'shopowner.com': 'store.example.com',
  'maria-design.com': 'maria.example.com',
};

// a real account on a test server, its name, domains and owner email become example ones
const SHOT_USER = process.env.SHOT_USER || 'testinguser';
const realUser = async page => {
  await page.evaluate(user => {
    const swaps = [
      [/[\w.+-]+@netops\.com|[\w.+-]+@pejcic\.rs/g, 'john@example.com'],
      [/\bserver\.pejcic\.rs\b/g, 'server.example.com'],
      [/\b[\w-]+\.(?:pejcic|unl|netops)\.(?:rs|com)\b/g, 'blog.example.com'],
      [/\b(?:pejcic|unl|netops)\.(?:rs|com)\b/g, 'example.com'],
      [new RegExp(`\\b${user}\\b`, 'g'), 'john'],
    ];
    const swap = s => swaps.reduce((t, [re, to]) => t.replace(re, to), s);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode()); ) {
      const next = swap(n.textContent);
      if (next !== n.textContent) n.textContent = next;
    }
    document.querySelectorAll('input:not([type=hidden]), textarea').forEach(i => { if (i.value) i.value = swap(i.value); });
  }, SHOT_USER);
};

// leftover test resellers on the test server, shown under friendly names
const RESELLERS = { tstreseller95420: 'webagency', tstreseller53770: 'hostpro', tstreseller62586: 'designstudio' };

// the dashboard fills news, system info and the chart over ajax after load
const dashboardLoaded = async page => {
  await page.waitForFunction(() => {
    const news = document.getElementById('news-content');
    const imgs = news ? [...news.querySelectorAll('img')] : [];
    const host = document.getElementById('system-hostname');
    return imgs.length > 0 && imgs.every(i => i.complete && i.naturalWidth > 0) && host && host.textContent.trim().length > 0;
  }, null, { timeout: 30000 }).catch(() => {});
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(3000);
};

// runs on every shot after its own prepare(), so selectors there can still use the real names
// API keys and tokens shown in settings fields
const maskSecrets = async page => {
  await page.evaluate(() => {
    document.querySelectorAll('main input, main textarea').forEach(i => {
      if (/secret|site_?key|api_?key|token|license_?key/i.test(i.name + ' ' + i.id) && i.value.length > 12) i.value = 'x'.repeat(24);
      if (/AIza[\w-]{20,}|\b(sk|pk|key|tok)[_-][\w-]{16,}/.test(i.value)) i.value = i.value.replace(/AIza[\w-]{20,}/g, 'AIzaSy-your-api-key').replace(/\b(sk|pk|key|tok)[_-][\w-]{16,}/g, '$1_xxxxxxxxxxxxxxxx');
    });
  });
};

// the demo is built from main and keeps the old version label until a release is out: RELEASE=2.2.0 OLD_RELEASE=2.1.3
const releaseVersion = async page => {
  const { RELEASE, OLD_RELEASE } = process.env;
  if (RELEASE && OLD_RELEASE) await rename({ [OLD_RELEASE]: RELEASE }, 'body')(page);
};

// SSH public keys and who they belong to
const maskKeys = async page => {
  await page.evaluate(() => {
    const swap = s => s.replace(/AAAA[\w+/]{30,}={0,2}([ \t]+[\w.@-]+)?/g, (m, who) => 'AAAAC3NzaC1lZDI1NTE5AAAAIExampleExampleExampleExampleExample' + (who ? ' admin@example.com' : '')).replace(/[\w.+-]+@(pejcic\.rs|netops\.com|gmail\.com)/g, 'admin@example.com');
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) { const t = swap(n.textContent); if (t !== n.textContent) n.textContent = t; }
    document.querySelectorAll('input:not([type=hidden]), textarea').forEach(i => { if (i.value && swap(i.value) !== i.value) i.value = swap(i.value); });
  });
};

// an offline demo server shows the raw connection error, a plain Offline is enough
const plainOffline = page => page.evaluate(() => {
  const w = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode()); ) n.textContent = n.textContent.replace(/\s*[(:]?\s*Post "https:[^)]*?timeout\)?/, '');
});

const wait = ms => page => page.waitForTimeout(ms);

// tag the white card around the h2 that starts with this text
const cardOf = title => page => page.evaluate(title => {
  let el = [...document.querySelectorAll('main h2')].find(h => h.offsetParent && h.textContent.trim().startsWith(title));
  const width = document.querySelector('main').getBoundingClientRect().width;
  const clear = c => /transparent|, 0\)$/.test(c);
  while (el && el.tagName !== 'MAIN' && !(el.getBoundingClientRect().width > width * 0.55 && (!clear(getComputedStyle(el).backgroundColor) || getComputedStyle(el).borderTopWidth !== '0px'))) el = el.parentElement;
  if (!el || el.tagName === 'MAIN') throw new Error('no card for ' + title);
  el.setAttribute('data-shot', 'card');
}, title);

// rows selected with the bulk actions bar put back under the table, same as the panel's bulkShot in shots.mjs
// action opens that action's confirm step, field picks what to change on inputs like the plan Update, value fills the input
const bulkShot = (table, keys, alt, { name = 'bulk', keep, rows, wait, action, field, value } = {}) => ({
  name,
  alt,
  prepare: all(
    ...(wait ? [async page => { await page.waitForTimeout(wait); }] : []),
    ...(keep ? [onlyRows(table, keep)] : []),
    ...(rows ? [firstRows(table, rows)] : []),
    bulkSelect(keys),
    ...(action ? [click(`[data-bulk-action="${action}"]`)] : []),
    ...(field ? [async page => { await page.selectOption('#bulk-actions-bar select[aria-label="What to change"]', field); await page.waitForTimeout(300); }] : []),
    ...(value != null ? [async page => {
      const el = page.locator(`[data-bulk-input="${action}"]`);
      if ((await el.evaluate(e => e.tagName)) === 'SELECT') await el.selectOption(value);
      else await el.fill(value);
    }] : []),
    fitBulkBar(table),
  ),
  crop: { from: `${table} thead`, to: '#bulk-actions-bar' },
});

// /domains/ratelimit loads usage after the page, refresh it so the cached numbers don't lag behind the test traffic
const rlUsage = async page => {
  await page.locator('main button:has-text("Refresh")').click();
  await page.waitForFunction(() => !document.body.innerText.includes('Reading access logs'), null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(600);
};

// the test server's postfwd.cf has one rule twice and no live counters, drop the copy and give the rows a believable hourly count
const dlRows = async page => {
  await page.evaluate(() => {
    const seen = new Set();
    const usage = { 'example.test.rs': 37, 'ols.test.rs': 86 };
    document.querySelectorAll('#domain_limits_table tbody tr[data-domain]').forEach(tr => {
      const d = tr.dataset.domain;
      if (seen.has(d)) { tr.nextElementSibling?.remove(); tr.remove(); return; }
      seen.add(d);
      if (usage[d] != null) Alpine.$data(tr).current = usage[d];
    });
    const left = seen.size;
    const footer = [...document.querySelectorAll('main p')].find(p => p.textContent.includes('Showing'));
    if (footer) footer.innerHTML = `Showing <span class="font-medium text-gray-900 dark:text-gray-50">${left}</span> of ${left}`;
  });
  await page.waitForTimeout(300);
};

// the test server has one throwaway database, show a few realistic ones instead
const dbRows = async page => {
  await page.evaluate(() => {
    const tbody = document.querySelector('#databases_table tbody');
    const first = tbody && tbody.querySelector('tr:has(td + td)');
    if (!first) return;
    const set = (row, name, tables, size) => {
      const cells = row.querySelectorAll('td');
      const old = cells[0].textContent.trim();
      cells[0].textContent = name;
      cells[3].textContent = tables;
      cells[4].textContent = size;
      row.querySelectorAll('[title]').forEach(el => el.title = el.title.split(old).join(name));
    };
    const extra = [['shop', '58', '41.3 MB'], ['crm', '24', '6.8 MB']];
    for (const [name, tables, size] of extra) set(tbody.appendChild(first.cloneNode(true)), name, tables, size);
    set(first, 'wp_blog', '12', '3.2 MB');
    const h2 = document.querySelector('main h2');
    if (h2) h2.innerHTML = '<b>3</b> databases across <b>1</b> user, <b>51.3 MB</b> in total.';
  });
};

// wait for the DNS checks to come back over ajax
const deliverabilityRows = async page => {
  await page.waitForSelector('#deliverability_table tbody tr.group', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(500);
};

const trackRows = async page => {
  await page.waitForSelector('#track_table tr.track-row', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(500);
};

// avatar letter follows the renamed username, and the autofocused sidebar search shouldn't show its focus ring
const tidyShell = async page => {
  await page.evaluate(() => {
    const name = document.querySelector('#user-btn-info .select-text');
    const avatar = document.querySelector('#user-btn-info [aria-hidden="true"]');
    if (name && avatar && avatar.textContent.trim().length === 1) avatar.textContent = name.textContent.trim().charAt(0).toUpperCase();
    // avatars in lists: the letter of the renamed account, and no Gravatar pictures
    document.querySelectorAll('.us-av').forEach(a => {
      a.querySelector('img')?.remove();
      const n = a.nextElementSibling?.textContent.trim();
      if (n && a.dataset.l) a.dataset.l = n[0].toUpperCase();
    });
    const el = document.activeElement;
    if (el && el.matches('aside input, nav input') && !el.value) el.blur();
  });
};

// a real test server has dozens of rows and what test runs left behind, a shot needs a handful
const MAX_ROWS = 12;
const tidyServer = async page => {
  await page.evaluate(max => {
    document.querySelectorAll('[role=alert].h-fit.min-h-16').forEach(t => { if (!t.closest('[data-keep]')) t.remove(); });
    for (const table of document.querySelectorAll('main table')) {
      const rows = [...table.querySelectorAll(':scope > tbody > tr')];
      rows.filter(r => /<none>/.test(r.textContent)).forEach(r => r.remove());
      const shown = [...table.querySelectorAll(':scope > tbody > tr')].filter(r => r.offsetParent);
      if (shown.length > max + 3) shown.slice(max).forEach(r => r.remove());
    }
    document.querySelectorAll('main textarea').forEach(t => { if (/\bpw[ -]?\w*[ -]?\d{4,}/i.test(t.value)) t.value = ''; });
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode()); ) {
      const next = n.textContent.replace(/tstreseller\d+/g, 'webagency').replace(/\bpwrp\d+/g, 'reseller_starter').replace(/PW reseller \d+/g, '1 account, 20 GB').replace(/\bpw\d+@pwmail\d+\.tests\.openpanel\.org/g, 'john@example.com').replace(/\((?=[^)]*\b(?:pw|e2e)\w*)[^)]*, last login/g, '(administrator, last login');
      if (next !== n.textContent) n.textContent = next;
    }
  }, MAX_ROWS);
};

export const globalPrepare = all(tidyServer, maskKeys, rename(DEMO_NAMES, 'body'), maskIPs('body'), hideNotices, maskSecrets, tidyShell, releaseVersion);

// AI & bot control on a real server: every domain, owner, path and address becomes an example one, and only the first rows of each table stay
const fakeBotControl = async page => {
  // visitor addresses first, the network column is written over afterwards so maskIPs doesn't touch it again
  await maskIPs()(page);
  await page.evaluate(() => {
    const words = ['shop', 'blog', 'news', 'store', 'docs', 'app', 'travel', 'photos', 'forum', 'events', 'studio', 'market', 'media', 'portal', 'games', 'jobs', 'music', 'food', 'garden', 'sport'];
    const fakeDomains = ['example.com', 'example.org', 'example.net'].flatMap(tld => words.map(w => `${w}.${tld}`));
    const fakeUsers = ['john', 'anna', 'lucas', 'maria', 'david', 'sofia', 'peter', 'emma', 'mark', 'olivia', 'paul', 'nina'];
    const fakePaths = ['/shop/', '/blog/', '/contact/', '/products/', '/about/', '/category/news/', '/cart/', '/checkout/', '/my-account/', '/search/'];
    const keepPath = p => p === '/' || /^\/(wp-login\.php|xmlrpc\.php|wp-cron\.php|robots\.txt|favicon\.ico|sitemap[^/]*\.xml|\.env|\.git\/config|wp-admin\/[a-z-]*\.php|wp-admin\/|wp-json\/?|feed\/?)$/.test(p);
    const main = document.querySelector('main');
    // every real domain the page names: the policy table, the domain picker and the hit URLs
    const domains = new Set();
    const policy = [...main.querySelectorAll('section')].find(s => /Per-site AI crawler policies/.test(s.querySelector('h2')?.textContent || ''));
    policy?.querySelectorAll('tbody tr').forEach(tr => { const d = tr.querySelector('td a')?.textContent.trim(); if (d) domains.add(d); });
    main.querySelectorAll('select option').forEach(o => { if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(o.textContent.trim())) domains.add(o.textContent.trim()); });
    const domainMap = new Map([...domains].sort((a, b) => b.length - a.length).map((d, i) => [d, i < fakeDomains.length ? fakeDomains[i] : `site${i + 1}.example.com`]));
    const swapDomains = s => { for (const [from, to] of domainMap) s = s.split(from).join(to); return s; };
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode()); ) { const next = swapDomains(n.textContent); if (next !== n.textContent) n.textContent = next; }
    main.querySelectorAll('a[href]').forEach(a => { a.href = swapDomains(a.getAttribute('href')); });
    // owners only live in the policy table's second column
    const userMap = new Map();
    policy?.querySelectorAll('tbody tr').forEach(tr => {
      const td = tr.querySelectorAll('td')[1];
      const u = td?.textContent.trim();
      if (!u || u === '-') return;
      if (!userMap.has(u)) userMap.set(u, fakeUsers[userMap.size % fakeUsers.length]);
      td.textContent = userMap.get(u);
    });
    // site specific paths in Top hit URLs give the site away, common ones stay
    const tableWith = head => [...main.querySelectorAll('table')].find(t => [...t.querySelectorAll('thead th')].some(th => th.textContent.trim() === head));
    const urlTable = tableWith('Target');
    let k = 0;
    urlTable?.querySelectorAll('tbody tr').forEach(tr => {
      const td = tr.querySelector('td');
      if (!td) return;
      const t = td.textContent.trim();
      const slash = t.indexOf('/');
      const host = slash >= 0 ? t.slice(0, slash) : '', path = slash >= 0 ? t.slice(slash) : t;
      if (!keepPath(path)) td.textContent = host + fakePaths[k++ % fakePaths.length];
    });
    // networks: maskIPs misses an IPv6 prefix ending in "::", every network gets a documentation range
    let v4 = 0, v6 = 0;
    tableWith('Network')?.querySelectorAll('tbody tr').forEach(tr => {
      const td = tr.querySelector('td');
      const t = td?.textContent.trim() || '';
      if (t.includes(':')) td.textContent = `2001:db8:${(++v6).toString(16)}::/48`;
      else if (/^\d+\.\d+\.\d+\.\d+/.test(t)) td.textContent = `198.51.100.${++v4 * 8}` + (t.includes('/') ? '/' + t.split('/')[1] : '');
    });
    // the screenshot shows the controls as they are when the module is on
    policy?.querySelectorAll('select[disabled]').forEach(s => s.removeAttribute('disabled'));
    main.querySelectorAll('table').forEach(t => [...t.querySelectorAll('tbody tr')].slice(8).forEach(tr => tr.remove()));
  });
};

// the demo never updates itself, show the choice a new server has; nothing is saved
const updatesCard = title => async page => {
  await page.evaluate(() => {
    const all = [...document.querySelectorAll('main input[type=radio]')][0];
    all?.click();
    const off = [...document.querySelectorAll('main *')].find(e => !e.children.length && e.textContent.trim() === 'Off');
    if (off) off.textContent = 'All versions';
  });
  await cardOf(title)(page);
};

export const pages = {
  'accounts/users': {
    url: '/users',
    shots: [
      { name: 'list', alt: 'Users page listing OpenPanel accounts with their status, plan, memory, CPU, disk and inodes usage and the Impersonate button', viewportWidth: 1440, crop: 'content' },
      {
        name: 'columns',
        alt: 'Show Columns menu of the Users table with a toggle for each column, including 2FA and Passkeys',
        prepare: click('#dropdownToggleButton', 600),
        crop: { from: '#dropdownToggleButton', to: '#dropdownToggle', pad: 12 },
      },
      { name: 'new', url: '/user/new', alt: 'Create New user form with username, email, password, webserver, database type and hosting plan', prepare: fillVisible(['john', 'john@example.com']), crop: 'content' },
      { name: 'stats', url: '/users/testinguser#stats', alt: 'Overview tab of a user with gauges for storage, inodes, CPU and memory usage', prepare: async page => { await page.waitForTimeout(2500); }, crop: { content: 'main', maxHeight: 760 } },
      {
        name: 'history',
        url: '/users/testinguser#usage',
        alt: 'Resource usage tab of a user with the past CPU, memory and tasks, and the View raw and Download buttons',
        prepare: async page => { await page.waitForTimeout(3000); },
        crop: { content: 'main', maxHeight: 760 },
      },
      {
        name: 'info',
        url: '/users/testinguser',
        alt: 'User details on the Overview tab: username, email, plan, locale, 2FA status, IP address, location, server, docker context and setup time',
        prepare: async page => { await page.waitForTimeout(2000); },
        crop: { from: 'main span:text-is("Username")', to: 'main span:text-is("Custom message")', pad: 16, right: true },
      },
      {
        name: 'transfer',
        url: '/users/testinguser#export',
        alt: 'Transfer to another server form on the Export tab with the remote server, SSH credentials and the Live Transfer option',
        prepare: async page => {
          await page.waitForTimeout(2000);
          await page.locator('main button:has-text("Transfer to another server")').click();
          await page.waitForTimeout(600);
        },
        crop: 'content',
      },
      { name: 'services', url: '/users/testinguser#services', alt: 'Services tab listing the user containers with their CPU and memory usage, PIDs and actions', prepare: async page => { await page.waitForTimeout(2500); }, crop: { content: 'main', maxHeight: 760 } },
      { name: 'storage', url: '/users/testinguser#storage', alt: 'Storage tab with the user volumes, containers and images from docker system df', prepare: async page => { await page.waitForFunction(() => /Used by this account/.test(document.querySelector('main').innerText), null, { timeout: 40000 }); await page.waitForTimeout(600); }, crop: { content: 'main', maxHeight: 1250 } },
      { name: 'permissions', url: '/users/testinguser#permissions', alt: 'Permissions tab where the enabled OpenPanel features follow the plan or are set per user', prepare: async page => { await page.waitForTimeout(2500); }, crop: { from: 'main', to: `main [x-show="activeTab === 'permissions'"] table tbody tr:nth-of-type(6)`, fromTop: true } },
      { name: 'activity', url: '/users/testinguser#activity', alt: 'Activity Log tab with the date and the action performed', prepare: async page => { await page.waitForTimeout(2500); }, crop: { from: 'main', to: `main [x-show="activeTab === 'activity'"] table tbody tr:nth-of-type(8)`, fromTop: true } },
      { name: 'logins', url: '/users/testinguser#logins', alt: 'Login Log tab with the date, country and IP address of each login', prepare: async page => { await page.waitForTimeout(2500); }, crop: { from: 'main', to: `main [x-show="activeTab === 'logins'"] table tbody tr:nth-of-type(8)`, fromTop: true } },
      { name: 'export', url: '/users/testinguser#export', alt: 'Export tab with the Generate full account backup option and the list of existing backups', prepare: async page => { await page.waitForTimeout(2500); }, crop: 'content' },
      { name: 'suspend', url: '/users/testinguser#suspend', alt: 'Suspend tab asking to type the username before suspending the account', prepare: all(async page => { await page.waitForTimeout(2500); }, fillVisible(['testinguser'])), crop: 'content' },
      { name: 'delete', url: '/users/testinguser#delete', alt: 'Delete tab asking to type the username before deleting the account permanently', prepare: all(async page => { await page.waitForTimeout(2500); }, fillVisible(['testinguser'])), crop: 'content' },
    ],
  },
  '001_dashboard': {
    url: '/dashboard',
    prepare: dashboardLoaded,
    shots: [
      { name: 'window', alt: 'OpenAdmin dashboard with the summary bar and the User Activity, Latest News, System Information and Resource Usage widgets', viewportHeight: 860 },
      { name: 'summary', alt: 'Summary bar with the number of nodes, containers, users, domains, websites, packages and emails', crop: { from: '#tour-quick-summary', pad: 12 } },
      { name: 'activity', alt: 'User Activity widget with the latest actions of all OpenPanel users', crop: { from: '#tour-user-activity', pad: 12 } },
      { name: 'news', alt: 'Latest News widget with articles from the OpenPanel blog', prepare: async page => { await page.waitForTimeout(2000); }, crop: { from: '#tour-latest-news', pad: 12 } },
      { name: 'sysinfo', alt: 'System Information widget with hostname, IPv4 address, OS, OpenPanel version, server time, kernel, CPU, uptime, processes and package updates', viewportWidth: 1600, crop: { from: '#tour-system-info', pad: 12 } },
      { name: 'usage', alt: 'Resource Usage widget with a chart of CPU and RAM usage over the last hour and the View history link', prepare: async page => { await page.waitForTimeout(7000); }, viewportHeight: 1600, crop: { from: '#tour-usage-graphs', pad: 12 } },
      { name: 'tasks', alt: 'Tasks widget with the currently running background tasks and the View all link', crop: { from: '#tour-tasks', pad: 12 } },
      {
        name: 'logout',
        alt: 'Account menu opened from the username in the bottom-left corner of the sidebar, with the Sign out option',
        prepare: async page => {
          await page.locator('[data-sidebar=footer] button').last().click();
          await page.waitForTimeout(500);
          // the test server's admin shows as the demo one
          await page.evaluate(() => {
            const footer = document.querySelector('[data-sidebar=footer]');
            const walk = document.createTreeWalker(footer, NodeFilter.SHOW_TEXT);
            for (let n; (n = walk.nextNode());) {
              if (n.nodeValue.trim() === 'pwsuite') n.nodeValue = n.nodeValue.replace('pwsuite', 'administrator');
              else if (n.nodeValue.trim() === 'P') n.nodeValue = n.nodeValue.replace('P', 'A');
            }
          });
        },
        viewportHeight: 860,
        crop: { from: '#popup-menu', to: '[data-sidebar=footer]', clamp: false, pad: 2 },
      },
      {
        name: 'shortcuts',
        alt: 'Keyboard shortcuts dialog opened with ?, listing the key combinations for OpenAdmin pages',
        prepare: async page => {
          await page.evaluate(() => document.activeElement?.blur());
          await page.keyboard.type('?');
          await page.waitForTimeout(800);
          await page.evaluate(() => [...document.querySelectorAll('[x-show="showHelp"] *')].find(e => e.hasAttribute('@click.outside')).setAttribute('data-shot', 'dialog'));
        },
        viewportHeight: 860,
        crop: { from: '[data-shot=dialog]', clamp: false, pad: 0 },
      },
      {
        name: 'sse',
        alt: 'Resource usage bar in the top-right corner of OpenAdmin with the load details open',
        prepare: async page => {
          await page.waitForTimeout(2500);
          await page.locator('#sse_load').hover();
          await page.waitForTimeout(700);
        },
        viewportHeight: 700,
        crop: { from: '#tour-resource-usage', to: '#tooltip-sse_load', clamp: false, pad: 12, right: true },
      },
      {
        name: 'search',
        alt: 'OpenAdmin search opened from the top bar, with matching pages, users and websites',
        prepare: async page => {
          await page.keyboard.press('Control+k');
          await page.waitForTimeout(800);
          await page.keyboard.type('user', { delay: 80 });
          await page.waitForTimeout(5000);
        },
        viewportHeight: 760,
        crop: { box: [256, 64, 1024, 620] },
      },
      { name: 'menu', alt: 'OpenAdmin sidebar menu with the Accounts, Hosting Plans, Domains, Emails, Services, Security, Settings and Advanced sections', viewportHeight: 900, crop: { from: '#sidebar', clamp: false } },
    ],
  },
  // the demo is a multi-server master
  'multi-server/cluster': {
    url: '/server/cluster',
    before: wait(2500),
    out: 'multi-server/',
    shots: [
      { name: 'cluster-page', alt: 'Dashboard > Multi-server on the master with the totals and the Servers table', viewportWidth: 1600, viewportHeight: 900, prepare: plainOffline },
      { name: 'servers-table', alt: 'Servers table', viewportWidth: 1600, prepare: all(plainOffline, cardOf('Servers')), crop: { from: '[data-shot=card]', pad: 12 } },
      { name: 'add-server', alt: 'Add server section', prepare: cardOf('Add server'), crop: { from: '[data-shot=card]', pad: 12 } },
      { name: 'sync-settings', alt: 'Sync settings section', prepare: cardOf('Sync settings'), crop: { from: '[data-shot=card]', pad: 12 } },
      { name: 'move-account', alt: 'Move account form', prepare: cardOf('Move account'), crop: { from: '[data-shot=card]', pad: 12 } },
      { name: 'users-all-servers', url: '/users', alt: 'Users of all servers', viewportHeight: 900 },
      { name: 'services-all-servers', url: '/services', alt: 'Services of all servers', viewportHeight: 900 },
      { name: 'dashboard-cluster-widget', url: '/dashboard', alt: 'Cluster widget', viewportWidth: 1600, prepare: all(dashboardLoaded, plainOffline), viewportHeight: 1600, crop: { from: '#cluster-health-widget', pad: 12 } },
      { name: 'server-menu', url: '/dashboard', alt: 'Server menu', viewportHeight: 760, prepare: async page => {
        await page.mouse.click(120, 35);
        await page.waitForTimeout(900);
      }, crop: { box: [0, 0, 720, 480] } },
      { name: 'search-all-servers', url: '/dashboard', alt: 'Search results of all servers', viewportHeight: 760, prepare: async page => {
        await page.keyboard.press('Control+k');
        await page.waitForTimeout(800);
        await page.keyboard.type('shop', { delay: 80 });
        await page.waitForTimeout(5000);
      }, crop: { box: [256, 64, 1024, 620] } },
      { name: 'apply-all-servers', url: '/settings/defaults', alt: 'Apply on all servers', viewportHeight: 760, crop: { box: [256, 64, 1024, 270] } },
    ],
  },
  // the cluster widget only shows on a multi-server master, so it's shot on the test server
  '001_dashboard-cluster_demo': {
    as: '001_dashboard',
    url: '/dashboard',
    shots: [{ name: 'cluster', alt: 'Cluster widget', viewportWidth: 1600, viewportHeight: 1600, prepare: all(dashboardLoaded, plainOffline), crop: { from: '#cluster-health-widget', pad: 12 } }],
  },
  '001_dashboard-cluster_server': {
    as: '001_dashboard',
    url: '/dashboard',
    prepare: dashboardLoaded,
    shots: [
      {
        name: 'cluster',
        alt: 'Cluster widget with a problem notice, the master with its users, domains, version and notifications, a paused server and an offline one',
        prepare: all(async page => { await page.waitForSelector('#cluster-health-list li', { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(1500); }, rename({ lazar: 'server3.example.com' }, '#cluster-health-widget'), async page => {
          // the list scrolls inside a fixed-height grid cell, let it grow so every server is in the shot
          await page.evaluate(() => {
            const w = document.getElementById('cluster-health-widget');
            w.querySelector('#cluster-health-list').parentElement.style.overflow = 'visible';
            w.querySelector('#cluster-health-list').parentElement.style.maxHeight = 'none';
            document.querySelectorAll('#dashboard-widgets > [data-widget]').forEach(o => { if (o !== w) o.style.visibility = 'hidden'; });
            // the test cluster's offline slave reports a raw join error, keep it to a plain Offline
            w.querySelectorAll('*').forEach(e => { if (!e.children.length && /this server is not a cluster member/.test(e.textContent)) e.textContent = e.id === 'cluster-health-warning-text' ? 'server3.example.com: offline.' : 'Offline'; });
          });
          await page.waitForTimeout(300);
        }),
        viewportHeight: 1600,
        crop: { from: '#cluster-health-widget', to: '#cluster-health-list', clamp: false, pad: 12 },
      },
    ],
  },
  '001_dashboard_dark': {
    url: '/dashboard',
    init: () => localStorage.setItem('color-theme', 'dark'),
    prepare: dashboardLoaded,
    shots: [{ name: 'window', alt: 'OpenAdmin dashboard in dark mode', viewportHeight: 860 }],
  },
  '002_notifications': {
    url: '/notifications',
    shots: [{ name: 'list', alt: 'Notifications page listing recorded system alerts with the time, notification and details, and the Edit Settings, Pause notifications, Acknowledge All and Delete All buttons', crop: { from: 'main', to: 'main table tbody tr:nth-of-type(10)', fromTop: true } }],
  },
  license: {
    url: '/license',
    // the demo shows the real license owner, key and billing email
    prepare: async page => {
      await page.evaluate(() => {
        const w = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
        for (let n; (n = w.nextNode()); ) {
          n.textContent = n.textContent
            .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, 'billing@example.com')
            .replace(/(Owner:\s*)?Stefan Pejcic/g, (m, o) => (o || '') + 'John Doe');
        }
        // the demo has a free license, a paid one shows the support ticket button
        const a = document.getElementById('license-support-link');
        if (a?.dataset.paid) a.textContent = JSON.parse(a.dataset.paid)[1];
        const o = document.getElementById('license-owner');
        if (o) o.textContent = 'Licensed to John Doe, customer since May 5, 2026.';
        document.querySelectorAll('main input').forEach(i => { if (/^enterprise/i.test(i.value)) i.value = 'enterprise-0123456789abcdef'; });
      });
    },
    shots: [
      { name: 'key', alt: 'License page with the status, number of accounts, domains and websites, the owner, the servers and what the license includes', crop: { from: 'main', to: '#license-servers', fromTop: true, pad: 24 } },
      { name: 'support', alt: 'Server report section with the Generate report button', prepare: cardOf('Server report'), crop: { from: '[data-shot=card]', pad: 12 } },
    ],
  },
  'accounts/administrators': {
    url: '/administrators',
    shots: [
      { name: 'list', alt: 'Administrators page listing OpenAdmin users with their status, role, 2FA, passkeys and last login', crop: 'content' },
      {
        name: 'menu',
        alt: 'Edit menu of an administrator with the Rename and Change Password options',
        prepare: click('main button.account-menu-btn', 600),
        crop: { from: 'main table thead', to: '[role="menu"]:visible', pad: 12 },
      },
      { name: 'new', alt: 'Create New administrator form with the username and password fields', prepare: all(click('#tour-create-admin-btn', 600), fillVisible(['support_admin'])), crop: 'content' },
      { name: 'rename', url: `/administrators/rename/${process.env.ADMIN_USER || 'administrator'}`, alt: 'Rename administrator form with the new username field and the Change Username button', crop: 'content' },
      { name: 'password', url: `/administrators/password/${process.env.ADMIN_USER || 'administrator'}`, alt: 'Change Password form for an administrator', crop: 'content' },
    ],
  },
  'accounts/resellers': {
    url: '/resellers',
    shots: [{ name: 'list', alt: 'Resellers page with the reseller table columns and the Enable Resellers button', crop: 'content' }],
  },
  'plans/hosting_plans': {
    url: '/plans',
    shots: [
      { name: 'list', alt: 'User Packages page listing hosting plans with their memory, CPU, disk, inodes, port speed and other limits', crop: { from: 'main', to: 'main table tbody tr:last-of-type', fromTop: true, pad: 24 } },
      { name: 'menu', alt: 'Row menu of a hosting plan that is in use, with the Edit option', prepare: async page => { await page.locator('main button.plan-menu-btn[data-plan-id="1"]').first().evaluate(el => el.click()); await page.waitForTimeout(600); }, crop: { from: 'main table thead', to: '#plan-menu', pad: 12, right: true } },
      { name: 'new', url: '/plans/new', alt: 'New Package form with name, description, disk, inodes, CPU, memory, port speed, domains, websites, databases, email, FTP and feature set fields', prepare: fill({ 'input[name=name]': 'Business plan', 'input[name=description]': 'For small business sites', 'input[name=disk_limit]': '20', 'input[name=inodes_limit]': '500000', 'input[name=cpu]': '2', 'input[name=ram]': '4', 'input[name=bandwidth]': '200', 'input[name=domains_limit]': '5', 'input[name=websites_limit]': '10', 'input[name=db_limit]': '10', 'input[name=email_limit]': '50', 'input[name=max_email_quota]': '5G', 'input[name=max_hourly_email]': '200', 'input[name=ftp_limit]': '10' }), crop: 'content' },
      { name: 'edit', url: '/plans/1', alt: 'Edit plan page with the limits of an existing hosting package', crop: 'content' },
      { name: 'usage', url: '/users?plan=Standard%20plan', alt: 'Users page filtered to the users on one hosting plan', crop: 'content' },
    ],
  },
  'plans/feature-manager': {
    url: '/features',
    shots: [
      { name: 'index', alt: 'Feature Manager page with the Create and Manage sections', crop: 'content' },
      { name: 'edit', url: '/features/default', alt: 'Feature set edit page listing features with a toggle, name, description and type, and the Enable All, Disable All and Save buttons', crop: { content: 'main', maxHeight: 900 } },
    ],
  },
  'domains/domains': {
    url: '/domains',
    shots: [
      { name: 'list', alt: 'Domains page listing all domains with their status, PHP version, webserver, SSL, WAF and owner', crop: { from: 'main', to: 'main table tbody tr:nth-of-type(10)', fromTop: true } },
      {
        name: 'add',
        alt: 'Add Domain form with the domain name and the user to add it to',
        prepare: all(click('#tour-add-domain-btn', 600), fillVisible(['mycoffeeshop.com'])),
        crop: { from: 'main', to: 'main table thead', fromTop: true },
      },
      {
        name: 'actions',
        alt: 'Actions menu of a domain with Edit DNS zone, Manage SSL, Edit virtual host, Edit Apache config, Edit Caddyfile, Restrict to Cloudflare, Suspend domain and Delete domain',
        prepare: async page => {
          await page.evaluate(() => document.querySelectorAll('main .overflow-x-auto, main .overflow-auto').forEach(e => (e.scrollLeft = e.scrollWidth)));
          // a DOM click, the menu closes on any scroll and a real click scrolls first
          await page.locator('main tbody button.domain-menu-btn').first().evaluate(el => el.click());
          await page.waitForTimeout(600);
        },
        crop: { from: 'main table thead', to: '#domain-menu', pad: 12, right: true },
      },
      {
        name: 'suspend',
        alt: 'Suspend Domain dialog with the Reason dropdown, an optional comment for the user and the Suspend button',
        prepare: async page => {
          await page.evaluate(() => document.querySelectorAll('main .overflow-x-auto, main .overflow-auto').forEach(e => (e.scrollLeft = e.scrollWidth)));
          await page.locator('main tbody button.domain-menu-btn[data-status="active"]').first().evaluate(el => el.click());
          await page.waitForTimeout(400);
          await page.locator('#domain-menu button[data-action="suspend"]').evaluate(el => el.click());
          await page.waitForTimeout(600);
          await page.selectOption('#suspend_template', 'dmca');
          await page.fill('#suspend_comment', 'Complaint #4821 from the copyright holder');
        },
        viewportHeight: 820,
        crop: { from: '[x-show="showSuspendModal"] h3', to: '[x-show="showSuspendModal"] button[type=submit]', clamp: false, pad: 10 },
      },
      {
        // ADMIN_URL=https://host:2087 node shoot.mjs --admin domains/domains, with php.tests.openpanel.org suspended by admin
        name: 'suspended',
        alt: 'Domains list with one domain marked Suspended by admin and its reason Copyright / DMCA Violation below the badge',
        // the demo's suspended domain between two others, with the Status column on
        prepare: async page => {
          await page.evaluate(() => {
            const rows = [...document.querySelectorAll('#domains_table tbody tr')].filter(r => r.offsetParent);
            const at = rows.findIndex(r => /Suspended/.test(r.textContent));
            rows.forEach((r, i) => { if (Math.abs(i - at) > 1) r.remove(); });
            const label = [...document.querySelectorAll('main label, main li')].find(l => l.textContent.trim() === 'Status');
            (label.querySelector('input, button') || label).click();
          });
          await page.waitForTimeout(800);
        },
        crop: { from: 'main table thead', to: 'main table tbody tr:last-of-type', pad: 8 },
      },
      {
        name: 'delete',
        alt: 'Delete domain confirmation asking to type the domain name before deleting it permanently',
        prepare: async page => {
          await page.evaluate(() => document.querySelectorAll('main .overflow-x-auto, main .overflow-auto').forEach(e => (e.scrollLeft = e.scrollWidth)));
          await page.locator('main tbody button.domain-menu-btn').first().evaluate(el => el.click());
          await page.waitForTimeout(400);
          await page.locator('#domain-menu button[data-action="delete"]').evaluate(el => el.click());
          await page.waitForTimeout(600);
        },
        viewportHeight: 820,
        crop: { from: '[x-show="showDeleteModal"] h3', to: '[x-show="showDeleteModal"] input:visible', clamp: false, pad: 10 },
      },
    ],
  },
  'domains/dns': {
    url: '/domains/dns',
    shots: [
      { name: 'list', alt: 'DNS zone editor listing the domains with their owner, zone file, record count and last change', crop: { content: 'main', maxHeight: 820 } },
      { name: 'edit', url: '/domains/dns/' + (process.env.DNS_DOMAIN || 'moodle.demo.openpanel.org'), prepare: wait(4000), alt: 'DNS zone editor showing the zone file of a domain with the Save button', crop: { content: 'main', maxHeight: 820 } },
    ],
  },
  'domains/dns_templates': {
    url: '/domains/zone-templates',
    shots: [{ name: 'page', alt: 'Edit Zone Templates page with the IPv4 and IPv6 zone templates and the Restore Default and Save Files buttons', crop: { content: 'main', maxHeight: 900 } }],
  },
  'domains/file_templates': {
    url: '/domains/file-templates',
    shots: [
      { name: 'default', alt: 'Default Page template editor with a live preview of the page shown on new domains', prepare: markSection('Default Page'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'suspended-website', alt: 'Suspended Website template editor with a live preview', prepare: markSection('Suspended Website'), crop: { from: '[data-shot=section]', pad: 16 } },
      {
        name: 'suspension-reasons',
        alt: 'Suspension Reasons with the Copyright / DMCA Violation reason open showing its name, Delete button, HTML and live preview, and the Add suspension reason row',
        prepare: async page => {
          await markSection('Suspension Reasons')(page);
          await page.evaluate(() => { const d = document.querySelector('[data-shot=section] details'); if (d) d.open = true; });
          await page.waitForTimeout(600);
        },
        crop: { from: '[data-shot=section]', pad: 16 },
      },
      { name: 'suspended-user', alt: 'Suspended User template editor with a live preview', prepare: markSection('Suspended User'), crop: { from: '[data-shot=section]', pad: 16 } },
    ],
  },
  'domains/vhost_templates': {
    url: '/domains/vhost-templates',
    shots: [
      { name: 'apache', alt: 'Apache VirtualHost template editor', prepare: markSection('Apache VirtualHost'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'nginx', alt: 'Nginx VirtualHost template editor', prepare: markSection('Nginx VirtualHost'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'openresty', alt: 'OpenResty VirtualHost template editor', prepare: markSection('OpenResty VirtualHost'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'varnish', alt: 'Varnish template editor', prepare: markSection('Varnish Template'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'caddy', alt: 'Caddy VirtualHost template editor', prepare: markSection('Caddy VirtualHost'), crop: { from: '[data-shot=section]', pad: 16 } },
    ],
  },
  'domains/dns-cluster': {
    url: '/domains/dns-cluster',
    shots: [{ name: 'page', alt: 'DNS Cluster Management page with the Enable DNS Clustering button', crop: 'content' }],
  },
  'security/2fa': {
    url: '/security/2fa',
    // the demo shows a live setup secret and its QR code
    prepare: async page => {
      await page.evaluate(() => {
        document.querySelectorAll('main img[alt="2FA QR code"]').forEach(i => (i.style.filter = 'blur(7px)'));
        const w = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
        for (let n; (n = w.nextNode()); ) n.textContent = n.textContent.replace(/\b[A-Z2-7]{16,}\b/g, 'JBSWY3DPEHPK3PXP');
      });
    },
    shots: [{ name: 'page', alt: 'Two-Factor Authentication page with the QR code to scan, the secret key and the field for the authentication code', crop: 'content' }],
  },
  'security/basic_auth': {
    url: '/security/basic_auth',
    shots: [{ name: 'page', alt: 'Basic Authentication page with the Enable dropdown and the username and password fields', prepare: fillVisible(['admin']), crop: 'content' }],
  },
  'security/firewall': {
    url: '/security/firewall',
    shots: [{ name: 'csf', alt: 'Sentinel Security and Firewall (CSF) page with the firewall status and server information actions', crop: { content: 'main', maxHeight: 900 } }],
  },
  'security/imunify': {
    url: '/security/imunify/',
    shots: [{ name: 'not-running', alt: 'ImunifyAV page telling that the GUI is not running yet, with the command to start it', crop: 'content' }],
  },
  'security/passkeys': {
    url: '/security/passkeys',
    shots: [{ name: 'page', alt: 'Passkeys page with the registered passkeys and the Add a passkey form', prepare: fillVisible(['Work laptop']), crop: 'content' }],
  },
  // ADMIN_URL=https://s2.example:2087 node shoot.mjs --admin security/bot-control (needs real traffic, the demo has none)
  'security/bot-control': {
    url: '/security/bot-control',
    prepare: fakeBotControl,
    shots: [
      { name: 'page', alt: 'AI & Bot Control page header with the box saying the module is disabled and the Enable module button', crop: { content: 'main', maxHeight: 290 } },
      { name: 'rate-limit', alt: 'Rate limit for AI crawlers box with the requests per minute field and the Save button', crop: { from: '#bot_rate_limit', to: '#bot_rate_limit', pad: 8 } },
      { name: 'traffic', alt: "Who's hitting the server section with the totals, top bots and user-agents, top networks and top hit URLs", crop: { from: 'main section:has(h2:text-is("Who\'s hitting the server"))', to: 'main section:has(h2:text-is("Who\'s hitting the server"))', pad: 8 } },
      { name: 'policies', alt: 'Per-site AI crawler policies table with the hits, AI hits and blocked requests of each domain, its policy and the Change policy dropdown', crop: { from: 'main section:has(h2:text-is("Per-site AI crawler policies"))', to: 'main section:has(h2:text-is("Per-site AI crawler policies"))', pad: 8 } },
    ],
  },
  // ADMIN_URL=https://185.7.32.112:2087 node shoot.mjs --admin security/security-center security/smtp-restrictions (a server with opencli security status and CSF)
  'security/security-center': {
    url: '/security/center',
    as: 'security/center',
    // the first visit starts the check in the background, the page reloads itself until it's done
    before: async page => {
      for (let i = 0; i < 24 && (await page.getByRole('heading', { name: 'Checking security features' }).count()); i++) await page.waitForTimeout(5000);
      await page.waitForSelector('main details[id^="sc-c-"]', { timeout: 60000 });
    },
    shots: [
      { name: 'page', alt: 'Security center with the filters, the Check again link and the security features grouped into Network, Websites, Malware, Email, Server and Users, each with its status and current state', crop: { content: 'main', maxHeight: 1100 } },
      {
        name: 'row',
        alt: 'Security updates row opened, with why it matters, what we recommend and the pending packages',
        prepare: page => page.evaluate(() => {
          const li = document.getElementById('sc-c-os_updates') || document.querySelector('main details[id^="sc-c-"]');
          li.open = true;
          li.id = 'shot-row';
        }).then(() => page.waitForTimeout(400)),
        crop: { from: '#shot-row', to: '#shot-row', pad: 0 },
      },
    ],
  },
  'security/smtp-restrictions': {
    url: '/security/smtp-restrictions',
    shots: [{ name: 'page', alt: 'SMTP restrictions page with the Restrict outgoing SMTP switch, how it works and the allowed accounts with the Allow account form', crop: 'content' }],
  },
  'security/waf': {
    url: '/security/waf',
    shots: [
      { name: 'page', alt: 'WAF page with the CorazaWAF Enable dropdown and the number of active rule sets', crop: 'content' },
      { name: 'rules', url: '/security/waf/rules', alt: 'WAF rule sets page listing each rule set with its number of rules, status and the View and Disable actions', crop: { from: 'main', to: 'main table tbody tr:nth-of-type(10)', fromTop: true } },
    ],
  },
  'backups/system': {
    url: '/backups/system',
    shots: [
      { name: 'backups', url: '/backups/system#backups', alt: 'System Backups page on the Backups tab with the Run Backup Now button', crop: 'content' },
      { name: 'runs', url: '/backups/system#runs', alt: 'Runs tab of System Backups with the log of past backup runs', crop: 'content' },
      { name: 'settings', url: '/backups/system#settings', alt: 'Settings tab of System Backups with the destination directory and retention in days', crop: 'content' },
    ],
  },
  'backups/user': {
    url: '/backups/user',
    shots: [
      { name: 'settings', url: '/backups/user#settings', alt: 'User Backups Settings tab with the backup schedule dropdown', crop: 'content' },
      { name: 'configuration', url: '/backups/user#configuration', alt: 'User Backups Configuration tab with the default backup.env editor and the Restore Default button', crop: 'content' },
      { name: 'runs', url: '/backups/user#runs', alt: 'User Backups Runs tab with the log of past backup runs', crop: 'content' },
    ],
  },
  'services/status': {
    url: '/services',
    shots: [
      { name: 'list', alt: 'Services page listing system services with their status, version, real name, type, port, monitoring and actions', crop: { from: 'main', to: 'main table tbody tr:nth-of-type(12)', fromTop: true } },
      { name: 'edit', url: '/services/edit', alt: 'Edit Services page for changing which services are shown and monitored', crop: { content: 'main', maxHeight: 900 } },
    ],
  },
  'services/ftp': {
    url: '/services/ftp',
    shots: [
      { name: 'accounts', alt: 'FTP page on the Accounts tab with the FTP service status and the table of FTP accounts', crop: 'content' },
      { name: 'configuration', url: '/services/ftp/settings', alt: 'FTP Configuration tab with the FTP server settings', crop: 'content' },
    ],
  },
  'services/limits': {
    url: '/services/limits',
    shots: [{ prepare: wait(15000), name: 'page', alt: 'Service Limits page with CPU and memory limits for each system service', crop: { content: 'main', maxHeight: 1000 } }],
  },
  'services/logs': {
    url: '/services/logs',
    prepare: async page => {
      // pick the first log that actually has content on the demo
      const sel = page.locator('main select').first();
      const opts = await sel.locator('option').evaluateAll(os => os.map(o => o.value).filter(Boolean));
      for (const o of opts) {
        await sel.selectOption(o);
        await page.waitForTimeout(2000);
        const t = await page.evaluate(() => (document.querySelector('main pre, main code, main textarea')?.innerText || '').trim());
        if (t.length > 200 && !/not found|Select a log/i.test(t)) break;
      }
    },
    shots: [{ name: 'page', alt: 'Log Viewer with a log file selected, its content, and the Delete and Download buttons', crop: { content: 'main', maxHeight: 900 } }],
  },
  'services/podman': {
    url: '/services/podman',
    shots: [
      { name: 'info', alt: 'Podman page on the Info tab with the output of podman info', crop: { content: 'main', maxHeight: 800 } },
      { name: 'images', alt: 'Podman Images tab listing container images with their tag, size and actions', viewportWidth: 1600, url: '/services/podman?tab=images', prepare: wait(2500), crop: { content: 'main', maxHeight: 900 } },
      { name: 'volumes', alt: 'Podman Volumes tab listing volumes', url: '/services/podman?tab=volumes', prepare: wait(2500), crop: { content: 'main', maxHeight: 900 } },
      { name: 'diskusage', alt: 'Podman Disk Usage tab with the space used by images, containers and volumes', url: '/services/podman?tab=diskusage', prepare: wait(2500), crop: { content: 'main', maxHeight: 900 } },
    ],
  },
  'settings/general': {
    url: '/settings/general',
    shots: [
      { name: 'domain', alt: 'Domain section of General Settings with the hostname field', prepare: markSectionId('Domain'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'ssl', alt: 'SSL section of General Settings with the current SSL status and the Manage SSL button', prepare: markSectionId('SSL'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'ports', alt: 'Ports section of General Settings with the OpenAdmin and OpenPanel ports', prepare: markSectionId('Ports'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'redirect', alt: 'Redirect section of General Settings with the /openpanel redirect name', prepare: markSectionId('Redirect'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'debug', alt: 'Debugging (Dev Mode) section of General Settings with the Dev mode toggle', prepare: markSectionId('Debugging'), crop: { from: '[data-shot=section]', pad: 16 } },
    ],
  },
  'settings/openpanel': {
    url: '/settings/open-panel',
    shots: [
      { name: 'branding', alt: 'Branding section with the brand name, favicon, logo for light and dark backgrounds and logout URL', prepare: async page => { await markSectionId('brand')(page); await showDocsLogo(page); }, crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'display', alt: 'Theme and layout section with the theme picker, menu style, avatar type, charts mode and country flags', prepare: markSectionId('display'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'dashboard', alt: 'Dashboard section with the onboarding wizard, 2FA and how-to widgets, dashboard applications, Docker apps on the Auto Installer and the report bugs link', prepare: markSectionId('dashboard'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'security', alt: 'Login and sessions section with password reset, captcha, login rate limits and session options', prepare: markSectionId('security'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'passwords', alt: 'Passwords and 2FA section with the minimum password strength, Have I Been Pwned check and Enforce 2FA', prepare: markSectionId('passwords'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'users', alt: 'Accounts section with the username change toggle and forbidden usernames', prepare: markSectionId('users'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'nameservers', alt: 'Domains and DNS section with the nameservers, DNS record types, subdomain sharing, restricted domains and domains per page', prepare: async page => { await page.evaluate(() => ['ns1.example.com', 'ns2.example.com'].forEach((v, i) => { const el = document.querySelector(`input[name=ns${i + 1}]`); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); })); await page.waitForTimeout(300); await markSectionId('nameservers')(page); }, crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'filemanager', alt: 'File Manager section with the display, size limits, time limits, file types and trash options', prepare: markSectionId('files'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'databases', alt: 'Databases section with the database options', prepare: markSectionId('databases'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'history', alt: 'History and logs section with how many login, activity and resource usage records are kept and shown per page', prepare: markSectionId('history'), crop: { from: '[data-shot=section]', pad: 16 } },
    ],
  },
  // the AI Assistant section is shot on a test server with ADMIN_URL until the demo has it
  'settings/openpanel-ai': {
    as: 'settings/openpanel',
    url: '/settings/open-panel',
    shots: [{ name: 'ai', alt: 'AI Assistant section with what the assistant can do, the provider, API key, model, limits and the usage per user this month', prepare: markSectionId('AI Assistant'), crop: { from: '[data-shot=section]', pad: 16 } }],
  },
  'settings/modules': {
    url: '/settings/modules',
    shots: [{ name: 'page', alt: 'Modules page with a card per module showing its path, type, description and Activate toggle', crop: { content: 'main', maxHeight: 1000 } }],
  },
  'settings/defaults': {
    url: '/settings/defaults',
    shots: [
      { name: 'page', alt: 'Edit Defaults page with the default webserver, database, Varnish cache, PHP version and autostart services for new users', crop: { content: 'main', maxHeight: 1100 } },
      { name: 'services', alt: 'Service limits on the Edit Defaults page for new user accounts', prepare: markSectionId('Services'), crop: { from: '[data-shot=section]', pad: 16, height: 900 } },
    ],
  },
  'settings/custom_code': {
    url: '/settings/custom-code',
    shots: [
      { name: 'css', alt: 'Custom CSS editor with the Insert Example button', prepare: markSectionId('Custom CSS'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'js', alt: 'Custom JS editor', prepare: markSectionId('Custom JS'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'header', alt: 'Code in Header editor for the head tag of every OpenPanel page', prepare: markSectionId('Code in Header'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'footer', alt: 'Code in Footer editor', prepare: markSectionId('Code in Footer'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'section', alt: 'Custom Section editor for the OpenPanel dashboard', prepare: markSectionId('Custom Section'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'after', alt: 'After update script editor', prepare: markSectionId('After update'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'before', alt: 'Before startup script editor', prepare: markSectionId('Before startup'), crop: { from: '[data-shot=section]', pad: 16 } },
    ],
  },
  'settings/locales': {
    url: '/settings/locales',
    shots: [{ name: 'list', alt: 'Languages page listing locales with their provider, install status, default and Set as Default buttons', crop: { from: 'main', to: 'main table tbody tr:nth-of-type(12)', fromTop: true } }],
  },
  'settings/notifications': {
    url: '/settings/notifications',
    shots: [
      { name: 'email', alt: 'Email section with the address for notifications and daily usage reports', prepare: markSectionId('email'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'webhook', alt: 'Webhook section with the webhook URL field', prepare: markSectionId('webhook_url'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'services', alt: 'Services section with a toggle per monitored service', prepare: markSectionId('services'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'thresholds', alt: 'Resource Usage section with the load, CPU, memory, disk and swap thresholds', prepare: markSectionId('thresholds'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'server', alt: 'Server actions section with toggles for reboot, OOM, DNS and other server events', prepare: markSectionId('server-actions'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'users', alt: 'User actions section with toggles for account and domain change notifications', prepare: markSectionId('user-actions'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'ssh', alt: 'SSH Allowlist section with the allowed IP addresses', prepare: markSectionId('ssh_allowlist'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'smtp', alt: 'SMTP section with the mail server settings and the Test SMTP connection button', prepare: markSectionId('smtp'), crop: { from: '[data-shot=section]', pad: 16 } },
    ],
  },
  'settings/php': {
    url: '/settings/php',
    shots: [
      { name: 'default', alt: 'Default version section linking to the User Defaults page', prepare: markSectionId('Default version'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'options', alt: 'Available Options section with the PHP options users can edit', prepare: markSectionId('Available Options'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'ini', alt: 'Default PHP.INI Files section with a php.ini per PHP version and Restore Default and Save buttons', prepare: markSectionId('Default PHP.INI Files'), crop: { from: '[data-shot=section]', pad: 16 } },
      {
        name: 'ini-open',
        alt: 'Default PHP.INI Files section with the PHP 8.5 INI file expanded in an editable text area',
        prepare: all(async page => {
          await page.locator('main button:has-text("PHP 8.5 INI")').click();
          await page.waitForTimeout(1500);
        }, markSectionId('Default PHP.INI Files')),
        viewportHeight: 3400,
        crop: { from: 'main button:has-text("PHP 8.5 INI")', pad: 16, right: true, height: 560 },
      },
    ],
  },
  'settings/updates': {
    url: '/settings/updates',
    shots: [
      { name: 'current', alt: 'Current version section with the installed and latest version, the last update and automatic updates', prepare: updatesCard('Current version'), crop: { from: '[data-shot=card]', pad: 12 } },
      { name: 'auto', alt: 'Automatic updates section with the four choices', prepare: updatesCard('Automatic updates'), crop: { from: '[data-shot=card]', pad: 12 } },
      { name: 'logs', alt: 'Update history section with the version, result and time of each update', prepare: updatesCard('Update history'), crop: { from: '[data-shot=card]', pad: 12 } },
      { name: 'rollback', alt: 'Rollback section for returning to a previous version', prepare: updatesCard('Rollback'), crop: { from: '[data-shot=card]', pad: 12 } },
    ],
  },
  'settings/api': {
    url: '/settings/api',
    shots: [{ name: 'page', alt: 'API Access page showing API access as disabled with the Enable API access button', crop: 'content' }],
  },
  'advanced/crons': {
    url: '/server/crons',
    shots: [{ name: 'page', alt: 'Scheduler page listing OpenPanel system jobs with their cron schedule fields and command', crop: { content: 'main', maxHeight: 1000 } }],
  },
  'advanced/migrate': {
    url: '/server/migrate',
    shots: [{ name: 'form', alt: 'Server Migration form with the remote host, username and password fields and the Start Migration button', prepare: fillVisible(['203.0.113.50', 'root']), crop: 'content' }],
  },
  'advanced/processes': {
    url: '/server/processes',
    shots: [{ name: 'list', alt: 'Process Manager listing system processes with their PID, owner, priority, CPU and memory usage, command, and Trace and Kill links', viewportHeight: 1000, crop: { from: 'main', to: 'main table tbody tr:last-of-type', fromTop: true } }],
  },
  'advanced/reboot': {
    url: '/server/reboot',
    shots: [{ name: 'page', alt: 'Server Reboot page explaining graceful and forceful reboots, with the reboot type dropdown and the Reboot Server button', crop: 'content' }],
  },
  'advanced/resource-usage': {
    url: '/server/resource-usage',
    shots: [
      { name: 'page', alt: 'Resource Usage page with the Load, RAM, CPU, Disk and Network tabs and a live chart of the average load', prepare: async page => { await page.waitForTimeout(4000); }, viewportHeight: 900, crop: { content: 'main', maxHeight: 700 } },
      { name: 'history', url: '/server/resource-usage/history', alt: 'Resource usage history with charts and a table of past snapshots', prepare: async page => { await page.waitForTimeout(4000); }, viewportHeight: 1400, crop: { content: 'main', maxHeight: 1000 } },
    ],
  },
  'advanced/ssh': {
    url: '/server/ssh',
    shots: [
      { name: 'basic', alt: 'SSH Access page on the Basic tab with the SSH port, root login, password and public key authentication settings', crop: 'content' },
      { name: 'advanced', alt: 'Config file section of the SSH Access page with the sshd_config editor', prepare: cardOf('Config file'), crop: { from: '[data-shot=card]', pad: 12 } },
    ],
  },
  'advanced/swap': {
    url: '/server/swap',
    shots: [{ name: 'page', alt: 'Swap page with the current swap usage, the swap size field with Apply, and the Drop Swap button', crop: 'content' }],
  },
  'advanced/timezone': {
    url: '/server/timezone',
    shots: [{ name: 'page', alt: 'Change TimeZone page with the current timezone and the timezone dropdown', crop: 'content' }],
  },
  'advanced/cpanel': {
    url: '/import/cpanel',
    shots: [
      { name: 'page', alt: 'Account Imports page with the import logs and the Import Account button', crop: 'content' },
      { name: 'form', url: '/user/import', alt: 'Import Account from backup form opened from the Import Account button', crop: 'content' },
    ],
  },
  '000_intro': {
    url: '/login',
    anonymous: true,
    // the demo prefills its real credentials
    prepare: fill({ 'input[name=username]': 'admin', 'input[name=password]': '' }),
    shots: [{ name: 'login', alt: 'OpenAdmin login form with the username and password fields, Remember me, passkey sign-in and the Switch to OpenPanel button', viewportHeight: 760 }],
  },
  // the pages below need a full server (Super Admin login, mail server running):
  // ADMIN_URL=https://host:2087 node shoot.mjs --admin emails/emails ...
  'emails/emails': {
    url: '/emails/accounts',
    // the test accounts have no quota or usage, show a realistic mix instead
    prepare: async page => {
      await page.waitForTimeout(1500);
      await page.evaluate(() => {
        const quotas = [['18M', '~', 0], ['256K', '100M', 0.25], ['4G', '400G', 1], ['1M', '10G', 0.01]];
        document.querySelectorAll('main tbody tr').forEach((row, i) => {
          const q = quotas[i];
          const cell = row.querySelector('td[x-data*="pct"]');
          if (!q || !cell) return;
          cell.querySelector('span').textContent = `( ${q[0]} / ${q[1]} ) [${Math.round(q[2])}%]`;
          // keep a visible sliver on the bar for non-zero usage
          cell.querySelector('div > div').style.width = (q[2] > 0 ? Math.max(q[2], 2) : 0) + '%';
        });
      });
    },
    shots: [
      { name: 'list', alt: 'Emails page listing email accounts with their quota usage, webmail button and actions menu', crop: 'content' },
      {
        name: 'menu',
        alt: 'Actions menu of an email account with Change password, Set quota, Restrictions and Delete account',
        prepare: async page => {
          // a DOM click, the menu closes when the window scrolls
          await page.locator('main tbody button[aria-haspopup="menu"]').first().evaluate(el => el.click());
          await page.waitForTimeout(600);
        },
        crop: { from: 'main table thead', to: 'main [aria-label="Account actions"]', pad: 12, right: true },
      },
    ],
  },
  'emails/queue': {
    url: '/emails/queue',
    shots: [{ name: 'page', alt: 'Email Queue page with the queued messages table and the Refresh button', crop: 'content' }],
  },
  'emails/settings': {
    url: '/emails/settings',
    shots: [
      { name: 'status', alt: 'MailServer Status section with the running status and the Start, Restart and Stop buttons', prepare: markSection('MailServer Status'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'accounts', alt: 'Accounts section with the total number of email accounts on the server', prepare: markSection('Accounts'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'webmail', alt: 'Webmail section with the webmail status, client dropdown and webmail domain', prepare: markSection('Webmail'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'storage', alt: 'Storage section with the email storage location', prepare: markSection('Storage'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'services', alt: 'Services section with toggles for the mail server services', prepare: markSection('Services'), crop: { from: '[data-shot=section]', pad: 16 } },
      { name: 'relay', alt: 'Relay Hosts section for sending mail through an external relay', prepare: markSection('Relay Hosts'), crop: { from: '[data-shot=section]', pad: 16 } },
    ],
  },
  'emails/summary': {
    url: '/emails/reports',
    shots: [{ name: 'page', alt: 'Mail Reports page with a calendar per month and the number of daily summary reports', crop: { content: 'main', maxHeight: 900 } }],
  },
  'security/blacklist-useragents': {
    url: '/security/blacklist-useragents',
    shots: [{ name: 'page', alt: 'Blacklist user agents page with the Enable dropdown and the list of blocked user agents', crop: { content: 'main', maxHeight: 800 } }],
  },
  'security/disable-admin': {
    url: '/security/disable-admin',
    shots: [{ name: 'page', alt: 'Disable OpenAdmin page with the Cancel and Confirm buttons', crop: 'content' }],
  },
  'advanced/root-password': {
    url: '/server/root-password',
    shots: [{ name: 'form', alt: 'Change Root Password form with the password field and its requirements', crop: 'content' }],
  },
  'advanced/terminal': {
    url: '/terminal',
    prepare: async page => {
      await page.waitForTimeout(1500);
    },
    shots: [{ name: 'page', alt: 'Web Terminal asking for the password before it opens, with the shell dropdown', viewportHeight: 760, crop: { content: 'main', maxHeight: 620 } }],
  },
  'settings/api_server': {
    url: '/settings/api',
    shots: [
      { name: 'enabled', alt: 'API Access page with API access enabled, the Download spec and Disable API access buttons, and the interactive OpenAdmin API reference', crop: { from: 'main', to: 'main button:has-text("Authorize")', fromTop: true, pad: 24, right: true } },
      {
        name: 'try',
        alt: 'An API endpoint expanded in the API reference after Try it out and Execute, with the curl command, request URL and server response',
        prepare: async page => {
          const op = page.locator('.opblock-get').first();
          await op.locator('.opblock-summary').click();
          await page.waitForTimeout(600);
          await op.locator('button.try-out__btn').click();
          await page.waitForTimeout(400);
          await op.locator('button.execute').click();
          await page.waitForTimeout(2500);
          await op.evaluate(e => e.setAttribute('data-shot', 'op'));
        },
        crop: { from: '[data-shot=op]', pad: 8 },
      },
    ],
  },
  'advanced/ssh_server': {
    url: '/server/ssh',
    shots: [{ name: 'keys', alt: 'SSH Access Authorized Keys tab listing an authorized public key with its Remove button and the field to add a new key', prepare: clickAlpine("tab = 'keys'", 1200), crop: 'content' }],
  },
  // bulk actions are new in 2.0.12, until the demo has them these retake the table shots on a test server:
  // ADMIN_URL=https://host:2087 node shoot.mjs --admin accounts/users_server ...
  'accounts/users-bulk': {
    as: 'accounts/users',
    url: '/users',
    shots: [
      { name: 'list', alt: 'Users page listing OpenPanel accounts with their status, plan, memory, CPU, disk and inodes usage and the Impersonate button', viewportWidth: 1440, crop: 'content' },
      {
        name: 'columns',
        alt: 'Show Columns menu of the Users table with a toggle for each column, including 2FA and Passkeys',
        prepare: click('#dropdownToggleButton', 600),
        crop: { from: '#dropdownToggleButton', to: '#dropdownToggle', pad: 12 },
      },
      {
        name: 'filters',
        alt: 'Users page with the Package filter open, listing All packages and each hosting plan in use',
        prepare: click('#planFilterButton', 600),
        crop: { from: 'main input[type=search], main input[placeholder^="Search"]', to: '#planFilter', pad: 16, right: true },
      },
      { ...bulkShot('#exiting_users', ['testinguser', 'anotheruser'], 'Two users selected with the bulk actions bar offering Suspend, Unsuspend, Plan, Password, Email, IP, Disable 2FA, Delete Passkeys, Generate backup, Delete and Transfer'), viewportWidth: 1440 },
      { ...bulkShot('#exiting_users', ['testinguser', 'anotheruser'], 'Plan step of the bulk actions bar with a dropdown of hosting plans for two selected users', { name: 'bulk-plan', action: 'plan' }), viewportWidth: 1440 },
      { name: 'services', url: '/users/testinguser#services', alt: 'Services tab listing the user containers with their CPU and memory usage, PIDs and actions', prepare: async page => { await page.waitForTimeout(2500); }, crop: { content: 'main', maxHeight: 760 } },
      { ...bulkShot('#user_services_table', ['apache', 'backup'], 'Two services of a user selected with the bulk actions bar offering Start, Stop, Restart, Edit CPU, Edit RAM and Edit PIDs', { name: 'services-bulk', rows: 6, wait: 2500 }), url: '/users/testinguser#services' },
    ],
  },
  // the 2.0.30 user page (overview edited in place, stat cards, services editor), until the demo has it:
  // ADMIN_URL=https://host:2087 SHOT_USER=unl node shoot.mjs --admin accounts/users-2030
  'accounts/users-2030': {
    as: 'accounts/users',
    url: `/users/${SHOT_USER}`,
    prepare: realUser,
    shots: [
      { name: 'stats', url: `/users/${SHOT_USER}#stats`, alt: 'Overview tab of a user with cards for disk, inodes, CPU, memory, processes, domains, websites, databases, emails and FTP accounts', prepare: async page => { await page.waitForTimeout(3000); }, viewportWidth: 1440, crop: { from: 'main', to: 'main .op-ring-card >> nth=-1', fromTop: true, pad: 16 } },
      { name: 'info', url: `/users/${SHOT_USER}#stats`, alt: 'Account details on the Overview tab with a pencil on each field that can be changed in place', viewportWidth: 1440, prepare: async page => { await page.waitForTimeout(2000); }, crop: { from: 'main div.border-t.p-4:has(span:text-is("Username"))' } },
      { name: 'services', url: `/users/${SHOT_USER}#services`, alt: 'Services tab listing the user containers with their status, CPU, memory and process limits and actions', viewportWidth: 1440, prepare: all(async page => { await page.waitForTimeout(3000); }, firstRows('#user_services_table', 6)), crop: { from: 'main', to: '#user_services_table tbody tr:visible >> nth=-1', fromTop: true } },
      { ...bulkShot('#user_services_table', 2, 'Two services of a user selected with the bulk actions bar offering Start, Stop, Restart, Edit CPU, Edit RAM and Edit PIDs', { name: 'services-bulk', rows: 6, wait: 3000 }), url: `/users/${SHOT_USER}#services`, viewportWidth: 1440 },
      { name: 'transfer', url: `/users/${SHOT_USER}#export`, alt: 'Transfer to another server form on the Export tab with the remote server, SSH credentials and the Live Transfer option', prepare: async page => { await page.waitForTimeout(2000); await page.locator('main button:has-text("Transfer to another server")').click(); await page.waitForTimeout(600); }, crop: 'content' },
      { name: 'export', url: `/users/${SHOT_USER}#export`, alt: 'Export tab with the Generate full account backup option and the list of existing backups', prepare: async page => { await page.waitForTimeout(2500); }, crop: 'content' },
    ],
  },
  'accounts/administrators-bulk': {
    as: 'accounts/administrators',
    url: '/administrators',
    shots: [
      { name: 'list', alt: 'Administrators page listing OpenAdmin users with their status, role, 2FA, passkeys and last login', crop: 'content' },
      bulkShot('#exiting_users', ['administrator'], 'An administrator selected with the bulk actions bar offering Suspend, Unsuspend and Delete'),
    ],
  },
  'accounts/resellers_server': {
    as: 'accounts/resellers',
    url: '/resellers',
    shots: [
      // the test server has a long list of leftover test resellers, show three of them under friendly names
      { name: 'list', alt: 'Resellers page listing reseller accounts with their status, plans, limits and actions', prepare: all(firstRows('#exiting_users', 3), rename(RESELLERS, 'main')), crop: 'content' },
      { ...bulkShot('#exiting_users', ['tstreseller95420', 'tstreseller53770'], 'Two resellers selected with the bulk actions bar offering Suspend, Unsuspend and Delete', { rows: 3 }), prepare: all(firstRows('#exiting_users', 3), bulkSelect(['tstreseller95420', 'tstreseller53770']), rename(RESELLERS, 'main'), fitBulkBar()) },
      { name: 'package', url: '/resellers/update/tstreseller95420', prepare: rename(RESELLERS, 'main'), alt: 'Edit Plans & Limits page of a reseller with the Reseller Package picker and the Apply Package button above the custom limits', crop: { from: 'main', to: '#max_disk_blocks ~ small', fromTop: true, pad: 24 } },
    ],
  },
  // reseller packages are new in 2.0.16, the test server has reseller_starter and reseller_business with one reseller on reseller_starter
  // ADMIN_URL=https://host:2087 node shoot.mjs --admin plans/reseller_packages_server accounts/resellers_server:list,package
  'plans/reseller_packages_server': {
    as: 'plans/reseller_packages',
    url: '/plans/resellers',
    shots: [
      { name: 'list', alt: 'Reseller Packages page listing packages with their max accounts, max disk, number of user packages and resellers on each', crop: 'content' },
      { name: 'menu', alt: 'Edit menu of a reseller package with the Edit and Delete options', prepare: click('main button[id^="rp-"]', 600), crop: { from: 'main table thead', to: '[id^="dropdown-rp-"]:visible', pad: 12, right: true } },
      { name: 'new', alt: 'Create New reseller package form with name, description, max accounts, max disk usage and the user packages resellers can assign', prepare: all(click('main button:has-text("Create New")', 500), fill({ '#rp_name': 'reseller_pro', '#rp_description': '60 accounts, 400 GB', '#rp_max_accounts': '60', '#rp_max_disk_gb': '400' }), click('main button[role=checkbox]', 200)), crop: { from: 'main', to: 'main form button[type=submit]', fromTop: true, pad: 24 } },
      { name: 'edit', url: '/plans/resellers/reseller_starter', alt: 'Edit page of a reseller package listing the resellers on it, with its limits and allowed user packages', crop: 'content' },
    ],
  },
  'plans/hosting_plans-bulk': {
    as: 'plans/hosting_plans',
    url: '/plans',
    shots: [
      { name: 'list', alt: 'User Packages page listing hosting plans with their memory, CPU, disk, inodes, port speed and other limits', crop: { from: 'main', to: 'main table tbody tr:last-of-type', fromTop: true, pad: 24 } },
      bulkShot('#exiting_users', ['Standard plan', 'Developer plus'], 'Two hosting plans selected with the bulk actions bar offering Update and Delete'),
      bulkShot('#exiting_users', ['Standard plan', 'Developer plus'], 'Update step of the bulk actions bar with the limit to change set to CPU (cores) and the new value', { name: 'bulk-update', action: 'update', field: 'cpu', value: '2' }),
    ],
  },
  'domains/domains-bulk': {
    as: 'domains/domains',
    url: '/domains',
    shots: [
      { name: 'list', alt: 'Domains page listing all domains with their status, PHP version, webserver, SSL, WAF and owner', crop: { from: 'main', to: 'main table tbody tr:last-of-type', fromTop: true, pad: 24 } },
      bulkShot('#domains_table', ['anotheruser.com', 'dorotea.rs'], 'Two domains selected with the bulk actions bar offering Change PHP version, HSTS, WAF, Rate limit, Cloudflare, Suspend, Unsuspend and Delete'),
      bulkShot('#domains_table', ['anotheruser.com', 'dorotea.rs'], 'Change PHP version step of the bulk actions bar with a dropdown of the installed PHP versions', { name: 'bulk-php', action: 'php' }),
    ],
  },
  // shot on the demo, which has Rate limiting, Domain limits and FTP accounts with owners and quotas
  // ADMIN_URL=https://host:2087 node shoot.mjs --admin domains/ratelimit_server emails/domain-limits_server
  'domains/ratelimit-demo': {
    as: 'domains/ratelimit',
    url: '/domains/ratelimit',
    shots: [
      { name: 'list', alt: "Rate Limiting page with the current server default, the Server Default button and each domain's setting, limits and usage over the last 24 hours", prepare: rlUsage, viewportWidth: 1440, crop: { from: 'main', to: '#ratelimit_table tbody tr:last-of-type', fromTop: true, pad: 24 } },
      {
        name: 'default',
        alt: 'Server Default form open with the requests per minute per visitor IP and per domain and the Save default button',
        prepare: all(rlUsage, click('main button:has-text("Server Default")', 500)),
        crop: { from: 'main', to: 'main form[action="/domains/ratelimit"] p', fromTop: true, pad: 20 },
      },
      {
        name: 'edit',
        alt: 'Rate limit window of a domain with Server default, Custom limits and No limits, its usage over the last 24 hours and the most blocked IP addresses',
        prepare: all(rlUsage, async page => {
          await page.locator('#ratelimit_table tbody button:has-text("Edit")').first().click();
          await page.waitForTimeout(500);
        }, rename({ '127.0.0.1': '198.51.100.23' }, 'body')),
        viewportHeight: 820,
        crop: { from: 'div[x-show="edit"] form h3', to: 'div[x-show="edit"] form button[type=submit]', clamp: false, pad: 10 },
      },
      { ...bulkShot('#ratelimit_table', ['anotheruser.com', 'dorotea.ba'], 'Two domains selected with the bulk actions bar offering Use server default, Custom limits and No limits'), prepare: all(rlUsage, bulkShot('#ratelimit_table', ['anotheruser.com', 'dorotea.ba'], '').prepare), viewportWidth: 1440 },
      { ...bulkShot('#ratelimit_table', ['anotheruser.com', 'dorotea.ba'], 'Custom limits step of the bulk actions bar with 600 requests per minute per IP and 20000 per domain entered', { name: 'bulk-custom', action: 'custom', value: '600/20000' }), prepare: all(rlUsage, bulkShot('#ratelimit_table', ['anotheruser.com', 'dorotea.ba'], '', { action: 'custom', value: '600/20000' }).prepare), viewportWidth: 1440 },
    ],
  },
  'emails/domain-limits-demo': {
    as: 'emails/domain-limits',
    url: '/emails/domain-limits',
    shots: [
      { name: 'list', alt: 'Domain Limits page with the emails sent this hour against the hourly limit of each domain, its owner and Postfwd rule', prepare: dlRows, crop: { from: 'main', to: 'main p:has-text("Showing")', fromTop: true, pad: 16 } },
      { name: 'restore', alt: 'Restore from plan section with All users or one user to restore the hourly limits for', prepare: all(dlRows, click('main button[aria-controls="limits-panel-restore"]', 500)), crop: { from: 'main', to: 'main p:has-text("custom limits set here are replaced")', fromTop: true, pad: 20 } },
      { name: 'remove', alt: 'Remove rules section with All users or one user and the Remove button', prepare: all(dlRows, click('main button[aria-controls="limits-panel-remove"]', 500)), crop: { from: 'main', to: 'main p:has-text("until the rules are restored")', fromTop: true, pad: 20 } },
      { ...bulkShot('#domain_limits_table', ['wp.tests.openpanel.org', 'php.tests.openpanel.org'], 'Two domains selected with the bulk actions bar offering Set limit, Restore from plan and Remove rules'), prepare: all(dlRows, bulkShot('#domain_limits_table', ['wp.tests.openpanel.org', 'php.tests.openpanel.org'], '').prepare) },
      { ...bulkShot('#domain_limits_table', ['wp.tests.openpanel.org', 'php.tests.openpanel.org'], 'Set limit step of the bulk actions bar with 250 emails per hour entered for two selected domains', { name: 'bulk-limit', action: 'limit', value: '250' }), prepare: all(dlRows, bulkShot('#domain_limits_table', ['wp.tests.openpanel.org', 'php.tests.openpanel.org'], '', { action: 'limit', value: '250' }).prepare) },
    ],
  },
  'services/ftp-demo': {
    as: 'services/ftp',
    url: '/services/ftp',
    shots: [
      { name: 'accounts', alt: 'FTP page on the Accounts tab with the FTP service status and the table of FTP accounts with their owner, path and quota', crop: 'content' },
      {
        name: 'quota',
        alt: 'FTP Accounts tab with the quota field of an account open',
        prepare: async page => {
          await page.locator('#ftp_accounts_table tbody tr:nth-of-type(2) button:has-text("Set quota")').click();
          await page.waitForTimeout(300);
        },
        crop: { from: '#ftp_accounts_table thead', to: '#ftp_accounts_table tbody tr:last-of-type', pad: 8 },
      },
      bulkShot('#ftp_accounts_table', ['stefan@wp.tests.openpanel.org', 'testing@wp.tests.openpanel.org'], 'Two FTP accounts selected with the bulk actions bar offering Set quota and Remove quota'),
    ],
  },
  'services/status_server': {
    as: 'services/status',
    url: '/services',
    shots: [
      { name: 'list', alt: 'Services page listing system services with their status, version, real name, type, port, monitoring and actions', crop: { from: 'main', to: 'main table tbody tr:nth-of-type(12)', fromTop: true } },
      bulkShot('#exiting_users', ['docker:openpanel_dns', 'system:cron'], 'Two services selected with the bulk actions bar offering Start, Stop and Restart', { rows: 6 }),
    ],
  },
  'advanced/processes_server': {
    as: 'advanced/processes',
    url: '/server/processes',
    shots: [
      { name: 'list', alt: 'Process Manager listing system processes with a checkbox, PID, owner, priority, CPU and memory usage, command, and Trace and Kill links', crop: { from: 'main', to: 'main table tbody tr:last-of-type', fromTop: true } },
      bulkShot('#processes_table', 2, 'Two processes selected with the bulk actions bar offering Kill', { rows: 6 }),
    ],
  },
  '002_notifications-demo': {
    as: '002_notifications',
    url: '/notifications',
    shots: [
      { name: 'list', alt: 'Notifications page listing recorded system alerts with the time, notification and details, and the Edit Settings, Pause notifications, Acknowledge All and Delete All buttons', crop: { from: 'main', to: 'main table tbody tr:nth-of-type(10)', fromTop: true } },
      bulkShot('#notifications_table', 2, 'Two notifications selected with the bulk actions bar offering Mark as read and Delete', { rows: 6 }),
    ],
  },
  'backups/system_server': {
    as: 'backups/system',
    url: '/backups/system#backups',
    shots: [
      { name: 'backups', alt: 'System Backups page on the Backups tab with the Run Backup Now button and the list of backup archives', crop: 'content' },
      bulkShot('#system_backups_table', 2, 'Two system backup archives selected with the bulk actions bar offering Delete'),
    ],
  },
  // the Rules/Domains/Logs tabs are new in 2.0.15, shot on the test server until the demo has them:
  // ADMIN_URL=http://host:2087 node shoot.mjs --admin security/waf_server
  'security/waf_server': {
    as: 'security/waf',
    url: '/security/waf',
    shots: [
      { name: 'page', alt: 'Web Firewall Overview tab with the module status, domains per mode, active rule sets and recently stopped requests', crop: { from: 'main', to: 'main form#waf-status-form', fromTop: true, pad: 24 } },
      { name: 'crs', alt: 'OWASP Core Rule Set section with the installed version, the up to date status and the Check for updates button', crop: { from: 'main div.grid:has(> div > #crs)', pad: 16 } },
      { name: 'profiles', alt: 'App profiles section listing each CRS exclusion plugin with its status, the number of domains using it and the Re-download button', crop: { from: 'main div.grid:has(> div > #profiles)', pad: 16 } },
      { name: 'activity', alt: 'Most hit domains and the rules triggered most across all domains on the server', crop: { from: 'main div.grid:has(> div > #activity)', pad: 16 } },
      { name: 'rules', url: '/security/waf/rules', alt: 'WAF Rules tab listing each rule set with its number of rules, status and the View and Disable actions', crop: { from: 'main', to: 'main table tbody tr:nth-of-type(10)', fromTop: true } },
      { ...bulkShot('#waf_sets', ['REQUEST-911-METHOD-ENFORCEMENT', 'REQUEST-913-SCANNER-DETECTION'], 'Two WAF rule sets selected with the bulk actions bar offering Enable and Disable', { rows: 6 }), url: '/security/waf/rules' },
      {
        name: 'server-wide',
        url: '/security/waf/rules',
        alt: 'Disabled on all domains section with the rule IDs and tags turned off server-wide and the Save button',
        prepare: fill({ '#global_rules': '920350 942100', '#global_tags': 'attack-xss' }),
        crop: { from: 'main section:has(#server-wide)', pad: 16 },
      },
      { name: 'domain', url: '/security/waf/rules/drupal.tests.openpanel.org', alt: 'WAF settings of a single domain with its mode, level, app profiles and the disabled rule IDs and tags', crop: 'content' },
      { name: 'logs', url: '/security/waf/logs', alt: 'WAF Logs tab with the user filter, the blocked, would block and flagged totals and the domains hit the most', crop: { from: 'main', to: '#waf-domains tbody tr:nth-of-type(6)', fromTop: true, pad: 16 } },
      { name: 'logs-rules', url: '/security/waf/logs', viewportWidth: 1500, alt: 'Rules triggered table with the reason, hits, blocked requests, domains, paths and the Disable server-wide action', crop: { from: '#waf-rules > div', to: '#waf-rules tbody tr:nth-of-type(6)', pad: 8, right: true } },
      { name: 'logs-ips', url: '/security/waf/logs', alt: 'Top IP addresses table with the hits and blocked requests of each address', crop: { from: '#waf-ips > h2', to: '#waf-ips tbody tr:nth-of-type(5)', pad: 8, right: true } },
      { name: 'logs-requests', url: '/security/waf/logs', viewportWidth: 1500, alt: 'Latest requests table with the time, domain, IP address, request, status, result and the rules that matched', crop: { from: '#waf-events > h2', to: '#waf-events tbody tr:nth-of-type(8)', pad: 8, right: true } },
      { name: 'logs-domain', url: '/security/waf/logs/drupal.tests.openpanel.org', alt: 'WAF logs of a single domain with the Manage rules and Clear logs buttons and the rules triggered with Disable for domain and Disable server-wide actions', crop: { from: 'main', to: '#waf-rules tbody tr:last-of-type', fromTop: true, pad: 8 } },
    ],
  },  // the domains and per-user WAF tabs need real domains, the demo has them
  'security/waf-demo': {
    as: 'security/waf',
    shots: [
      { name: 'domains', url: '/security/waf/domains', alt: 'WAF Domains tab listing every domain with its user, mode, protection level and number of disabled rules, with the user filter and Manage and Logs actions', crop: { from: 'main', to: 'main table tbody tr:nth-of-type(10)', fromTop: true } },
      { name: 'user', url: '/security/waf/rules/testinguser', alt: 'WAF settings for all domains of a user with the mode for all domains, the rule ID to disable or enable on all of them and the table of the user domains', crop: { from: 'main', to: 'main table tbody tr:nth-of-type(6)', fromTop: true } },
    ],
  },

  'settings/locales_server': {
    as: 'settings/locales',
    url: '/settings/locales',
    shots: [
      { name: 'list', alt: 'Languages page listing locales with their provider, install status, default and Set as Default buttons', crop: { from: 'main', to: 'main table tbody tr:nth-of-type(12)', fromTop: true } },
      bulkShot('#tour-locales-table', ['de-de', 'es-es'], 'Two locales selected with the bulk actions bar offering Install, Update and Delete', { rows: 6 }),
    ],
  },
  // Databases and Email Deliverability are new in 2.0.17, shot on the test server:
  // ADMIN_URL=https://host:2087 node shoot.mjs --admin databases/mysql_server databases/postgresql_server databases/mongodb_server emails/deliverability_server emails/emails_server:add
  'databases/mysql_server': {
    as: 'databases/mysql',
    url: '/databases',
    shots: [
      { name: 'list', alt: 'Databases page on the MySQL tab listing every database with its owner, MySQL or MariaDB type, number of tables, size, the phpMyAdmin link and the row menu', prepare: dbRows, crop: { from: 'main', to: '#databases_table tbody tr:last-of-type', fromTop: true, pad: 16 } },
      {
        name: 'export',
        alt: 'Row menu of a database with Terminal, Export as .sql, Export as .sql.gz and Import',
        prepare: all(dbRows, click('#databases_table tbody tr:first-of-type button[aria-label^="More actions"]', 300)),
        crop: { from: '#databases_table thead', to: '[role="menu"]:visible', pad: 12, right: true },
      },
      {
        name: 'import',
        alt: 'Import dialog of a database with the file picker for a .sql or .sql.gz dump and the Import button',
        prepare: all(dbRows, click('#databases_table tbody tr:first-of-type button[aria-label^="More actions"]', 300), click('[role="menu"]:visible button:has-text("Import")', 300), rename({ sdffdsd: 'wp_blog' }, 'body')),
        viewportHeight: 900,
        crop: { from: 'div[x-show="imp.open"] > div', pad: 16, clamp: false },
      },
    ],
  },
  'databases/postgresql_server': {
    as: 'databases/postgresql',
    url: '/databases/postgresql',
    shots: [{ name: 'list', alt: 'Databases page on the PostgreSQL tab with the Refresh button and the table of PostgreSQL databases from running services', crop: 'content' }],
  },
  'databases/mongodb_server': {
    as: 'databases/mongodb',
    url: '/databases/mongodb',
    shots: [{ name: 'list', alt: 'Databases page on the MongoDB tab with the Refresh button and the table of MongoDB databases from running services', crop: 'content' }],
  },
  'emails/deliverability_server': {
    as: 'emails/deliverability',
    url: '/emails/deliverability',
    shots: [
      { name: 'list', alt: 'Email Deliverability page with the number of domains that need DNS changes and the DKIM, SPF, DMARC and overall status of every domain', prepare: deliverabilityRows, crop: { from: 'main', to: '#deliverability_table tbody tr:last-of-type', fromTop: true, pad: 16 } },
      {
        name: 'details',
        alt: 'Details of a domain with the current and expected DKIM, SPF and DMARC records',
        prepare: all(deliverabilityRows, click('#deliverability_table tbody tr.group td:first-child', 400)),
        crop: { from: '#deliverability_table thead', to: '#deliverability_table tbody tr.group:nth-of-type(4)', pad: 8 },
      },
    ],
  },
  // ADMIN_URL=https://host:2087 node shoot.mjs --admin emails/track_delivery_server
  'emails/track_delivery_server': {
    as: 'emails/track_delivery',
    url: '/emails/track',
    shots: [
      { name: 'list', alt: 'Track delivery page with the days email logs are kept, the search, user, direction, period and status filters, and sent and received emails of all users with their status', prepare: trackRows, crop: 'content' },
      {
        name: 'details',
        alt: 'Details of an email that was not delivered, with the reason in plain words, every step with the answer of the mail server, its size and message ID',
        prepare: all(trackRows, async page => { await page.locator('#track_table tr.track-row', { hasText: /Not delivered|Rejected/ }).first().click(); await page.waitForTimeout(400); }),
        crop: { from: '#track_table thead', to: '#track_table tbody tr:not(.track-row):has(ol)', pad: 8 },
      },
    ],
  },
  'emails/emails-demo': {
    as: 'emails/emails',
    url: '/emails/accounts',
    shots: [
      { name: 'list', alt: 'Emails page listing email accounts with their quota usage, webmail button and actions menu', prepare: async page => { await page.waitForTimeout(1500); }, crop: 'content' },
      bulkShot('#email_accounts_table', ['info@wp.tests.openpanel.org', 'test1@wp.tests.openpanel.org'], 'Two email accounts selected with the bulk actions bar offering Change password, Set quota, Remove quota, Restrict sending, Restrict receiving, Allow sending, Allow receiving and Delete', { wait: 1500 }),
      {
        name: 'add',
        alt: 'Add Email form with the username, a domain picked from the existing domains, its owner, the password with Generate and Show, the storage quota and Send welcome email',
        prepare: all(click('main a:has-text("Add email"), main button:has-text("Add email")', 400), async page => { await page.locator('main form[action="/emails/new"] select[name=domain]').selectOption({ index: 1 }); }, fill({ '#new_email_username': 'info', '#new_email_password': 'Xk7pQ2vLm9TzR4wd' }), click('main form[action="/emails/new"] button[aria-label="Show password"]', 200)),
        crop: { from: 'main', to: 'main form[action="/emails/new"] button[type=submit]', fromTop: true, pad: 20 },
      },
    ],
  },
  'advanced/crons_server': {
    as: 'advanced/crons',
    url: '/server/crons',
    shots: [
      { name: 'page', alt: 'Scheduler page listing OpenPanel system jobs with their cron schedule fields and command', crop: { content: 'main', maxHeight: 1000 } },
      bulkShot('#crons_table', 2, 'Two cron jobs selected with the bulk actions bar offering Change schedule, Disable, Logging on and Logging off', { rows: 6 }),
    ],
  },
};
