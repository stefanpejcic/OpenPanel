        // the title as rendered, grabbed before tab JS changes it so tab labels prefix this base and don't pile up
        var baseTitle = document.title;

        // tabLabelFor is the tab's visible label without its icon, for titles like "Clone example.com - OpenPanel"
        function tabLabelFor(trigger) {
            var span = trigger.querySelector('span');
            var text = (span || trigger).textContent.trim();
            return text;
        }

        function applyTabTitle(trigger) {
            var label = tabLabelFor(trigger);
            if (!label) return;
            document.title = label + ' ' + baseTitle;
        }

        // Flowbite tabs ignore the URL, so ?tab= deep links highlighted the button but kept showing Dashboard, the trigger isn't reliably there at defer time so this retries
        (function () {
            var tab = new URLSearchParams(window.location.search).get('tab');
            if (!tab) return;

            var observer = null;
            var attempts = 0;
            var userTookOver = false;

            function tryApply() {
                attempts++;
                var trigger = document.querySelector('[data-tabs-target="#' + tab + '"]');
                var tablist = trigger && trigger.closest('[role="tablist"]');
                var contentSelector = tablist && tablist.getAttribute('data-tabs-toggle');
                var content = contentSelector && document.querySelector(contentSelector);
                if (!trigger || !tablist || !content) {
                    if (attempts < 40) setTimeout(tryApply, 100);
                    return;
                }

                function apply() {
                    if (userTookOver) return;
                    content.querySelectorAll('[role="tabpanel"]').forEach(function (panel) {
                        panel.classList.toggle('hidden', panel.id !== tab);
                    });
                    tablist.querySelectorAll('[role="tab"]').forEach(function (tabBtn) {
                        tabBtn.setAttribute('aria-selected', tabBtn === trigger ? 'true' : 'false');
                    });
                    applyTabTitle(trigger);
                }
                apply();

                // some tabs only load their checks on a real click so they don't all fire on load, a deep link never clicks so dispatch one once
                trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

                tablist.addEventListener('click', function (e) {
                    if (e.target.closest('[role="tab"]')) userTookOver = true;
                });

                if (!observer) {
                    observer = new MutationObserver(apply);
                    observer.observe(content, { attributes: true, attributeFilter: ['class'], subtree: true });
                    setTimeout(function () { observer.disconnect(); }, 5000);
                }
            }
            tryApply();
        })();

        // keep ?tab= in sync on clicks so reload and back keep the tab, all manager tablists use the same data-tabs convention so one listener covers them
        document.addEventListener('click', function (e) {
            var trigger = e.target.closest('[role="tab"][data-tabs-target]');
            if (!trigger) return;
            var tabId = trigger.getAttribute('data-tabs-target').replace(/^#/, '');
            if (!tabId) return;
            var url = new URL(window.location.href);
            url.searchParams.set('tab', tabId);
            history.replaceState(history.state, '', url);
            applyTabTitle(trigger);
        });
    
