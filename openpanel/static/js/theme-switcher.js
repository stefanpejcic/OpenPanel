// theme picker in the user menu: light, dark, or split (dark sidebar, light content)
(function () {
    const group = document.getElementById('theme-modes');
    if (!group) return;
    const root = document.documentElement;
    const sidebar = document.getElementById('sidebar');
    const btns = Array.from(group.querySelectorAll('[data-theme]'));
    const current = () => root.classList.contains('dark') ? 'dark' : root.classList.contains('theme-split') ? 'split' : 'light';
    const sync = () => {
        const mode = current();
        btns.forEach(b => {
            const on = b.dataset.theme === mode;
            b.setAttribute('aria-checked', String(on));
            b.tabIndex = on ? 0 : -1;
        });
    };
    // transitions pause for a frame so colors don't animate on the flip
    const set = mode => {
        const pause = document.createElement('style');
        pause.textContent = '*,*::before,*::after{transition:none!important}';
        document.head.appendChild(pause);
        root.classList.toggle('dark', mode === 'dark');
        root.classList.toggle('theme-split', mode === 'split');
        if (sidebar) sidebar.classList.toggle('dark', mode === 'split');
        localStorage.setItem('color-theme', mode);
        sync();
        window.getComputedStyle(pause).opacity;
        requestAnimationFrame(() => pause.remove());
    };
    btns.forEach(b => b.addEventListener('click', () => set(b.dataset.theme)));
    // arrow keys move between the three like any radio group
    group.addEventListener('keydown', e => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = btns[(btns.findIndex(b => b.dataset.theme === current()) + step + btns.length) % btns.length];
        set(next.dataset.theme);
        next.focus();
    });
    sync();
})();
