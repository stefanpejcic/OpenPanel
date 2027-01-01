// Short forms on the dashboard: add a domain, install a site, create an email, database, FTP account or container without another page
(function () {
  const cfg = JSON.parse(document.getElementById('dq-config').textContent), t = cfg.t;
  const byId = id => document.getElementById(id), sleep = ms => new Promise(r => setTimeout(r, ms));
  const headers = { 'X-Dashboard-Form': '1', 'X-CSRF-Token': window.csrf_token || '' };
  const query = o => { const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString(); return s ? '?' + s : '' };
  const random = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  const letters = n => Array.from({ length: n }, () => 'abcdefghijkmnpqrstuvwxyz'[random(24)]).join('');
  const post = (url, body) => fetch(url, { method: 'POST', headers, body: new URLSearchParams(body) });

  // answers are JSON, a refused domain and a lost login come as text
  async function send(url, body) {
    try {
      const res = await post(url, body), text = await res.text();
      try { return JSON.parse(text) } catch (e) { return { error: res.status === 403 && text.length < 200 ? text.trim() : t.netError } }
    } catch (e) { return { error: t.netError } }
  }
  // calls on(line) for every JSON line of an install
  async function stream(url, body, on) {
    const res = await post(url, body), reader = res.body.getReader(), dec = new TextDecoder();
    for (let buf = ''; ;) {
      const { done, value } = await reader.read();
      buf += done ? '\n' : dec.decode(value, { stream: true });
      const lines = buf.split('\n'); buf = lines.pop();
      for (const l of lines) { let d; try { d = JSON.parse(l) } catch (e) { continue } on(d) }
      if (done) return;
    }
  }

  // what the install says, shown as one of these
  const steps = {
    wordpress: [['Downloading', t.wpDownload], ['Extracting', t.wpExtract], ['Setting files permissions', t.perms], ['Creating database', t.wpDB], ['Importing WordPress tables', t.wpTables]],
    'website-builder': [['Creating files', t.files], ['Setting files', t.perms]],
  };

  document.addEventListener('alpine:init', () => Alpine.store('dq', {
    // pop is the form open in the card, dock the one that lives in the empty table and inl is set while it shows
    pop: '', inl: '', dock: '', kind: cfg.kind, t,
    dom: '', root: '', err: '', list: false, app: (cfg.tiles || [{}])[0]?.id, row: null, shown: false,
    tiles: cfg.tiles || [], domains: cfg.domains, sites: cfg.sites, byurl: false, gh: cfg.accounts.length > 0,
    account: cfg.accounts[0]?.id || '', repo: '', repos: [], repoBusy: false, repoErr: '', reposOf: '',
    token: '', mcpUrl: '', client: 'claude-code', copied: '', ver: '', lists: {}, vfail: false,
    made: [], creds: null, saving: false, own: false, f: {}, services: [],
    sitesLeft: cfg.sitesLeft, quickLeft: cfg.quickLeft,

    get names() { return this.domains.map(d => d.name) },
    get cur() { return this.tiles.find(a => a.id === this.app) || this.tiles[0] || {} },
    get mail() { return this.kind === 'emails' || this.kind === 'ftp' },
    get nodom() { return this.mail && !this.domains.length },
    full(k) { return k === 'site' ? this.sitesLeft === 0 : k === 'quick' ? this.quickLeft === 0 : false },

    // domain form
    get docroot() { return this.root || '/var/www/html/' + (this.ascii(this.dom) || (this.dock === 'domain' ? '' : 'example.com')) },
    get domainUrl() { return '/domains/new' + query({ domain: this.dom }) },
    // letters like š or 中 become xn-- the way the browser does it
    ascii(d) { d = d.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/.]+$/, ''); try { return /[^\x00-\x7f]/.test(d) ? new URL('http://' + d).hostname : d } catch (e) { return d } },

    // the field takes a domain or domain/subfolder
    get host() { return this.ascii(this.dom.split('/')[0]) },
    get sub() { return this.dom.split('/').slice(1).join('/').replace(/^\/+|\/+$/g, '').toLowerCase() },
    get known() { return this.domains.find(d => d.name === this.host) },
    // domains without a site first
    get free() {
      if (this.dom.includes('/')) return [];
      const l = this.names.filter(d => d !== this.dom).sort((x, y) => !!this.sites[x] - !!this.sites[y]), m = l.filter(d => d.includes(this.dom.toLowerCase()));
      return m.length || this.names.includes(this.dom) ? (m.length ? m : l) : [];
    },
    get vers() { return this.lists[this.app] || [] },
    get formUrl() {
      const domain = this.known ? this.host : '';
      if (this.app === 'git') return '/git' + query({ new: '1', domain, folder: domain && this.sub, ...(this.gh && !this.byurl ? { account: this.repo && this.account, repo: this.repo } : { url: this.repo }) });
      return (this.cur.href || '/auto-installer') + query({ domain, subdirectory: domain && this.sub, version: this.cur.versions && this.ver });
    },

    // short form of the list that stands in for websites
    reset() {
      this.f = { user: '', domain: this.names[0] || '', db: '', image: '', name: '', path: '', pass: '' }; this.own = false; this.err = ''; this.creds = null; this.generate();
      if (this.kind === 'containers') fetch('/containers/new?output=json').then(r => r.json()).then(d => { this.services = d.existing_services || []; this.suggest() }).catch(() => {});
    },
    // one of each kind the panel's strength check asks for
    generate() {
      const pick = s => s[random(s.length)], sets = ['abcdefghijkmnpqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '!@#%*-_'], a = sets.map(pick);
      while (a.length < 16) a.push(pick(sets.join('')));
      for (let i = a.length - 1; i > 0; i--) { const j = random(i + 1); [a[i], a[j]] = [a[j], a[i]] }
      this.f.pass = a.join('');
    },
    get dbuser() { return this.own ? this.f.user : (this.f.db || '').slice(0, 31) },
    get path() { return this.f.path || '/var/www/html/' + (this.f.domain || '') },
    // the name follows the image until it's typed
    suggest() {
      if (this.own && this.f.name || !this.f.image) return;
      let b = this.f.image.split('@')[0].split(':')[0].split('/').pop().toLowerCase().replace(/[^a-z0-9]/g, '');
      if (b && (b.length < 3 || !/^[a-z]/.test(b))) b = 'app' + b;
      let c = b, i = 2; while (this.taken(c)) c = b + i++;
      this.f.name = c;
    },
    get fullUrl() {
      const f = this.f;
      return { emails: '/emails/new' + query({ username: f.user, domain: f.domain }), databases: '/mysql/wizard' + query({ database_name: f.db, db_user: this.dbuser }), ftp: '/ftp/new' + query({ username: f.user, domain: f.domain, path: f.path }), containers: '/containers/new' + query({ image: f.image, service_name: f.name }) }[this.kind];
    },
    links(r) { return r.busy || r.failed ? [] : cfg.links.map(l => ({ ...l, Href: l.Href.replace('__name__', encodeURIComponent(r.name)) })) },
    taken(n) { return this.services.includes(n) || [...document.querySelectorAll('#dashboard_sites tbody td:first-child .truncate.font-medium')].some(e => e.textContent === n) },
    // the server checks all of this again, here it's only faster
    bad() {
      const f = this.f, p = f.pass, k = this.kind, addr = f.user + '@' + f.domain;
      const weak = p.length < 8 || p.length > 30 ? t.pwLength : !/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/\d/.test(p) ? t.pwWeak : '';
      if (k === 'emails') return !/^[a-z0-9._%+-]+$/i.test(f.user) ? t.emailUser : this.taken(addr) ? t.emailTaken.replace('{email}', addr) : weak;
      if (k === 'ftp') return !f.user ? t.ftpUser : !(this.path + '/').startsWith('/var/www/html/') || this.path.includes('..') ? t.ftpPath : weak;
      if (k === 'databases') return !f.db ? t.dbNeeded : !/^\w{1,63}$/.test(f.db) ? t.name63 : !/^\w{1,31}$/.test(this.dbuser) ? t.name31 : this.taken(f.db) ? t.dbTaken : weak;
      return !/^[a-z0-9][\w./:@-]*$/i.test(f.image) ? t.image : !/^[a-z]/.test(f.name) ? t.letter : f.name.length < 3 ? t.short : this.taken(f.name) ? t.nameTaken : '';
    },
    async create() {
      if (this.saving) return;
      this.err = this.bad(); if (this.err) return;
      const f = { ...this.f }, k = this.kind, path = this.path, dbuser = this.dbuser;
      if (k === 'containers') { this.container(f); return }
      this.saving = true;
      const d = await send(...{
        emails: ['/emails/new', { domain: f.domain, username: f.user, password: f.pass }],
        databases: ['/mysql/wizard', { database_name: f.db, db_user: dbuser, password: f.pass, privileges: 'ALL PRIVILEGES' }],
        ftp: ['/ftp/new', { username: f.user, domain: f.domain, password: f.pass, path }],
      }[k]);
      this.saving = false;
      if (d.error || !d.ok) { this.err = d.error || t.netError; return }
      const name = d.name || (k === 'databases' ? f.db : f.user + '@' + f.domain), from = this.box.offsetHeight, s = this.dock && byId('dq-stack');
      if (s) s.style.minHeight = s.offsetHeight + 'px';
      this.made = [{ name, sub: k === 'ftp' ? path : '', meta: '0 B' }, ...this.made];
      this.creds = k === 'databases' ? [[t.dbName, name], [t.dbUser, d.user || dbuser], [t.password, f.pass]] : k === 'ftp' ? [[t.username, name], [t.password, f.pass], [t.path, path]] : [[t.username, name], [t.password, f.pass]];
      if (this.quickLeft > 0) this.quickLeft--;
      this.grow(from); this.tile(k, 1);
    },
    // the row shows the steps, the server goes on when the page is left
    async container(f) {
      const row = o => this.made = this.made.map(r => r.name === f.name ? { ...r, ...o } : r), said = { validate: t.validate, save: t.save, pull: t.pull, start: t.start };
      let end = null;
      this.close(); this.undock();
      this.made = [{ name: f.name, sub: t.validate, busy: true }, ...this.made.filter(r => r.name !== f.name)];
      try { await stream('/containers/new', { stream: '1', image: f.image, service_name: f.name, cpu: '0.5', ram: '1G', pids: '500' }, d => { if (d.error || d.done) end = d; else if (said[d.step]) row({ sub: said[d.step] }) }) } catch (e) {}
      if (end?.done) { this.services.push(f.name); row({ sub: f.image, busy: false }) } else row({ sub: end?.error || t.netError, busy: false, failed: true });
    },

    choose(id) {
      this.app = id; this.err = ''; this.vfail = false; this.ver = this.vers[0] || '';
      if (this.cur.versions && !this.vers.length) this.load(this.cur);
      if (id === 'git' && this.gh && !this.byurl) this.loadRepos();
    },
    // same lists and rules as the install forms
    async load(a) {
      try {
        const d = await (await fetch(a.versions)).json(), cmp = (x, y) => y.localeCompare(x, undefined, { numeric: true });
        const l = a.id === 'wordpress' ? Object.entries(d).filter(([, s]) => s !== 'insecure').map(([v]) => v).sort(cmp).slice(0, 10) : a.id === 'joomla' ? d.versions.slice(0, 12) : d.map(v => v.latest);
        if (!l.length) throw 0;
        this.lists = { ...this.lists, [a.id]: l };
        if (this.app === a.id) Alpine.nextTick(() => this.ver = l[0]);
      } catch (e) { if (this.app === a.id) this.vfail = true }
    },
    async loadRepos() {
      if (this.reposOf === this.account || this.repoBusy) return;
      this.repoBusy = true; this.repoErr = ''; this.repo = ''; this.repos = [];
      const id = this.account;
      try {
        const d = await (await fetch('/git/github/repos.json' + query({ account: id }))).json();
        if (d.error) this.repoErr = d.error; else { this.repos = (d.repos || []).map(r => r.full_name); this.reposOf = id }
      } catch (e) { this.repoErr = t.netError }
      this.repoBusy = false;
      if (id !== this.account) this.loadRepos();
    },
    swap(v) { const h = this.box.offsetHeight; this.byurl = v; this.repo = ''; if (!v) this.loadRepos(); this.grow(h) },
    pick(id) { const h = this.box.offsetHeight; this.choose(id); this.grow(h) },
    // the card stays in place and grows or shrinks to the new content
    grow(from) {
      if (this.inl) return;
      Alpine.nextTick(() => {
        const c = this.box, to = c.offsetHeight;
        if (from && from !== to && !matchMedia('(prefers-reduced-motion: reduce)').matches) c.animate([{ height: from + 'px', overflow: 'hidden' }, { height: to + 'px', overflow: 'hidden' }], { duration: 180, easing: 'ease-out' });
      });
    },
    ask() { this.close(); const b = byId('ai-assistant-btn'), i = byId('ai-assistant-input'); if (!b || !i) return; if (b.getAttribute('aria-expanded') !== 'true') b.click(); i.focus() },
    // one day and nothing destructive, longer ones are made on the MCP page
    async newToken() {
      if (this.saving) return;
      this.saving = true; this.err = '';
      const d = await send('/account/mcp/create', { scope_form: '1', expires_in_days: '1' }), h = this.box.offsetHeight;
      this.saving = false;
      if (d.token) { this.mcpUrl = d.url; this.token = d.token } else this.err = d.error || t.netError;
      this.grow(h);
    },
    async copy(k, text) {
      try { await navigator.clipboard.writeText(text) } catch (e) {
        // plain http has no clipboard API
        const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); document.execCommand('copy'); a.remove();
      }
      this.copied = k; setTimeout(() => this.copied = '', 1500);
    },
    // same steps as on /account/mcp
    get snip() {
      const u = this.mcpUrl, b = 'Bearer ' + this.token, J = o => JSON.stringify(o, null, 2);
      return {
        'claude-code': [t.terminal, 'claude mcp add --transport http openpanel ' + u + ' \\\n  --header "Authorization: ' + b + '"'],
        'claude-desktop': [t.desktop, '"openpanel": ' + J({ command: 'npx', args: ['-y', 'mcp-remote', u, '--header', 'Authorization:${OPENPANEL_AUTH}'], env: { OPENPANEL_AUTH: b } })],
        codex: [t.codex, '[mcp_servers.openpanel]\nurl = "' + u + '"\nhttp_headers = { Authorization = "' + b + '" }'],
        cursor: [t.cursor, J({ mcpServers: { openpanel: { url: u, headers: { Authorization: b } } } })],
        vscode: [t.vscode, J({ servers: { openpanel: { type: 'http', url: u, headers: { Authorization: b } } } })],
        gemini: [t.terminal, 'gemini mcp add --transport http --header "Authorization: ' + b + '" openpanel ' + u],
      }[this.client];
    },

    // an empty table keeps its form ready but hidden, so opening it moves nothing
    on(k) { return this.pop === k || this.dock === k },
    move(k, into) { byId(into).appendChild(document.querySelector('#dq [data-panel=' + k + '], #dq-inline [data-panel=' + k + ']')) },
    park(k) {
      if (this.row) return;
      this.move(k, 'dq-inline'); this.dock = k;
      if (k === 'site') this.choose(this.app);
      if (k === 'quick') this.reset();
      Alpine.nextTick(() => this.fit());
    },
    // room for the tallest app, so switching between them doesn't move the page either
    async fit() {
      const s = byId('dq-stack'), b = document.querySelector('#dq-inline .dq-body');
      if (!b || this.dock !== 'site') { if (s) s.dataset.fit = ''; return }
      const was = this.app; let m = 0;
      b.style.setProperty('--dq-h', '0px');
      for (const a of this.tiles) { this.app = a.id; await sleep(60); m = Math.max(m, b.offsetHeight) }
      this.app = was; b.style.setProperty('--dq-h', m + 'px'); s.dataset.fit = '';
    },
    undock() { const k = this.dock; if (!k) return; const s = byId('dq-stack'); s.style.minHeight = s.offsetHeight + 'px'; this.dock = ''; this.inl = ''; this.move(k, 'dq-card') },
    openInline(k) {
      if (this.inl === k) { this.close(); return }
      this.pop = ''; this.dom = ''; this.root = ''; this.err = ''; this.list = false;
      if (k === 'quick') this.reset();
      this.inl = k;
      const c = byId('dashboard_sites'), w = Alpine.$data(c);
      // the Tools view has no table to open the form in
      if (w.view === 'tools') w.setView('overview');
      if (!w.open) w.toggle();
      Alpine.nextTick(() => { document.querySelector({ site: '#dq-inline [role=radio]', domain: '#dq-d', quick: '#qn-user' }[k])?.focus({ preventScroll: true }); c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) });
    },
    close() { this.pop = ''; this.inl = ''; if (this.creds) { this.undock(); this.creds = null } },
    get box() { return byId(this.dock && this.inl ? 'dq-inline' : 'dq-card') },
    toggle(k) {
      if (this.full(k)) return;
      if (this.dock === k) { this.openInline(k); return }
      this.inl = ''; this.creds = null;
      if (k === 'quick') this.reset();
      const from = this.pop ? byId('dq-card').offsetHeight : 0;
      if (!this.pop) this.dom = '';
      this.pop = this.pop === k ? '' : k; this.err = ''; this.list = false;
      if (!this.pop) return;
      if (k === 'site') this.choose(this.app);
      this.grow(from);
      if (k !== 'site') setTimeout(() => byId(k === 'domain' ? 'dq-d' : 'qn-user')?.focus(), 40);
    },
    tile(k, n) { const e = document.querySelector('#plan_tile_' + k + ' dd a span'); if (e && /^\d+$/.test(e.textContent.trim())) e.textContent = +e.textContent + n },
    async refresh() { const d = await (await fetch('/dashboard/quick.json')).json(); this.domains = d.domains; this.sites = d.sites; return d },

    async addDomain() {
      const d = this.ascii(this.dom), root = this.dock === 'domain' ? this.docroot : '/var/www/html/' + d;
      if (!/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(d)) { this.err = t.invalidDomain; return }
      if (this.names.includes(d)) { this.err = t.taken; return }
      if (!/^\/var\/www\/html\/[\w./-]+$/.test(root) || root.includes('..') || /^\/var\/www\/html\/backups(\/|$)/.test(root)) { this.err = t.docroot; return }
      const docked = this.dock === 'domain'; this.root = ''; this.close();
      showToast(t.adding + ' ' + d, 'loading');
      let out = '';
      try { out = await (await post('/domains/new', { domain_url: d, docroot: root, ...(cfg.php ? {} : { skip_containers: '--skip_containers' }) })).text() } catch (e) { out = t.netError }
      if (!/added successfully/i.test(out)) {
        let msg; try { msg = JSON.parse(out).error } catch (e) { msg = out.trim().split('\n').filter(l => /error/i.test(l))[0] || out.trim().split('\n').pop() }
        msg = (msg || t.addFailed + ' ' + d).slice(0, 300); showToast(msg, 'error');
        // back to the form with what was typed, unless something else is open
        if (!this.pop && !this.inl) { this.toggle('domain'); this.dom = d; if (docked) this.root = root; this.err = msg }
        return;
      }
      showToast(d + ' ' + t.added, 'success'); this.tile('domains', 1);
      try { await this.refresh() } catch (e) {}
      if (this.mail && !this.f.domain) this.f.domain = this.names[0] || '';
      if (this.kind === 'domains') { this.undock(); this.made = [{ name: d, sub: root, meta: this.domains.find(x => x.name === d)?.php || '' }, ...this.made] }
    },

    async install() {
      const h = this.host, a = this.cur, s = this.sub, name = h + (s ? '/' + s : ''), dom = this.known;
      if (s && (!/^[a-z0-9._-]+(\/[a-z0-9._-]+)*$/.test(s) || s.includes('..'))) { this.err = t.badSub; return }
      if (a.id === 'git') { if (h && !dom) this.err = t.notFound; else location.href = this.formUrl; return }
      if (!dom) { this.err = h ? t.notFound : t.select; return }
      if (this.sites[name]) { this.err = t.hasSite.replace('{target}', name); return }
      if (!a.direct) { location.href = this.formUrl; return }
      if (this.row?.state === 'busy') { this.err = t.inProgress + ' ' + this.row.name; return }
      const form = this.formUrl, body = { domain_id: dom.id, subdirectory: s };
      if (a.id === 'wordpress') Object.assign(body, { wordpress_version: this.ver || 'latest', admin_username: letters(8), admin_password: letters(4) + letters(4).toUpperCase() + String(1000 + random(9000)) + '!-' + letters(6) });
      const set = o => this.row = { ...this.row, ...o };
      let end = null;
      this.close(); this.undock(); this.start({ id: a.id, name, icon: a.icon, form, line: steps[a.id][0][1], state: 'busy' });
      try {
        await stream(a.href, body, d => {
          if (d.error) end = d;
          else if (/completed!/.test(d.status || '')) end = { done: true };
          else { const l = steps[a.id].find(([k]) => (d.status || '').startsWith(k)); if (l) set({ line: l[1] }) }
        });
      } catch (e) { if (!end) { this.follow(name); return } }
      if (!end) end = { error: t.stopped };
      if (end.error) { set({ state: 'failed', line: end.error }); return }
      this.finish(a.id === 'wordpress' ? t.wpDone : t.siteDone);
      if (a.id === 'wordpress') this.tile('databases', 1);
    },
    start(row) { this.shown = false; this.row = row; setTimeout(() => this.shown = true, 40) },
    finish(msg) {
      this.row = { ...this.row, state: 'done', line: this.tiles.find(a => a.id === this.row.id)?.name || '' };
      this.sites = { ...this.sites, [this.row.name]: this.row.id }; this.tile('websites', 1); if (this.sitesLeft > 0) this.sitesLeft--;
      if (msg) showToast(this.row.name + ': ' + msg, 'success');
    },
    // an install started before this page was opened, asked for until it's over
    async follow(name) {
      for (let bad = 0; bad < 10;) {
        await sleep(3000);
        let d; try { d = await this.refresh(); bad = 0 } catch (e) { bad++; continue }
        if (d.sites[name]) {
          const type = d.sites[name].toLowerCase(), id = type.includes('wordpress') ? 'wordpress' : type.includes('builder') ? 'website-builder' : '';
          this.row = { ...this.row, id, icon: this.tiles.find(a => a.id === id)?.icon || this.row.icon };
          this.finish(id === 'wordpress' ? t.wpDone : t.siteDone); if (!id) this.row.line = d.sites[name];
          return;
        }
        if (!d.running.includes(name)) break;
      }
      this.row = { ...this.row, state: 'failed', line: t.stopped };
    },
    login() {
      fetch('/wp-cli/login?domain=' + encodeURIComponent(this.row.name), { method: 'POST', headers }).then(r => r.json())
        .then(d => { if (d.login_link) window.open(d.login_link, '_blank'); else showToast(d.error || t.loginFailed, 'error') }).catch(() => showToast(t.loginFailed, 'error'));
    },
    init() {
      const name = cfg.running[0]; if (!name || !this.tiles.length) return;
      this.start({ id: '', name, icon: 'ri-window-line', form: '', line: t.installing, state: 'busy' }); this.follow(name);
    },
  }));
})();
