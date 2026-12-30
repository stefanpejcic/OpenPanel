// Tools view of the dashboard: find box, favorites and the two looks, loaded right after its markup so nothing moves on load
(function () {
  const root = document.getElementById('dash-tools'), stage = root.querySelector('[data-stage]'), T = JSON.parse(root.dataset.text);
  const input = document.querySelector('#tour-tool-finder input'), empty = root.querySelector('[data-empty]'), order = document.getElementById('dashboard-sortable-area');
  const hasFav = root.dataset.favorites === '1';
  const $$ = (s, el) => Array.from((el || root).querySelectorAll(s));
  const items = $$('[data-tool]').map(el => ({ el, href: el.dataset.href, label: el.dataset.label, section: el.dataset.section }));
  const byHref = h => items.find(i => i.href === h);

  try { (JSON.parse(localStorage.getItem('dashboard_section_order')) || []).forEach(k => { const el = order.querySelector(':scope > [data-id="' + CSS.escape(k) + '"]'); if (el) order.appendChild(el) }) } catch (e) {}

  let favs = hasFav ? window.userFavorites || [] : [], q = '', active = null;
  const linkOf = h => h.replace(/^\//, '');
  const isFav = h => favs.some(f => f.link === linkOf(h));
  function syncStars() {
    $$('[data-star]').forEach(b => {
      const h = b.closest('[data-href]')?.dataset.href, on = !!h && isFav(h);
      b.hidden = !hasFav || !h?.startsWith('/'); b.setAttribute('aria-pressed', on); b.title = on ? T.remove : T.add; b.setAttribute('aria-label', b.title);
    });
  }
  function renderFavs() {
    // a favorite can be any page, not just a tool
    root.querySelector('[data-favrows]').replaceChildren(...(items.length ? favs : []).map(f => {
      const i = byHref('/' + f.link), li = (i || items[0]).el.cloneNode(true);
      li.hidden = false; li.classList.remove('opacity-55'); li.removeAttribute('data-tool'); li.removeAttribute('data-active'); li.dataset.href = '/' + f.link;
      // the clicked row is copied while its star is still off
      li.querySelector('[data-star]').disabled = false;
      if (!i) { const a = li.querySelector('a'), sp = a.querySelector('span'); a.href = '/' + f.link; a.removeAttribute('target'); a.querySelector('i').className = 'ri-star-line text-xl leading-5'; sp.replaceChildren(sp.firstElementChild); sp.firstElementChild.textContent = f.title }
      return li;
    }));
  }
  function filter() {
    $$('[data-group]').forEach(g => {
      const own = g.dataset.group === 'favorites';
      g.hidden = own ? !!q || !favs.length : !g.querySelector('[data-tool]:not([hidden])');
    });
    [...order.children].forEach(w => { w.hidden = !w.querySelector('[data-tool]:not([hidden])') });
  }
  function draw() { renderFavs(); syncStars(); filter() }

  root.addEventListener('click', async e => {
    const star = e.target.closest('[data-star]'); if (!star || star.disabled) return;
    const h = star.closest('[data-href]').dataset.href, on = isFav(h), title = byHref(h)?.label || '';
    star.disabled = true;
    try {
      const res = await fetch('/json/favorites', { method: on ? 'DELETE' : 'PUT', headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf_token }, body: JSON.stringify({ link: h, title }) });
      const list = await res.json(); if (list.error) throw list.error;
      favs = window.userFavorites = list || [];
      // the row under the pointer stays where it is
      const was = scrollY, tall = root.offsetHeight; draw(); if (was && !star.closest('[data-group="favorites"]')) scrollTo(0, was + root.offsetHeight - tall);
      window.loadFavorites?.(); showToast(on ? T.removed : T.added, 'success');
    } catch (err) { showToast(typeof err === 'string' ? err : on ? T.removeFailed : T.addFailed, 'error') }
    star.disabled = false;
  });

  const rows = () => items.filter(i => i.el.offsetParent).map(i => i.el);
  function setActive(li, scroll) {
    if (active) active.removeAttribute('data-active');
    active = li || null;
    if (active) { active.setAttribute('data-active', ''); if (scroll) active.scrollIntoView({ block: 'nearest' }) }
  }
  // every word has to be in the name or the section, the descriptions are the second try
  input.addEventListener('input', () => {
    q = input.value.trim().toLowerCase();
    if (q && !stage.style.minHeight) stage.style.minHeight = stage.offsetHeight + 'px';
    const words = q.split(/\s+/), has = (i, t) => words.every(w => (i.label + ' ' + i.section + ' ' + t).toLowerCase().includes(w));
    let found = q ? items.filter(i => has(i, '')) : items;
    if (!found.length) found = items.filter(i => has(i, i.el.textContent));
    items.forEach(i => i.el.hidden = !found.includes(i)); filter();
    empty.hidden = !q || found.length > 0;
    const rank = i => i.label.toLowerCase().startsWith(q) ? 0 : i.label.toLowerCase().includes(q) ? 1 : 2;
    setActive(q ? found.slice().sort((a, b) => rank(a) - rank(b))[0]?.el : null);
    if (!q) stage.style.minHeight = '';
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Escape' && input.value) { e.preventDefault(); input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })) }
    if (!q) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const r = rows(), n = r.indexOf(active) + (e.key === 'ArrowDown' ? 1 : -1); if (r[n]) setActive(r[n], true) }
    if (e.key === 'Enter' && active) { e.preventDefault(); active.querySelector('a').click() }
  });

  const look = document.getElementById('tools-look'), paint = () => $$('button', look).forEach(b => b.setAttribute('aria-pressed', b.dataset.look === (root.dataset.look || 'details')));
  look.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    root.dataset.look = b.dataset.look; try { localStorage.setItem('tools_look', b.dataset.look) } catch (e) {}
    stage.style.minHeight = ''; paint();
  });
  draw(); paint();
})();
