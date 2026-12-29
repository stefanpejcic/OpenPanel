// brand palette and Chart.js defaults for every chart in the panel, load right after chart.umd.min.js
(function () {
    // series order matches the Planner chart colors
    var SERIES = {
        blue: '59,130,246', emerald: '16,185,129', violet: '139,92,246', amber: '245,158,11',
        cyan: '6,182,212', pink: '236,72,153', orange: '249,115,22', gray: '156,163,175',
        yellow: '234,179,8', red: '239,68,68'
    };
    var ORDER = ['blue', 'emerald', 'violet', 'amber', 'cyan', 'pink', 'orange', 'gray'];

    function isDark() {
        return document.documentElement.classList.contains('dark');
    }

    function theme() {
        var d = isDark();
        return {
            grid: d ? '#262626' : '#e5e5e5',
            tick: '#6b6b6b',
            tipBorder: d ? '#262626' : '#e5e5e5',
            tipTitle: d ? '#fafafa' : '#171717',
            tipBody: d ? '#a1a1a1' : '#525252'
        };
    }

    function rgb(name, alpha) {
        var v = SERIES[name] || name;
        return alpha === undefined ? 'rgb(' + v + ')' : 'rgba(' + v + ',' + alpha + ')';
    }

    function nth(i, alpha) {
        return rgb(ORDER[i % ORDER.length], alpha);
    }

    function el(tag, css, text) {
        var e = document.createElement(tag);
        e.style.cssText = css;
        if (text !== undefined) e.textContent = text;
        return e;
    }

    // one box for every chart, the time on top, names on the left and values on the right
    // rows are { name, value, color } with bar or dash for the mark, x and y are where it points
    var box;
    function hideTip() {
        if (box) box.style.opacity = 0;
    }
    function showTip(title, rows, x, y) {
        var t = theme();
        if (!box) {
            box = document.body.appendChild(el('div', ''));
            box.id = 'chart-tooltip';
            window.addEventListener('scroll', hideTip, { passive: true, capture: true });
        }
        box.style.cssText = 'position:fixed;left:0;top:0;z-index:60;pointer-events:none;min-width:10rem;white-space:nowrap;border-radius:.375rem;font-size:.8125rem;line-height:1.25rem;'
            + 'border:1px solid ' + t.tipBorder + ';background:' + (isDark() ? 'rgba(10,10,10,.75)' : 'rgba(255,255,255,.8)')
            + ';-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:0 10px 15px -3px rgba(0,0,0,.1);transition:opacity .15s;';
        var list = el('div', 'padding:.5rem .75rem;display:grid;gap:.25rem;');
        rows.forEach(function (r) {
            var row = el('div', 'display:flex;align-items:center;gap:.5rem;');
            row.append(
                el('span', r.bar ? 'width:.5rem;height:.5rem;border-radius:2px;background:' + r.color : 'width:.75rem;border-top:2px ' + (r.dash ? 'dashed ' : 'solid ') + r.color),
                el('span', 'color:' + t.tipBody, r.name),
                el('span', 'margin-left:auto;padding-left:1.5rem;font-weight:600;font-variant-numeric:tabular-nums;color:' + t.tipTitle, r.value)
            );
            list.append(row);
        });
        box.replaceChildren(el('div', 'padding:.375rem .75rem;font-weight:500;font-variant-numeric:tabular-nums;border-bottom:1px solid ' + t.tipBorder + ';color:' + t.tipTitle, title), list);
        // right of the pointer, or left when there's no room
        var left = x + 14, top = Math.max(8, Math.min(window.innerHeight - box.offsetHeight - 8, y - box.offsetHeight / 2));
        if (left + box.offsetWidth > window.innerWidth - 8) left = x - box.offsetWidth - 14;
        box.style.transform = 'translate(' + Math.round(Math.max(8, left)) + 'px,' + Math.round(top) + 'px)';
        box.style.opacity = 1;
    }

    function drawTooltip(ctx) {
        var tip = ctx.tooltip, chart = ctx.chart;
        if (!tip.opacity || !tip.body) return hideTip();
        var at = chart.canvas.getBoundingClientRect();
        showTip((tip.title || []).join(' '), tip.body.map(function (b, i) {
            var line = b.lines.join(' '), cut = line.lastIndexOf(': '), set = tip.dataPoints[i].dataset, bar = (set.type || chart.config.type) === 'bar';
            return {
                name: cut < 0 ? line : line.slice(0, cut), value: cut < 0 ? '' : line.slice(cut + 2), bar: bar,
                dash: set.borderDash && set.borderDash.length, color: bar ? tip.labelColors[i].backgroundColor : tip.labelColors[i].borderColor
            };
        }), at.left + tip.caretX, at.top + tip.caretY);
    }

    function tooltip() {
        return { enabled: false, external: drawTooltip };
    }

    function applyDefaults() {
        if (!window.Chart) return;
        var t = theme();
        var C = window.Chart.defaults;
        C.font.family = 'Geist, ui-sans-serif, system-ui, sans-serif';
        C.font.size = 12;
        C.color = t.tick;
        C.borderColor = t.grid;
        C.elements.line.borderWidth = 2;
        C.elements.line.tension = 0.3;
        C.elements.point.radius = 0;
        C.elements.point.hoverRadius = 4;
        C.plugins.legend.labels.boxWidth = 8;
        C.plugins.legend.labels.boxHeight = 8;
        C.plugins.legend.labels.usePointStyle = true;
        Object.assign(C.plugins.tooltip, tooltip());
        if (!window.Chart.registry.plugins.items.hideTooltip) window.Chart.register({ id: 'hideTooltip', afterDestroy: hideTip });
    }

    // charts drawn before a theme switch get the new grid, tick and tooltip colors
    function recolor() {
        if (!window.Chart) return;
        applyDefaults();
        var t = theme();
        Object.values(window.Chart.instances || {}).forEach(function (chart) {
            var o = chart.options;
            Object.values(o.scales || {}).forEach(function (s) {
                if (s.grid && s.grid.display !== false) s.grid.color = t.grid;
                if (s.ticks) s.ticks.color = t.tick;
            });
            if (o.plugins && o.plugins.legend && o.plugins.legend.labels) o.plugins.legend.labels.color = t.tick;
            chart.update('none');
        });
    }

    // black on white, white on black
    function ink(alpha) {
        return rgb(isDark() ? '250,250,250' : '23,23,23', alpha);
    }

    // backgroundColor that fades down from the line
    function fade(c) {
        var a = c.chart.chartArea;
        if (!a) return 'transparent';
        var g = c.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom);
        g.addColorStop(0, ink(0.22));
        g.addColorStop(1, ink(0));
        return g;
    }

    // thin line under the pointer
    var cursor = { id: 'cursor', afterDatasetsDraw: function (c) {
        var at = c.getActiveElements()[0];
        if (!at) return;
        c.ctx.save();
        c.ctx.strokeStyle = theme().grid;
        c.ctx.beginPath();
        c.ctx.moveTo(at.element.x, c.chartArea.top);
        c.ctx.lineTo(at.element.x, c.chartArea.bottom);
        c.ctx.stroke();
        c.ctx.restore();
    } };

    window.opChart = { ink: ink, fade: fade, cursor: cursor, series: SERIES, order: ORDER, rgb: rgb, nth: nth, theme: theme, tooltip: tooltip, showTip: showTip, hideTip: hideTip, isDark: isDark };
    applyDefaults();
    new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
})();
