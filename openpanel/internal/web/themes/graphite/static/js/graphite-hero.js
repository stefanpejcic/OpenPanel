// the header of the dashboard, disk and memory come from what the page already fetched
(function () {
    const hero = document.getElementById('gr-hero');
    if (!hero) return;
    addEventListener('dashboard-resources', e => {
        for (const key of ['disk', 'mem']) {
            const x = e.detail[key], box = hero.querySelector('[data-k="' + key + '"]');
            // nothing collected yet
            if (!box || !x || !x.allocated) continue;
            const pct = Math.round(parseFloat(x.percentage) || 0), [used, of] = box.querySelectorAll('a > span');
            used.textContent = x.used;
            used.className = pct >= 95 ? 'text-red-500' : pct >= 85 ? 'text-yellow-500' : '';
            of.textContent = ' / ' + x.allocated;
            box.hidden = false;
        }
    });
    // "Not now" hides this one for a month
    hero.addEventListener('click', e => {
        const b = e.target.closest('[data-skip]');
        if (!b) return;
        const old = (document.cookie.match(/(?:^|; )hero_skip=([\w.]*)/) || [])[1];
        document.cookie = 'hero_skip=' + [...new Set((old ? old.split('.') : []).concat(b.dataset.skip))].join('.') + '; path=/; max-age=2592000; SameSite=Lax';
        location.reload();
    });
})();
