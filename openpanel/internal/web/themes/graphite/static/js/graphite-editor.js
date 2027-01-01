// the file editors look and work like the one in OpenAdmin: CodeMirror stays, around it a bar with find, wrap, full screen and save
(() => {
    const T = window.grEditorT || {}, t = k => T[k] || k;
    const icon = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="' + d + '"/></svg>';
    const tool = (name, label, d) => `<button type="button" class="ge-tool" data-ge="${name}" title="${t(label)}" aria-label="${t(label)}">${icon(d)}</button>`;
    // parts of a line that get a colour: comment, text in quotes, the word that matters, number or address
    const PARTS = [['comment', /^(?:[#;]|\/\/).*/, true], ['comment', /^\s#\s.*/], ['string', /^"[^"]*"|^'[^']*'/], ['keyword', /^<?\/?[A-Za-z_][\w.-]*/, true], ['number', /^\d[\w.:]*/]];
    const mode = () => ({
        token(stream) {
            if (stream.sol()) { stream.eatSpace(); stream.opStart = stream.pos; if (stream.eol()) return null; }
            const first = stream.pos === stream.opStart;
            for (const [cls, re, start] of PARTS) if ((!start || first) && stream.match(re)) return cls;
            if (!stream.match(/^[A-Za-z_][\w.-]*/)) stream.next();
            return null;
        },
    });

    function dress(el) {
        const cm = el.CodeMirror;
        if (!cm || el.closest('.ge')) return;
        const ta = cm.getTextArea(), form = ta && ta.closest('form'), head = document.querySelector('.op-page-header');
        const box = document.createElement('div');
        box.className = 'ge';
        box.innerHTML = `<div class="ge-bar"><span class="ge-file" dir="ltr"><b></b></span><span class="ge-dirty" hidden><i aria-hidden="true"></i>${t('Unsaved')}</span><span class="ge-tools">`
            + tool('find', 'Find', 'M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.5 4.5L20 20') + tool('wrap', 'Wrap long lines', 'M4 6h16M4 12h13a3 3 0 0 1 0 6h-4m2.5-2.5L13 18l2.5 2.500M4 18h5') + tool('full', 'Full screen', 'M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5')
            + `</span></div><div class="ge-find" hidden><input type="search" aria-label="${t('Find')}" placeholder="${t('Find')}" autocomplete="off" spellcheck="false"><span role="status"></span>`
            + tool('prev', 'Previous', 'm6 15 6-6 6 6') + tool('next', 'Next', 'm6 9 6 6 6-6') + tool('close', 'Close', 'M6 6l12 12M18 6 6 18')
            + '</div><div class="ge-body" dir="ltr"></div><div class="ge-foot"><span class="ge-pos"></span></div>';
        const $ = s => box.querySelector(s), name = (head?.querySelector('code, .font-mono')?.textContent || ta?.getAttribute('aria-label') || '').trim();
        $('.ge-file b').textContent = name;
        el.before(box);
        $('.ge-body').append(el);
        box.parentElement.classList.add('ge-host');

        // save is next to the text, also in full screen, it stays the page's own button
        const save = form && [...form.querySelectorAll('button[type=submit]')].filter(b => !/restore|reset/.test(b.value)).pop();
        if (save) { save.className = 'ge-save'; save.title = 'Ctrl+S'; $('.ge-tools').append(save); }

        cm.setOption('theme', 'default');
        cm.setOption('mode', null);
        window.CodeMirror.defineMode('op-conf', mode);
        cm.setOption('mode', 'op-conf');
        cm.setSize(null, '100%');

        const clean = cm.changeGeneration(true);
        const state = () => {
            const c = cm.getCursor();
            $('.ge-pos').textContent = `${t('Line')} ${c.line + 1}:${c.ch + 1} / ${cm.lineCount()}`;
            const now = cm.getLineHandle(c.line);
            if (now !== box.now) { if (box.now) cm.removeLineClass(box.now, 'background', 'ge-now'); cm.addLineClass(now, 'background', 'ge-now'); box.now = now; }
        };
        cm.on('cursorActivity', state);
        cm.on('change', () => { $('.ge-dirty').hidden = cm.isClean(clean); state(); });
        state();

        const bar = $('.ge-find'), input = bar.querySelector('input'), count = bar.querySelector('[role=status]');
        let over = null, hits = [], at = -1;
        const look = () => {
            if (over) cm.removeOverlay(over);
            over = null; hits = []; at = -1;
            const q = input.value.toLowerCase();
            if (!q || bar.hidden) { count.textContent = ''; return; }
            const text = cm.getValue().toLowerCase();
            for (let i = text.indexOf(q); i >= 0 && hits.length < 5000; i = text.indexOf(q, i + q.length)) hits.push(i);
            over = { token(s) { const i = s.string.toLowerCase().indexOf(q, s.pos); if (i === s.pos) { s.pos += q.length; return 'ge-hit'; } if (i > 0) s.pos = i; else s.skipToEnd(); return null; } };
            cm.addOverlay(over);
            count.textContent = hits.length;
        };
        const step = way => {
            if (!hits.length) return;
            at = (at + way + hits.length) % hits.length;
            const from = cm.posFromIndex(hits[at]), to = cm.posFromIndex(hits[at] + input.value.length);
            cm.setSelection(from, to);
            cm.scrollIntoView({ from, to }, 120);
            count.textContent = `${at + 1} / ${hits.length}`;
        };
        const find = on => {
            bar.hidden = !on;
            $('[data-ge=find]').setAttribute('aria-expanded', on);
            if (on) { if (cm.somethingSelected() && !cm.getSelection().includes('\n')) input.value = cm.getSelection(); input.focus(); input.select(); }
            look();
            if (!on) cm.focus();
            cm.refresh();
        };
        const full = on => {
            box.classList.toggle('ge-is-full', on);
            document.documentElement.classList.toggle('ge-lock', on);
            $('[data-ge=full]').setAttribute('aria-pressed', on);
            cm.refresh();
            cm.focus();
        };
        input.addEventListener('input', () => { look(); if (hits.length) step(1); });
        input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); step(e.shiftKey ? -1 : 1); } });
        box.addEventListener('click', e => {
            const b = e.target.closest('[data-ge]'), what = b && b.dataset.ge;
            if (what === 'find') find(bar.hidden);
            if (what === 'close') find(false);
            if (what === 'prev') step(-1);
            if (what === 'next') step(1);
            if (what === 'full') full(!box.classList.contains('ge-is-full'));
            if (what === 'wrap') { const on = !cm.getOption('lineWrapping'); cm.setOption('lineWrapping', on); b.setAttribute('aria-pressed', on); }
        });
        box.addEventListener('keydown', e => {
            const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
            if (mod && k === 's' && save) { e.preventDefault(); e.stopPropagation(); save.click(); }
            else if (mod && k === 'f') { e.preventDefault(); e.stopPropagation(); find(true); }
            else if (k === 'escape' && !bar.hidden) { e.stopPropagation(); find(false); }
            else if (k === 'escape' && box.classList.contains('ge-is-full')) { e.stopPropagation(); full(false); }
        }, true);
        new ResizeObserver(() => cm.refresh()).observe($('.ge-body'));
    }
    const all = () => document.querySelectorAll('.CodeMirror').forEach(dress);
    addEventListener('DOMContentLoaded', () => { all(); setTimeout(all, 0); addEventListener('load', all); });
})();
