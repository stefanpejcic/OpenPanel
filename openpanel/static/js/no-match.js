// "nothing matches" under a list: data-no-match has the selector of the table, shown when the search or a filter hides every row
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-no-match]').forEach((note) => {
        const body = document.querySelector(note.dataset.noMatch)?.tBodies[0];
        if (!body) return;
        const rows = () => [...body.rows].filter((r) => r.parentNode === body && r.hasAttribute('x-show'));
        let later = 0;
        const check = () => {
            later = 0;
            const all = rows();
            // a folded group hides its rows too, its title still shows
            note.hidden = !all.length || all.some((r) => r.style.display !== 'none');
        };
        new MutationObserver(() => { later = later || setTimeout(check); }).observe(body, { attributes: true, attributeFilter: ['style'], childList: true, subtree: true });
        check();
    });
});
