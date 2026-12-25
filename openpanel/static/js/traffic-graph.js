// one tooltip for all the traffic graphs, the page sets window.trafficLabels to translated words
(function () {
    const tip = document.createElement('div');
    tip.className = 'rounded-md border border-gray-200 bg-white px-2 py-1 text-xs whitespace-nowrap text-gray-900 shadow-xl dark:border-gray-800 dark:bg-gray-950 dark:text-gray-50';
    tip.style.cssText = 'position:fixed;z-index:50;pointer-events:none;display:none';
    document.body.appendChild(tip);
    const hh = h => String(h % 24).padStart(2, '0') + ':00';
    document.addEventListener('mousemove', e => {
        const svg = e.target.closest && e.target.closest('svg[data-traffic]');
        if (!svg) { tip.style.display = 'none'; return; }
        const labels = window.trafficLabels || { requests: 'Requests', errors: 'Server errors' };
        const box = svg.getBoundingClientRect();
        const hours = svg.dataset.traffic.split(',');
        const i = Math.max(0, Math.min(hours.length - 1, Math.floor((e.clientX - box.left) / box.width * hours.length)));
        const [all, bad] = hours[i].split('/').map(Number);
        // data-start is the server's own midnight, data-from a unix time
        const local = svg.dataset.start !== undefined;
        const from = (local ? Number(svg.dataset.start) : new Date(svg.dataset.from * 1000).getUTCHours()) + i;
        tip.textContent = hh(from) + '–' + hh(from + 1) + (local ? '' : ' UTC') + ' · ' + labels.requests + ': ' + all.toLocaleString('en-US') + (bad ? ' · ' + labels.errors + ': ' + bad.toLocaleString('en-US') : '');
        tip.style.display = 'block';
        tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + 'px';
        tip.style.top = (box.top - tip.offsetHeight - 6) + 'px';
    });
})();
