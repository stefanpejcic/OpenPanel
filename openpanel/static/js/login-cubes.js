// login background: a pile of 3d cubes in the bottom left corner with a few thin ones around it
(function () {
    const W = 55.4256, H = 96, X = W / 2;
    // a line per row from the bottom up, # is a cube and o only its thin lines, * is the Enterprise cube
    const PILE = ['##########.#..o', '#########o', '########.#.o', '#######o', '#####.*', '#####o..o', '####', '##.#o', '##', '#.o', '#', '', 'o'];
    // corners of a cube around its middle, and the edges between them
    const CORNERS = [[0, -32], [X, -16], [X, 16], [0, 32], [-X, 16], [-X, -16], [0, 0]];
    const EDGES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [6, 5], [6, 1], [6, 3]];
    // each side and the shadow on the ground: its corners, then the two points its gradient runs between
    const SIDES = {
        shade: [[[0, 32], [X, 16], [W, 32], [X, 48]], [X / 2, 24, W * 0.75, 40]],
        top: [[[0, -32], [X, -16], [0, 0], [-X, -16]], [0, -32, 0, 0]],
        left: [[[-X, -16], [0, 0], [0, 32], [-X, 16]], [0, -8, 0, 28]],
        right: [[[X, -16], [0, 0], [0, 32], [X, 16]], [0, -8, 0, 28]],
    };
    const LIGHT = { thin: 'rgba(107,114,128, .24)', line: 'rgba(0,0,0,.14)', shade: ['rgba(0,0,0,.075)', 'rgba(0,0,0,0)'], top: ['#fff', 'rgba(255,255,255,.8)'], left: ['rgba(0,0,0,.02)', 'rgba(0,0,0,.055)'], right: ['rgba(0,0,0,.075)', 'rgba(0,0,0,.12)'] };
    const DARK = { thin: 'rgba(255,255,255,.2)', line: 'rgba(255,255,255,.07)', shade: ['rgba(0,0,0,.4)', 'rgba(0,0,0,0)'], top: ['#4a4a4a', '#3c3c3c'], left: ['#303030', '#272727'], right: ['#1f1f1f', '#161616'] };

    // the Enterprise cube is a bit darker than the rest on light and a bit lighter on dark
    const LIGHT_EXTRA = { top: ['#d2d2d2', '#c6c6c6'], left: ['#b4b4b4', '#a8a8a8'], right: ['#9a9a9a', '#8c8c8c'] };
    const DARK_EXTRA = { top: ['#8c8c8c', '#7c7c7c'], left: ['#666', '#5a5a5a'], right: ['#484848', '#3c3c3c'] };
    const enterprise = 'enterprise' in document.currentScript.dataset;

    const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
    canvas.id = 'login-cubes'; // the page's css puts it on its half
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
    document.body.prepend(canvas);

    const key = (x, y) => Math.round(x) + ',' + Math.round(y);

    function draw() {
        const w = canvas.clientWidth, h = canvas.clientHeight, d = window.devicePixelRatio || 1;
        const dark = document.documentElement.classList.contains('dark'), ink = dark ? DARK : LIGHT, extra = dark ? DARK_EXTRA : LIGHT_EXTRA;
        let special;
        canvas.width = w * d;
        canvas.height = h * d;
        g.setTransform(d, 0, 0, d, 0, 0);

        // starts off the screen, so no line is cut at the edges
        const cubes = [];
        for (let x = (w / 2) % W - 2 * W; x < w + 2 * W; x += W)
            for (let y = (h / 2) % H - 2 * H; y < h + 2 * H; y += H) cubes.push({ x: x + X, y: y + 32 }, { x, y: y + 80 });

        // the bottom rows, a phone gets a smaller pile
        const pile = new Map(), thin = [];
        const rows = [...new Set(cubes.map(q => q.y))].filter(y => y < h + 24).sort((a, b) => b - a);
        PILE.slice(w < 900 ? 3 : 0).forEach((line, i) => {
            const row = cubes.filter(q => q.y === rows[i] && q.x > -X - 1).sort((a, b) => a.x - b.x);
            [...line].forEach((mark, k) => { if ((mark === '#' || mark === '*') && row[k]) pile.set(key(row[k].x, row[k].y), row[k]); if (mark === '*' && enterprise) special = row[k]; if (mark === 'o' && row[k]) thin.push(row[k]); });
        });

        const done = new Set(); // two cubes share an edge, it's drawn once
        const lines = (list, color) => {
            g.strokeStyle = color;
            g.lineWidth = 1;
            g.beginPath();
            for (const q of list) for (const [a, b] of EDGES) {
                const [ax, ay] = CORNERS[a], [bx, by] = CORNERS[b], side = key(2 * q.x + ax + bx, 2 * q.y + ay + by);
                if (done.has(side)) continue;
                done.add(side);
                g.moveTo(q.x + ax, q.y + ay);
                g.lineTo(q.x + bx, q.y + by);
            }
            g.stroke();
        };

        for (const name in SIDES) {
            const [corners, [x1, y1, x2, y2]] = SIDES[name];
            for (const q of pile.values()) {
                // no shadow over a cube that's there
                if (name === 'shade' && pile.has(key(q.x + X, q.y + 48))) continue;
                const color = g.createLinearGradient(q.x + x1, q.y + y1, q.x + x2, q.y + y2);
                const shades = (q === special && extra[name]) || ink[name];
                color.addColorStop(0, shades[0]);
                color.addColorStop(1, shades[1]);
                g.fillStyle = color;
                g.beginPath();
                corners.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](q.x + x, q.y + y));
                g.fill();
            }
        }
        lines(pile.values(), ink.line);
        lines(thin, ink.thin);
    }

    draw();
    window.addEventListener('resize', draw);
})();
