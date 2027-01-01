// forms that install an app: the fields over the full width, next to them how the new site will look and the button
(() => {
    const T = window.grInstallT || {};
    // the list of versions comes from the network: the last known one is there at once and the fresh one takes its place
    function keepVersions(main) {
        main.querySelectorAll('select[name$="version"]').forEach(x => {
            const key = 'gr-versions:' + location.pathname + ':' + x.name;
            let known = [];
            try { known = JSON.parse(localStorage.getItem(key)) || []; } catch (e) { /* nothing remembered */ }
            const before = [...x.options].filter(o => !o.value).length;
            if (x.options.length > before) return;
            const put = (v, t, wait) => { const o = new Option(t, v); o.dataset.old = 1; if (wait) o.dataset.wait = 1; x.add(o); };
            if (known.length) known.forEach(o => put(o[0], o[1]));
            else if (!before) put('', T.wait || '…', true);
            new MutationObserver(() => {
                const fresh = [...x.options].filter(o => !o.dataset.old && o.value);
                if (!fresh.length) return;
                const mine = x.dataset.picked;
                x.querySelectorAll('[data-old]').forEach(o => o.remove());
                if (mine && fresh.some(o => o.value === mine)) x.value = mine;
                try { localStorage.setItem(key, JSON.stringify(fresh.map(o => [o.value, o.textContent]))); } catch (e) { /* private window */ }
                x.dispatchEvent(new Event('change', { bubbles: true }));
            }).observe(x, { childList: true });
            x.addEventListener('change', e => { if (e.isTrusted) x.dataset.picked = x.value; });
        });
    }
    function setup() {
        const form = document.querySelector('#toAddActive #installForm');
        if (!form || form.classList.contains('gi-form')) return;
        const $ = id => document.getElementById(id), button = form.querySelector('button[type=submit]'), actions = button && button.parentElement, domain = $('domain_id');
        document.querySelectorAll('#toAddActive,#progressUI').forEach(x => x.classList.add('gi'));
        if (!actions || !domain) return;
        form.classList.add('gi-form');
        const main = document.createElement('div'), side = document.createElement('aside');
        main.className = 'gi-main';
        side.className = 'gi-side';
        main.append(...[...form.children].filter(x => x !== actions));
        side.innerHTML = '<div class="gi-win"><div class="gi-bar"><i></i><i></i><i></i><p dir="ltr"></p></div><div class="gi-page"><em></em><div><b></b><span></span></div><u></u><u></u><u></u></div></div><h2 dir="ltr"></h2><dl></dl>';
        side.append(actions);
        form.append(main, side);

        const name = side.querySelector('.gi-page b'), tag = side.querySelector('.gi-page span'), url = side.querySelector('.gi-bar p'), head = side.querySelector('h2'), list = side.querySelector('dl');
        const picked = el => el && el.selectedOptions && el.selectedOptions[0] && el.value ? el.selectedOptions[0].textContent.trim() : '';
        const title = form.querySelector('[name=website_name],[name=site_name],[name=site_title],[name=service_name]'), about = form.querySelector('[name=site_description]');
        // what was chosen, each with the name its field has in the form
        const called = x => { const l = (x.id && form.querySelector('label[for="' + x.id + '"]')) || x.closest('label'); if (!l) return ''; const c = l.cloneNode(true); c.querySelectorAll('[x-show],i,button,svg,[role=tooltip],.text-gray-500,.text-gray-400,.sr-only,input,select').forEach(y => y.remove()); return c.textContent.replace(/[*\s]+/g, ' ').trim(); };
        // always the same lines, an empty one waits with a dash, so nothing comes in later
        const kept = /^(\w+_)?version$|^port$|^(cpu|mem|ram|pids)_?\w*$|^(admin_)?(user|username|email)$/;
        const fields = () => [...main.querySelectorAll('input,select')].filter(x => kept.test(x.name) && x.type !== 'hidden').sort((a, b) => /email$/.test(a.name) - /email$/.test(b.name));
        const shown = x => {
            const v = x.tagName === 'SELECT' ? (x.selectedOptions[0] && !x.selectedOptions[0].dataset.wait ? x.selectedOptions[0].textContent.trim() : '') : x.value.trim();
            return v && /^(ram|mem)/.test(x.name) && /^[\d.]+$/.test(v) ? v + ' GB' : v;
        };
        keepVersions(main);
        const row = (k, v, wide) => { const d = document.createElement('div'), a = document.createElement('dt'), c = document.createElement('dd'); a.textContent = k; c.textContent = c.title = v; c.dir = 'auto'; d.append(a, c); d.classList.toggle('is-long', !!wide); return d; };
        const site = () => { const d = picked(domain), sub = ($('subdirectory')?.value || '').replace(/^\/+|\/+$/g, ''); return d && d + (sub ? '/' + sub : ''); };
        function draw() {
            const where = site();
            side.classList.toggle('is-set', !!where);
            url.textContent = where || T.pick || '';
            name.textContent = title?.value || where || document.querySelector('.op-page-header h1')?.textContent || '';
            tag.textContent = about?.value || '';
            head.textContent = where || T.pick || '';
            const rows = fields().map(x => [called(x), shown(x) || '–', /email$/.test(x.name)]).filter(r => r[0]);
            rows.push([T.folder || 'Folder', ($('path')?.textContent || '') + ($('display_subdirectory')?.textContent || ''), true]);
            list.replaceChildren(...rows.map(r => row(...r)));
            // a short one without a neighbour takes the whole line
            let open = null;
            [...list.children].forEach(d => { if (d.classList.contains('is-long')) { open && open.classList.add('is-long'); open = null; } else open = open ? null : d; });
            open && open.classList.add('is-long');
        }
        ['input', 'change', 'click'].forEach(e => form.addEventListener(e, () => setTimeout(draw, 0)));
        draw();
        ['DOMContentLoaded', 'load'].forEach(e => addEventListener(e, draw));
        document.addEventListener('alpine:initialized', draw);
        addEventListener('load', () => setTimeout(draw, 300));
    }

    // only for the website builder, when the new site is really there
    function party() {
        const done = document.getElementById('installSuccess');
        if (!done || !/website-?builder/.test(location.pathname)) return;
        new MutationObserver((_, o) => { if (!done.classList.contains('hidden')) { o.disconnect(); confetti(); } }).observe(done, { attributes: true, attributeFilter: ['class'] });
    }
    function confetti() {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const c = document.createElement('canvas'), x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight, C = ['#34d399', '#60a5fa', '#fbbf24', '#f472b6', '#a78bfa', '#fafafa'], P = [];
        let t0;
        c.className = 'gi-confetti'; c.setAttribute('aria-hidden', 'true'); document.body.append(c);
        for (let k = 0; k < (W < 700 ? 70 : 140); k++) { const l = k % 2; P.push({ x: l ? 0 : W, y: H * .75, vx: (l ? 1 : -1) * (.25 + Math.random() * .75) * W * .75, vy: -(.6 + Math.random() * .6) * H * 1.05, s: 5 + Math.random() * 5, r: Math.random() * 6, vr: (Math.random() - .5) * 14, c: C[k % C.length] }); }
        requestAnimationFrame(function f(t) {
            t0 = t0 || t;
            const d = (t - t0) / 1000, g = (1 - Math.exp(-1.6 * d)) / 1.6;
            x.clearRect(0, 0, W, H);
            if (d > 2.4) return c.remove();
            x.globalAlpha = Math.min(1, (2.4 - d) / .6);
            P.forEach(q => { x.save(); x.translate(q.x + q.vx * g, q.y + q.vy * g + H * .55 * d * d); x.rotate(q.r + q.vr * d); x.scale(1, Math.cos(q.vr * d)); x.fillStyle = q.c; x.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2); x.restore(); });
            requestAnimationFrame(f);
        });
    }
    // the card is there from the first paint: the form is put together as soon as the whole of it has arrived, until then css keeps it hidden
    window.grInstall = setup;
    const early = new MutationObserver(() => { if (document.getElementById('progressUI')) { early.disconnect(); setup(); } });
    early.observe(document.documentElement, { childList: true, subtree: true });
    addEventListener('DOMContentLoaded', () => { early.disconnect(); setup(); party(); });
})();
