// the account on the right lights up part by part while someone types, the fields themselves never leave the form
(function () {
    const art = document.querySelector('.login-art .acct');
    if (!art) return;
    const fields = [...document.querySelectorAll('.login-card input:not([type=hidden])')];
    const parts = ['databases', 'websites', 'emails', 'disk', 'memory', 'cpu'];
    const draw = () => {
        const typed = fields.reduce((n, el) => n + Math.min(el.value.length, 8), 0), full = Math.max(fields.length * 8, 6);
        const on = Math.ceil(Math.min(1, typed / full) * parts.length);
        parts.forEach((name, i) => art.querySelectorAll('[data-part="' + name + '"]').forEach(el => {
            el.classList.toggle('is-on', i < on);
            el.style.setProperty('--v', i < on ? .45 : 0);
        }));
    };
    document.addEventListener('input', draw);
    document.addEventListener('submit', () => art.querySelectorAll('[data-part]').forEach(el => el.classList.add('is-on', 'is-busy')));
    draw();
    // the browser fills a saved password a moment later
    setTimeout(draw, 400);
})();
