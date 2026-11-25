(() => {
  const items = Array.isArray(window.PROTOTYPES) ? window.PROTOTYPES : [];

  const list = document.getElementById('list');
  const frame = document.getElementById('frame');
  const frameWrap = document.querySelector('.frame-wrap');
  const nameEl = document.getElementById('stage-name');
  const noteEl = document.getElementById('stage-note');
  const openEl = document.getElementById('open');
  const sizeButtons = document.querySelectorAll('.sizes button');

  let currentSlug = null;

  function renderList() {
    list.innerHTML = '';

    if (!items.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.append('No prototypes yet. Add one from the project folder:');
      const code = document.createElement('code');
      code.textContent = 'node scripts/new.mjs my-first-idea';
      li.append(code);
      list.append(li);
      return;
    }

    items.forEach((p) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.className = 'item';
      a.href = '#' + p.slug;
      a.dataset.slug = p.slug;

      const title = document.createElement('span');
      title.className = 'item-title';
      title.textContent = p.title;

      const desc = document.createElement('span');
      desc.className = 'item-desc';
      desc.textContent = p.description;

      const meta = document.createElement('span');
      meta.className = 'item-meta';
      const tags = document.createElement('span');
      tags.textContent = (p.tags || []).join(', ');
      const date = document.createElement('span');
      date.textContent = p.date || '';
      meta.append(tags, date);

      a.append(title, desc, meta);
      li.append(a);
      list.append(li);
    });
  }

  function select(slug) {
    const p = items.find((x) => x.slug === slug) || items[0];
    if (!p || p.slug === currentSlug) return;
    currentSlug = p.slug;

    const url = 'prototypes/' + p.slug + '/index.html';
    frame.src = url;
    frame.title = p.title + ' preview';
    nameEl.textContent = p.title;
    noteEl.textContent = p.description;
    openEl.href = url;
    document.title = p.title + ' | Prototype lab';

    list.querySelectorAll('.item').forEach((a) => {
      a.setAttribute('aria-current', String(a.dataset.slug === p.slug));
    });
  }

  function fromHash() {
    select(decodeURIComponent(location.hash.slice(1)));
  }

  sizeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      sizeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      frameWrap.style.setProperty('--frame-w', btn.dataset.w);
      frame.style.setProperty('--frame-w', btn.dataset.w);
    });
  });

  renderList();
  if (items.length) {
    fromHash();
    window.addEventListener('hashchange', fromHash);
  } else {
    nameEl.textContent = 'Nothing here yet';
    noteEl.textContent = 'Your prototypes will show up here.';
    openEl.hidden = true;
  }
})();
