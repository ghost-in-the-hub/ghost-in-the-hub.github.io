/* Renders the mixed stream of essays and projects.
   Usage: <div id="stream" data-root="" data-kinds="essay,project" data-filter></div> */
(function () {
  const el = document.getElementById('stream');
  if (!el) return;

  const root = el.dataset.root || '';
  const SOURCES = {
    essay:   { label: 'essay',   plural: 'essays',   dir: 'essays/',   file: 'essays/posts.json' },
    project: { label: 'project', plural: 'projects', dir: 'projects/', file: 'projects/projects.json' },
  };
  const EMPTY = {
    essay: 'No essays yet.',
    project: 'No projects written up yet.',
    all: 'Nothing here yet.',
  };
  const kinds = (el.dataset.kinds || 'essay,project').split(',').filter(k => SOURCES[k]);
  const withFilter = el.hasAttribute('data-filter') && kinds.length > 1;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const fmt = d => d
    ? new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '';

  function href(item) {
    if (item.url) return item.url;
    return root + SOURCES[item.kind].dir + item.slug + '.html';
  }

  function row(item) {
    const external = item.url && /^https?:/.test(item.url);
    return `
      <article class="stream-item" data-kind="${item.kind}">
        <div class="stream-date">${esc(fmt(item.date))}</div>
        <div>
          <div class="stream-kind">${SOURCES[item.kind].label}</div>
          <h2 class="stream-title"><a href="${esc(href(item))}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${esc(item.title)}</a></h2>
          ${item.description ? `<p class="stream-desc">${esc(item.description)}</p>` : ''}
          ${/^https:\/\//.test(item.repo || '') ? `<p class="stream-desc"><a href="${esc(item.repo)}" target="_blank" rel="noopener noreferrer">github</a></p>` : ''}
        </div>
      </article>`;
  }

  Promise.all(kinds.map(k =>
    fetch(root + SOURCES[k].file, { cache: 'no-cache' })
      .then(r => (r.ok ? r.json() : []))
      .catch(() => [])
      .then(list => list.map(item => ({ ...item, kind: k })))
  )).then(lists => {
    const all = lists.flat().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const list = document.createElement('div');
    let active = 'all';

    function render() {
      const shown = active === 'all' ? all : all.filter(i => i.kind === active);
      const emptyKey = kinds.length === 1 ? kinds[0] : active;
      list.innerHTML = shown.length
        ? shown.map(row).join('')
        : `<p class="stream-empty">${EMPTY[emptyKey]}</p>`;
    }

    if (withFilter) {
      const bar = document.createElement('div');
      bar.className = 'stream-filter';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'Filter by kind');
      const options = [['all', 'everything', all.length]].concat(
        kinds.map(k => [k, SOURCES[k].plural, all.filter(i => i.kind === k).length]));
      bar.innerHTML = options.map(([key, label, n]) =>
        `<button type="button" data-key="${key}" aria-pressed="${key === active}">${label}<span class="count">${n}</span></button>`
      ).join('');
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
