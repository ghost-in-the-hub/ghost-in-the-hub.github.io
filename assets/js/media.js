/* Media log: reads media/media.json and renders it grouped by status.
   Entry: { title, kind, status: "now" | "done" | "dropped", by?, date? ("2026-04" or "2026-04-16"), note?, url? } */
(function () {
  const el = document.getElementById('media');
  if (!el) return;

  const GROUPS = [['now', 'currently'], ['done', 'finished'], ['dropped', 'dropped']];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function fmt(d) {
    if (!d) return '';
    const [y, m, day] = d.split('-');
    if (!m) return y;
    const date = new Date(Number(y), Number(m) - 1, Number(day || 1));
    return date.toLocaleDateString('en-US', day
      ? { month: 'short', day: 'numeric', year: 'numeric' }
      : { month: 'short', year: 'numeric' });
  }

  const row = i => `
    <div class="media-row">
      <span class="media-kind">${esc(i.kind)}</span>
      <span class="media-title">${/^https?:\/\//.test(i.url || '') ? `<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">${esc(i.title)}</a>` : esc(i.title)}${i.by ? `<span class="media-by">${esc(i.by)}</span>` : ''}</span>
      <span class="media-date">${esc(fmt(i.date))}</span>
      ${i.note ? `<p class="media-note">${esc(i.note)}</p>` : ''}
    </div>`;

  fetch('media.json', { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : []))
    .catch(() => [])
    .then(items => {
      let active = 'all';
      const kinds = [...new Set(items.map(i => i.kind))];
      const bar = document.createElement('div');
      const list = document.createElement('div');

      function render() {
        const shown = active === 'all' ? items : items.filter(i => i.kind === active);
        if (!shown.length) { list.innerHTML = '<p class="stream-empty">Nothing logged yet.</p>'; return; }
        list.innerHTML = GROUPS.map(([key, label]) => {
          const group = shown.filter(i => (i.status || 'done') === key)
            .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          return group.length
            ? `<section class="media-group"><h2 class="media-group-title">${label}</h2>${group.map(row).join('')}</section>`
            : '';
        }).join('');
      }

      if (kinds.length > 1) {
        bar.className = 'stream-filter';
        bar.setAttribute('role', 'group');
        bar.setAttribute('aria-label', 'Filter by type');
        bar.innerHTML = [['all', 'everything', items.length]]
          .concat(kinds.map(k => [k, k, items.filter(i => i.kind === k).length]))
          .map(([key, label, n]) =>
            `<button type="button" data-key="${esc(key)}" aria-pressed="${key === active}">${esc(label)}<span class="count">${n}</span></button>`)
          .join('');
        bar.addEventListener('click', e => {
          const btn = e.target.closest('button');
          if (!btn) return;
          active = btn.dataset.key;
          bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === btn));
          render();
        });
        el.appendChild(bar);
      }
      el.appendChild(list);
      render();
    });
})();
