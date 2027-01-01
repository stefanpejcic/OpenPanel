/*
showToast(message, 'success')                                    goes away after 5 seconds
showToast(message, 'warning', true)                              stays until closed
showToast(message, 'error', true, 'https://example.com/report')  with a link
showToast(message, 'success', false, { label: 'Undo', onClick })  with an action, or { label, href }
showToast(message, 'loading', true)                              stays until the next message
*/
let activeToasts = [];
let toastMessage;

function removeToast(el) {
    if (!el || !el.parentElement) return;
    activeToasts = activeToasts.filter(t => t.element !== el);
    el.remove();
}

const TOAST_SIGNS = {
    success: '<circle pathLength="1" cx="12" cy="12" r="9.5"/><path pathLength="1" d="M7.5 12.3l3 3 6-6.3"/>',
    info: '<circle pathLength="1" cx="12" cy="12" r="9.5"/><path pathLength="1" d="M12 11v5.5M12 7.4v.1"/>',
    warning: '<path pathLength="1" d="M12 3L22 20.5H2z"/><path pathLength="1" d="M12 10v4.5M12 17.4v.1"/>',
    error: '<circle pathLength="1" cx="12" cy="12" r="9.5"/><path pathLength="1" d="M8.7 8.7l6.6 6.6M15.3 8.7l-6.6 6.6"/>'
};

function showToast(message, type, isPermanent = false, link = false) {
    const box = document.getElementById('toast-container');
    if (!box) { console.error('Toast container not found!'); return; }
    const words = window.ToastI18n || {}, names = { success: 'Success', error: 'Error', warning: 'Warning', info: 'Info', loading: 'Loading', uploading: 'Uploading' };
    if (!names[type]) type = 'info';
    const waits = type === 'loading' || type === 'uploading';

    // a message replaces the spinner that was waiting for it
    activeToasts.filter(t => t.type === 'loading' || t.type === 'uploading').forEach(t => removeToast(t.element));

    const el = document.createElement('div');
    el.className = 'op-toast';
    el.setAttribute('role', 'alert');
    el.dataset.type = type;
    el.innerHTML = `<div class="op-toast-row">${waits ? '<span class="op-toast-spin"></span>' : `<span class="op-toast-dot"><svg viewBox="0 0 24 24" aria-hidden="true">${TOAST_SIGNS[type]}</svg></span>`}
        <div class="op-toast-text"><span class="sr-only"></span><div id="toastMessage"></div></div>
        <button type="button" class="op-toast-x" aria-label="Close"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>`;
    el.querySelector('.sr-only').textContent = (words[type] || names[type]) + ': ';
    // always plain text, callers pass server output in here
    el.querySelector('#toastMessage').textContent = message == null ? '' : message;
    const close = el.querySelector('.op-toast-x');
    close.title = words.close || 'Close';
    close.addEventListener('click', () => removeToast(el));

    if (link) {
        const own = typeof link === 'object', a = document.createElement(own && !link.href ? 'button' : 'a');
        a.className = 'op-toast-do';
        a.setAttribute(own ? 'data-toast-action' : 'data-toast-link', '');
        a.textContent = own ? link.label : words.cancel || 'Cancel';
        if (a.tagName === 'A') a.href = own ? link.href : link; else a.type = 'button';
        if (own && link.onClick) a.addEventListener('click', () => { removeToast(el); link.onClick(); });
        el.querySelector('.op-toast-text').append(a);
    }

    // the line runs out in 5 seconds and takes the message with it, it waits while the mouse is over the stack
    if (!isPermanent) {
        const line = document.createElement('span');
        line.className = 'op-toast-line';
        line.addEventListener('animationend', () => removeToast(el));
        el.append(line);
    }
    box.appendChild(el);
    activeToasts.push({ type, element: el });
}

// a stack: the newest in front, pointing at it or tapping it lays all of them out
(function () {
    const start = () => {
        const box = document.getElementById('toast-container');
        if (!box) return;
        const place = () => {
            let y = 0;
            [...box.children].reverse().forEach((el, i) => {
                el.style.setProperty('--i', Math.min(i, 3));
                el.style.setProperty('--y', y + 'px');
                el.style.zIndex = 99 - i;
                y += el.offsetHeight + 8;
                el.toggleAttribute('data-far', i > 2);
                el.toggleAttribute('data-over', i > 0 && y > innerHeight - 90);
            });
        };
        const sized = new ResizeObserver(place);
        new MutationObserver(list => { list.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && sized.observe(n))); place(); }).observe(box, { childList: true });
        [...box.children].forEach(n => sized.observe(n));
        place();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
    document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('op-tab-hidden', document.hidden));
})();
