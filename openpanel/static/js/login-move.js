// signing in folds the login form into the menu, logging out opens the menu back into the form
(function () {
    const { page, ms, menu } = document.currentScript.dataset;
    if (!window.navigation || !('onpagereveal' in window)) return;

    const root = document.documentElement;
    const dark = root.classList.contains('dark');
    const menuColor = dark || localStorage.getItem('color-theme') === 'split' ? 'var(--color-gray-950)' : menu;
    const formColor = dark ? '#121212' : '#fff';
    const onLogin = page === 'login';
    const isLogin = url => /^\/(login|reset_password)(\/|$)/.test(new URL(url).pathname);
    const time = share => Math.round(ms * share) + 'ms';
    const LOGIN_HALF = root.dir === 'rtl' ? 'clip-path: inset(0 50% 0 0);' : 'clip-path: inset(0 0 0 50%);'; // only the side with the cubes

    const style = document.createElement('style');
    style.textContent = `
    @media (min-width: 1024px) and (prefers-reduced-motion: no-preference) {
      @view-transition { navigation: auto; }
      ${onLogin ? '.login' : '#sidebar'} { view-transition-name: panel-left; }
      ${onLogin ? '.login-head > *' : '#logo_section .brand, #logo_section img, #rail-logo'} { view-transition-name: panel-logo; }
      ::view-transition { background: ${dark ? '#1d1d1d' : '#f2f2f2'}; }
      ::view-transition-old(*), ::view-transition-new(*) { mix-blend-mode: normal; }
      ::view-transition-old(root) { ${onLogin ? '' : LOGIN_HALF} animation: move-out ${time(.6)} ease both; }
      ::view-transition-new(root) { ${onLogin ? LOGIN_HALF : ''} animation: move-in ${time(.6)} ${time(.3)} ease both; }
      ::view-transition-group(panel-left), ::view-transition-group(panel-logo) { animation-duration: ${time(1)}; animation-timing-function: cubic-bezier(.65, 0, .2, 1); }
      ::view-transition-group(panel-left) { overflow: clip; }
      ::view-transition-image-pair(panel-left) { animation: move-color ${time(1)} ease both; }
      ::view-transition-old(panel-left), ::view-transition-new(panel-left), ::view-transition-old(panel-logo), ::view-transition-new(panel-logo) { width: auto; height: 100%; }
      ::view-transition-old(panel-left), ::view-transition-old(panel-logo) { animation: move-out ${time(.3)} ease both; }
      ::view-transition-new(panel-left), ::view-transition-new(panel-logo) { animation: move-in ${time(.5)} ${time(.5)} ease both; }
      /* the logo is on both pages, it slides without fading */
      ::view-transition-old(panel-logo):not(:only-child) { display: none; }
      ::view-transition-new(panel-logo):not(:only-child) { animation: none; }
    }
    @keyframes move-color { from { background: ${onLogin ? menuColor : formColor}; } to { background: ${onLogin ? formColor : menuColor}; } }
    @keyframes move-out { to { opacity: 0; } }
    @keyframes move-in { from { opacity: 0; } }`;

    const from = navigation.activation?.from?.url;
    if (onLogin) {
        document.head.append(style);
        // a wrong password or the 2FA step also loads the login page, nothing moves then
        addEventListener('pagereveal', e => {
            if (!e.viewTransition || (from && !isLogin(from))) return;
            e.viewTransition.ready.catch(() => {});
            e.viewTransition.skipTransition();
        });
        return;
    }

    // Switch to OpenPanel while still signed in there
    if (location.hash === '#from-admin') history.replaceState(null, '', location.pathname + location.search);

    // off for the panel's own pages, on only when coming from the login or leaving
    if (from && isLogin(from)) {
        document.head.append(style);
        addEventListener('pagereveal', e => {
            const done = () => style.remove();
            e.viewTransition ? e.viewTransition.finished.then(done, done) : done();
        }, { once: true });
    }
    navigation.addEventListener('navigate', e => {
        if (new URL(e.destination.url).pathname !== '/logout') return;
        document.head.append(style);
        root.offsetWidth; // applies the style now, a fast answer from the server would come before it
    });
})();
