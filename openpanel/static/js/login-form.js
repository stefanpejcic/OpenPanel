// login pages: busy button, six boxes for the 2FA code, caps lock warning
(function () {
    const SPINNER = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" class="size-4 shrink-0 animate-spin"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity=".25" stroke-width="3"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';

    // puts a spinner in the button and returns the function that takes it out
    window.loginBusy = function (button) {
        if (!button || button.hasAttribute('aria-busy')) return function () {};
        button.setAttribute('aria-busy', 'true');
        button.style.pointerEvents = 'none';
        const icon = button.querySelector('svg'); // the spinner takes its place
        if (icon) icon.style.display = 'none';
        button.insertAdjacentHTML('afterbegin', SPINNER);
        return function () {
            button.removeAttribute('aria-busy');
            button.style.pointerEvents = '';
            button.querySelector('svg.animate-spin')?.remove();
            if (icon) icon.style.display = '';
        };
    };

    document.querySelectorAll('form[method="POST" i]').forEach(function (form) {
        let done = null;
        form.addEventListener('submit', function (e) {
            if (done) { e.preventDefault(); return; }
            // after the other handlers, one of them may stop the form
            setTimeout(function () {
                if (!e.defaultPrevented && !done) done = window.loginBusy(form.querySelector('[type="submit"]'));
            });
        });
        // back button brings the page as it was left
        window.addEventListener('pageshow', function (e) {
            if (e.persisted && done) { done(); done = null; }
        });
    });

    // one real input over six drawn boxes, so paste and codes offered by the phone work
    document.querySelectorAll('input[data-otp]').forEach(function (input) {
        const LEN = 6;
        const wrap = document.createElement('div');
        const row = document.createElement('div');
        wrap.dir = 'ltr';
        wrap.style.position = 'relative';
        row.setAttribute('aria-hidden', 'true');
        row.style.cssText = 'display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px';
        const boxes = Array.from({ length: LEN }, function () {
            const box = document.createElement('span');
            box.style.cssText = 'display:grid;place-items:center;height:48px;border:1px solid rgba(128,128,128,.45);border-radius:6px;font-size:20px;font-weight:600;font-variant-numeric:tabular-nums;transition:border-color .1s,box-shadow .1s';
            row.appendChild(box);
            return box;
        });
        const invalid = input.getAttribute('aria-invalid') === 'true';
        const focused = document.activeElement === input;
        input.replaceWith(wrap);
        wrap.append(row, input);
        input.removeAttribute('maxlength'); // "123 456" pastes whole, it's cut below
        input.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:text';

        function paint() {
            const at = document.activeElement === input ? Math.min(input.value.length, LEN - 1) : -1;
            boxes.forEach(function (box, i) {
                box.textContent = input.value[i] || '';
                box.style.borderColor = i === at ? 'currentColor' : invalid && !input.value ? '#ef4444' : 'rgba(128,128,128,.45)';
                box.style.boxShadow = i === at ? '0 0 0 2px rgba(128,128,128,.3)' : '';
            });
        }
        function toEnd() { input.setSelectionRange(input.value.length, input.value.length); }
        input.addEventListener('input', function () {
            input.value = input.value.replace(/\D/g, '').slice(0, LEN);
            paint();
            if (input.value.length === LEN) input.form.requestSubmit();
        });
        input.addEventListener('focus', function () { toEnd(); paint(); });
        input.addEventListener('click', toEnd);
        input.addEventListener('blur', paint);
        if (focused || input.autofocus) input.focus();
        paint();
        // typed or filled in before this script was there
        if (input.value.replace(/\D/g, '').length === LEN) input.dispatchEvent(new Event('input'));
    });

    document.querySelectorAll('input[data-caps]').forEach(function (input) {
        const note = document.getElementById(input.dataset.caps);
        function check(e) {
            if (e.getModifierState) note.classList.toggle('hidden', !e.getModifierState('CapsLock'));
        }
        ['keydown', 'keyup', 'mousedown'].forEach(function (name) { input.addEventListener(name, check); });
        input.addEventListener('blur', function () { note.classList.add('hidden'); });
    });

    // passkeys: only the button asks for one, `run()` does the login
    window.loginPasskeys = function (run, button, onError) {
        button.addEventListener('click', async function () {
            onError(null);
            const done = window.loginBusy(button);
            try {
                await run();
            } catch (err) {
                done();
                onError(err);
            }
        });
    };

    // Switch to OpenPanel: the form slides out here and OpenPanel's form slides in. The two are on different ports, so each page does its half
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const SHOWN = { opacity: 1, transform: 'none' };
    const NAME = '.login-head svg ~ *'; // moves less, or it would slide over the logo
    function slide(hiddenAt, leave) {
        const parts = [...document.querySelectorAll(NAME + ', .login-box h1, .login-box h1 + p, .login-box form > div, .login-box form > button, .login-box form ~ *, #passkey-login, div:has(> #theme-btn)')]
            .filter(function (e, i, all) { return e.offsetWidth && !all.some(function (o) { return o !== e && o.contains(e); }); });
        const moves = parts.map(function (e, i) {
            const hidden = { opacity: 0, transform: 'translateX(' + (e.matches(NAME) ? hiddenAt / 6 : hiddenAt) + 'px)' };
            return e.animate(leave ? [SHOWN, hidden] : [hidden, SHOWN], { duration: leave ? 260 : 380, delay: i * 25, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: leave ? 'both' : 'backwards' });
        });
        return Promise.all(moves.map(function (m) { return m.finished; })).then(function () { return moves; });
    }

    document.getElementById('switch-panel')?.addEventListener('click', async function (e) {
        if (calm || e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        const moves = await slide(-48, true);
        // Back would show the page without its form
        window.addEventListener('pagehide', function () { moves.forEach(function (m) { m.cancel(); }); }, { once: true });
        location.href = this.href + '#from-admin';
    });
    if (location.hash === '#from-admin') {
        history.replaceState(null, '', location.pathname + location.search);
        if (!calm) slide(48, false);
    }
})();
