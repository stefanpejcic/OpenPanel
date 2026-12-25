// hover for all the traffic graphs, needs charts.js, the page sets window.trafficLabels to translated words
(function () {
    const hh = h => String(h % 24).padStart(2, '0') + ':00';
    const number = n => Number(n).toLocaleString('en-US');
    let mark, shown;
    function clear() {
        if (!shown) return;
        shown = null;
        mark.remove();
        opChart.hideTip();
    }
    document.addEventListener('mousemove', e => {
        const svg = e.target.closest && e.target.closest('svg[data-traffic]');
        if (!svg) return clear();
        shown = svg;
        const box = svg.getBoundingClientRect(), hours = svg.dataset.traffic.split(',').map(h => h.split('/').map(Number));
        const last = hours.length - 1, i = Math.max(0, Math.min(last, Math.round((e.clientX - box.left) / box.width * last)));
        const [all, bad] = hours[i];
        // same place as the point of the line, see trafficCurve
        const height = svg.viewBox.baseVal.height, x = i / last * 96;
        const y = height - 1 - all / Math.max(1, ...hours.map(h => h[0])) * (height - 3);
        if (!mark) {
            mark = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            Object.entries({ stroke: 'currentColor', 'stroke-width': 6, 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }).forEach(a => mark.setAttribute(...a));
        }
        mark.setAttribute('d', `M${x} ${y}h.01`);
        if (mark.parentNode !== svg) svg.append(mark);
        // data-start is the server's own midnight, data-from a unix time
        const day = 'start' in svg.dataset, labels = window.trafficLabels || { requests: 'Requests', errors: 'Server errors' };
        const from = (day ? Number(svg.dataset.start) : new Date(svg.dataset.from * 1000).getUTCHours()) + i;
        const rows = [{ name: labels.requests, value: number(all), color: opChart.ink() }];
        if (bad) rows.push({ name: labels.errors, value: number(bad), color: '#ef4444' });
        opChart.showTip(hh(from) + '–' + hh(from + 1) + (day ? '' : ' UTC'), rows, box.left + x / 96 * box.width, box.top + y / height * box.height);
    });
})();
