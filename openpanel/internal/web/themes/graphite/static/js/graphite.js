// the frame of the Graphite theme, in the head so it runs before the first paint
(function () {
    const root = document.documentElement;
    root.classList.add('op-bold');

    // the object drawn on the header of a page, one for every section
    const path = location.pathname;
    const art = [[/^\/(backup)/, 'backups'], [/^\/(files|file-manager|ftp|fix-permissions|files\.trash)/, 'files'], [/^\/(domains\/(stats|log)|server\/usage|disk-usage|inodes-explorer|summary|error-logs|server\/stats)/, 'stats'],
        [/^\/(server\/webserver_conf|domains\/vhosts|containers\/webserver)/, 'settings'], [/^\/domain/, 'domains'], [/^\/(mysql|postgresql|mongodb|phpmyadmin|pgadmin)/, 'databases'], [/^\/email/, 'emails'], [/^\/php/, 'php'],
        [/^\/cronjobs/, 'cron'], [/^\/cache/, 'cache'], [/^\/(containers|services|process-manager)/, 'services'], [/^\/(server\/(waf|bot)|security|malware|imunify|account\/(2fa|passkeys|sessions|activity|login-history))/, 'security'],
        [/^\/account/, 'accounts'], [/^\/server/, 'server']].find(a => a[0].test(path))?.[1] || 'websites';
    const base = (document.currentScript?.src || '').replace(/js\/graphite\.js.*$/, ''), query = (document.currentScript?.src || '').split('?')[1];
    root.style.setProperty('--art', `url("${base}img/art/${art}.svg${query ? '?' + query : ''}")`);

    // the title row of a page becomes its dark header, called right after the page's own markup
    window.grHeader = function () {
        const h1 = document.querySelector('#no_margin_for_iframe h1');
        const head = h1 && (h1.closest('.px-4.pt-6, .px-4.pt-4, .px-4.py-4') || h1.closest('.border-b.flex.p-4'));
        if (!head || head.closest('.fixed') || head.classList.contains('op-hero')) return;
        head.classList.add('op-page-header', 'dark');
        // the views of a website are a menu beside them, narrow screens keep the row with "More"
        const tabs = document.querySelector('main ul[role=tablist][data-tab-overflow]'), row = tabs?.parentElement?.parentElement;
        if (row?.matches('.flex-col') && innerWidth >= 1320) { tabs.removeAttribute('data-tab-overflow'); row.classList.add('gr-tabs'); }
        const nav = document.querySelector('main nav button[role=tab]')?.closest('nav');
if (nav) {
            nav.parentElement.classList.add('gr-tabs', 'gr-tabs-2');
            let row = 1;
            for (let el = nav.previousElementSibling; el; el = el.previousElementSibling) { if (el.offsetHeight) row++; el.style.gridColumn = '1 / -1'; }
            nav.style.gridRow = row + ' / span 40';
        }
    };
    // the browser can paint while the page is still coming, the header is marked as soon as its title is there so nothing moves later
    const early = new MutationObserver(() => {
        if (!document.querySelector('#no_margin_for_iframe h1')) return;
        early.disconnect();
        window.grHeader();
    });
    early.observe(root, { childList: true, subtree: true });
    addEventListener('DOMContentLoaded', () => early.disconnect());

    // dates are in the language of the panel, not of the browser
    const tongue = root.lang && root.lang !== 'en' ? root.lang : 'en-GB';
    ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString'].forEach(k => { const old = Date.prototype[k]; Date.prototype[k] = function (l, o) { return old.call(this, l || tongue, o); }; });

    // these messages belong to the page, not to a box of the browser
    window.alert = text => window.showToast ? showToast(String(text), 'error') : console.error(text);

    // the question itself is the title, what it does is the text under it
    let ask;
    Object.defineProperty(window, 'opConfirm', { configurable: true, get: () => ask, set(f) {
        ask = (message, opts) => {
            const m = !(opts && opts.title) && String(message || '').trim().match(/^([^?]{4,120}\?)\s*([\s\S]*)$/);
            if (!m) return f(message, opts);
            const verb = (m[1].match(/^(delete|remove|kill|disable|clear|leave|detach|stop|reset|drop|terminate|restart|cancel)\b/i) || [])[1];
            return f(m[2], { ok: verb && verb[0].toUpperCase() + verb.slice(1).toLowerCase(), danger: !!verb, ...opts, title: m[1] });
        };
    } });

    // where the last click was, dialogs grow out of it, the keyboard opens them in the middle
    addEventListener('pointerdown', e => { root.style.setProperty('--cx', e.clientX + 'px'); root.style.setProperty('--cy', e.clientY + 'px'); }, true);
    addEventListener('keydown', () => { root.style.removeProperty('--cx'); root.style.removeProperty('--cy'); }, true);

    // pages fade into each other, the header stays where it is
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const isLogin = url => /^\/(login|logout|reset_password)(\/|$)/.test(new URL(url).pathname);
    addEventListener('pageswap', e => { if (e.viewTransition && e.activation?.entry?.url && !isLogin(e.activation.entry.url)) root.classList.add('op-vt'); });
    addEventListener('pagereveal', e => {
        root.classList.remove('op-vt');
        if (!e.viewTransition) return;
        const from = window.navigation?.activation?.from?.url;
        if (calm.matches || !from || isLogin(from)) return e.viewTransition.skipTransition();
        root.classList.add('op-vt', 'op-came');
        const clear = () => root.classList.remove('op-vt');
        e.viewTransition.finished.then(clear, clear);
    });

    // the phone's keyboard needs the room of the bottom bar
    const types = el => el.matches?.('main textarea, main select, main input:not([type=checkbox], [type=radio])');
    document.addEventListener('focusin', e => root.classList.toggle('gr-typing', !!types(e.target)));
    document.addEventListener('focusout', () => root.classList.remove('gr-typing'));

    document.addEventListener('click', e => {
        const b = e.target.closest('#op-dock [data-dock]');
        if (!b) return;
        e.stopPropagation();
        if (b.dataset.dock === 'menu') toggleSidebar(); else dispatchEvent(new CustomEvent('op-search'));
    });

    document.addEventListener('DOMContentLoaded', () => {
        // a list that is wider than its place keeps the column with the actions in view
        const acts = t => { const h = t.tHead?.rows[0]?.lastElementChild; return h && !!t.tBodies[0]?.querySelector('tr>:last-child :is(a,button,form)'); };
        // a wide column would hide the rest of the list, on a phone most of all
        const fits = (t, el) => t.tHead.rows[0].lastElementChild.offsetWidth <= el.clientWidth * (el.clientWidth < 640 ? .2 : .3);
        const wide = t => { let el = t.parentElement; while (el && el.tagName !== 'MAIN' && !/auto|scroll/.test(getComputedStyle(el).overflowX)) el = el.parentElement; t.classList.toggle('op-pinned', !!el && el.tagName !== 'MAIN' && t.offsetWidth > el.clientWidth + 1 && fits(t, el)); };
        const sized = new ResizeObserver(list => list.forEach(e => (e.target._lists || [e.target]).forEach(wide)));
        const known = new WeakSet();
        // an empty list is one sentence, without the titles of its columns
        const bare = t => { const r = t.tBodies[0]?.rows; t.classList.toggle('gr-empty', !!r && r.length === 1 && r[0].cells.length === 1 && r[0].cells[0].colSpan > 2); };
        const scan = () => document.querySelectorAll('main table.text-sm').forEach(t => {
            bare(t);
            if (known.has(t) || !acts(t)) return;
            known.add(t);
            t.classList.add('op-acted');
            sized.observe(t);
            const p = t.parentElement;
            (p._lists = p._lists || []).push(t);
            sized.observe(p);
        });
        scan();
        const main = document.querySelector('main');
        let later = 0;
        if (main) new MutationObserver(() => { later = later || requestAnimationFrame(() => { later = 0; scan(); }); }).observe(main, { childList: true, subtree: true });
    });
})();

// a class and not :has([data-popper-placement]) in the css: with that the browser restyles the whole page each time a menu is set up, 17 seconds on a
// list of 2000 domains
['click', 'keyup'].forEach(function (e) {
    document.addEventListener(e, function () {
        setTimeout(function () {
            document.querySelectorAll('.op-page-header.dark').forEach(function (h) { h.classList.toggle('gr-over', !!h.querySelector('[data-popper-placement]:not(.hidden)')); });
        });
    }, true);
});

// each pinned cell is a layer of its own, so the cells below would lie over an open menu
(() => {
    let over = null;
    const isOpen = cell => [...cell.querySelectorAll('[class*="z-50"],[role=menu],[data-popper-placement]')].some(m => m.offsetWidth);
    const check = cell => {
        if (over && (over !== cell || !isOpen(over))) { over.classList.remove('op-over'); over = null; }
        if (cell && cell.isConnected && getComputedStyle(cell).position === 'sticky' && isOpen(cell)) { cell.classList.add('op-over'); over = cell; }
    };
    ['click', 'keyup'].forEach(type => document.addEventListener(type, e => {
        const cell = e.target.closest?.('main td') || null;
        // the second look is for menus that fade out or open late
        setTimeout(check, 0, cell);
        setTimeout(check, 250, cell);
    }, true));
    // a scroll closes the menus too
    document.addEventListener('scroll', () => { if (over) [0, 250].forEach(ms => setTimeout(() => check(over), ms)); }, { capture: true, passive: true });
})();
