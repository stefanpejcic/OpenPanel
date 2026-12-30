/* OpenPanel UI product tour - cross-page step-by-step walkthrough built on driver.js */
(function () {
    var STORAGE_ACTIVE = 'op_tour_active';
    var STORAGE_INDEX = 'op_tour_index';

    function normalizePath(p) {
        if (p === '/') return '/dashboard';
        return p.replace(/\/+$/, '') || '/dashboard';
    }

    function currentPath() {
        return normalizePath(window.location.pathname);
    }

    function getStoredIndex() {
        var raw = localStorage.getItem(STORAGE_INDEX);
        return raw === null ? 0 : parseInt(raw, 10);
    }

    function setState(active, index) {
        if (active) {
            localStorage.setItem(STORAGE_ACTIVE, '1');
            localStorage.setItem(STORAGE_INDEX, String(index));
        } else {
            localStorage.removeItem(STORAGE_ACTIVE);
            localStorage.removeItem(STORAGE_INDEX);
        }
    }

    function isActive() {
        return localStorage.getItem(STORAGE_ACTIVE) === '1';
    }

    function markComplete() {
        fetch('/dashboard/tour/complete', {
            method: 'POST',
            headers: { 'X-CSRF-TOKEN': window.csrf_token || '' }
        }).catch(function () {});
    }

    function runHook(name) {
        if (name && window.TOUR_HOOKS && typeof window.TOUR_HOOKS[name] === 'function') {
            window.TOUR_HOOKS[name]();
        }
    }

    function sleep(ms) {
        return new Promise(function (done) { setTimeout(done, ms); });
    }

    // on the page and not folded, in the other dashboard view or in the closed phone menu
    function isShown(el) {
        var r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
    }

    // driver.js takes aria attributes off the elements it leaves, so the one found first is remembered
    function shownElement(step) {
        if (step.found && step.found.isConnected && isShown(step.found)) return step.found;
        return step.found = Array.prototype.find.call(document.querySelectorAll(step.element), function (el) {
            if (!isShown(el)) return false;
            var r = el.getBoundingClientRect();
            if (r.left >= 0 && r.left < window.innerWidth) return true;
            // a wide table can bring the cell into view, the closed phone menu can't
            el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            r = el.getBoundingClientRect();
            return r.left < window.innerWidth && r.right > 0;
        });
    }

    // the dashboard view the tour started in, put back when it leaves the page
    var startView = null;

    function viewButtons() {
        return document.querySelectorAll('#tour-dashboard-view button');
    }

    function currentView() {
        var b = viewButtons();
        if (b.length < 2) return null;
        return b[1].getAttribute('aria-pressed') === 'true' ? 'tools' : 'overview';
    }

    function setView(view) {
        if (!view || !currentView() || currentView() === view) return false;
        viewButtons()[view === 'tools' ? 1 : 0].click();
        return true;
    }

    var i18n = {};

    function tr(str) {
        return i18n[str] || str;
    }

    // fetched once per locale and kept in sessionStorage so cross-page steps don't refetch
    function loadI18n() {
        var key = 'op_tour_i18n_' + (window.TourLocale || 'en');
        try {
            var cached = sessionStorage.getItem(key);
            if (cached) { i18n = JSON.parse(cached); return Promise.resolve(); }
        } catch (e) {}
        return fetch('/dashboard/tour/i18n', { credentials: 'same-origin' })
            .then(function (r) { return r.ok ? r.json() : {}; })
            .then(function (data) {
                i18n = data || {};
                try { sessionStorage.setItem(key, JSON.stringify(i18n)); } catch (e) {}
            })
            .catch(function () {});
    }

    var driverObj = null;
    var currentPageStartIndex = 0;
    var currentPageEndIndex = 0;

    var busy = false;

    function steps() {
        return window.TOUR_STEPS || [];
    }

    function findPageStart(index) {
        while (index > 0 && steps()[index - 1].path === steps()[index].path) index--;
        return index;
    }

    // index of the first step on the next page
    function findPageEnd(index) {
        var path = steps()[index].path;
        while (index < steps().length && steps()[index].path === path) index++;
        return index;
    }

    function openStep(index, direction) {
        setView(startView);
        setState(true, index);
        try { sessionStorage.setItem('op_tour_dir', direction < 0 ? '-1' : '1'); } catch (e) {}
        window.location.href = steps()[index].path;
    }

    // pages outside the plan answer 403 without the panel around them, so ask before going there
    function canOpen(path) {
        return fetch(path, { method: 'HEAD', credentials: 'same-origin' })
            .then(function (r) { return r.ok && normalizePath(new URL(r.url).pathname) === normalizePath(path); })
            .catch(function () { return false; });
    }

    async function goToAdjacentPage(direction) {
        if (busy) return;
        busy = true;
        var i = direction > 0 ? currentPageEndIndex : currentPageStartIndex - 1;
        while (i >= 0 && i < steps().length) {
            var start = findPageStart(i);
            if (await canOpen(steps()[start].path)) { openStep(start, direction); return; }
            i = direction > 0 ? findPageEnd(start) : start - 1;
        }
        busy = false;
        if (direction > 0) finish();
    }

    function finish() {
        if (driverObj) { driverObj.destroy(); return; }
        setState(false);
    }

    document.addEventListener('keyup', function (e) {
        if (!driverObj || !driverObj.isActive() || /^(input|textarea|select)$/i.test(e.target.tagName)) return;
        if (e.key === 'ArrowDown') goToAdjacentPage(1);
        else if (e.key === 'ArrowUp') goToAdjacentPage(-1);
    });

    function addKeyboardHint(popover) {
        if (!popover || !popover.footer || popover.footer.querySelector('.op-tour-hint')) return;
        var hint = document.createElement('div');
        hint.className = 'op-tour-hint';
        hint.style.cssText = 'width:100%;font-size:11px;color:#9ca3af;margin-top:6px;text-align:center;';
        hint.textContent = '← → ' + tr('steps') + ' · ↑ ↓ ' + tr('pages');
        popover.footer.appendChild(hint);
    }

    // switches to the view or menu a step needs, false when there is still nothing to point at
    async function prepare(step) {
        var wait = setView(step.view);
        if (step.beforeShow) { runHook(step.beforeShow); wait = true; }
        if (wait) await sleep(200);
        return !!shownElement(step);
    }

    function buildAndShow(startIndex) {
        var path = currentPath();
        // the panel sent us to another page than the one asked for, go on with the next
        currentPageStartIndex = findPageStart(startIndex);
        currentPageEndIndex = findPageEnd(startIndex);
        var direction = 1;
        try {
            direction = sessionStorage.getItem('op_tour_dir') === '-1' ? -1 : 1;
            sessionStorage.removeItem('op_tour_dir');
        } catch (e) {}
        if (normalizePath(steps()[startIndex].path) !== path) { goToAdjacentPage(direction); return; }

        var pageSteps = steps().slice(currentPageStartIndex, currentPageEndIndex);
        var active = -1;
        startView = currentView();

        // a long smooth scroll can stop short, so finish it before the popover is placed again
        function settle() {
            if (!driverObj.isActive()) return;
            var el = driverObj.getActiveElement();
            if (el && el.isConnected) {
                var r = el.getBoundingClientRect();
                if (r.top >= window.innerHeight - 20 || r.bottom <= 20) el.scrollIntoView({ block: 'center' });
            }
            driverObj.refresh();
        }

        // next, back and the arrow keys all come here
        async function move(from, dir) {
            if (busy) return;
            busy = true;
            var old = pageSteps[active];
            for (var i = from; i >= 0 && i < pageSteps.length; i += dir) {
                var step = pageSteps[i];
                if (old && old.beforeHide && old.beforeShow !== step.beforeShow) runHook(old.beforeHide);
                old = step;
                if (!(await prepare(step))) continue;
                active = i;
                driverObj.getConfig().steps[i].element = shownElement(step);
                if (driverObj.isActive()) driverObj.moveTo(i); else driverObj.drive(i);
                setState(true, currentPageStartIndex + i);
                setTimeout(settle, 700);
                busy = false;
                return;
            }
            busy = false;
            if (dir < 0) {
                // already at the first one, stay on it
                if (active >= 0) prepare(pageSteps[active]);
                return;
            }
            goToAdjacentPage(active < 0 ? direction : 1);
        }

        var last = currentPageEndIndex >= steps().length;
        driverObj = window.driver.js.driver({
            allowClose: true,
            allowKeyboardControl: true,
            overlayOpacity: 0.6,
            stagePadding: 4,
            smoothScroll: true,
            steps: pageSteps.map(function (step, i) {
                return {
                    popover: {
                        title: tr(step.title),
                        description: tr(step.description),
                        side: step.side || 'bottom',
                        align: step.align || 'start',
                        showButtons: ['next', 'close'],
                        nextBtnText: last && i === pageSteps.length - 1 ? tr('Finish') : tr('Next'),
                        onNextClick: function () { move(active + 1, 1); },
                        onPrevClick: function () { move(active - 1, -1); }
                    }
                };
            }),
            onPopoverRender: addKeyboardHint,
            // onDestroyed only fires when the tour really ends, unlike onDeselected on every step, so clear state here or a refresh mid tour loses the place
            onDestroyed: function () {
                setState(false);
                markComplete();
                runHook(pageSteps[active] && pageSteps[active].beforeHide);
                setView(startView);
            }
        });

        setState(true, startIndex);
        move(startIndex - currentPageStartIndex, 1);
    }

    function start(fromCurrentPage) {
        if (!steps().length) return;
        var path = currentPath();
        var idx = 0;
        if (fromCurrentPage) {
            var found = steps().findIndex(function (s) { return normalizePath(s.path) === path; });
            idx = found === -1 ? 0 : found;
        }
        if (normalizePath(steps()[idx].path) !== path) {
            openStep(idx, 1);
            return;
        }
        loadI18n().then(function () { buildAndShow(idx); });
    }

    document.addEventListener('DOMContentLoaded', function () {
        if (isActive()) loadI18n().then(function () { buildAndShow(getStoredIndex()); });
    });

    window.OPTour = { start: start, markComplete: markComplete };
})();
