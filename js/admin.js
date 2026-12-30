// Admin editor. Edits save as a draft in this browser; Publish commits them to GitHub (see github.js).
(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const uid = () => Math.random().toString(36).slice(2, 9);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'value') e.value = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    }
    kids.flat(Infinity).forEach((c) => {
      if (c == null || c === false) return;
      e.append(c.nodeType ? c : document.createTextNode(String(c)));
    });
    return e;
  }

  const btn = (label, fn, cls) => h('button', { type: 'button', class: 'btn ghost sm ' + (cls || ''), onclick: fn }, label);

  // A button that needs a second click within a few seconds, so nothing is lost by accident.
  function confirmBtn(label, armedLabel, fn) {
    let armed = false, t;
    const b = btn(label, () => {
      if (!armed) {
        armed = true; b.textContent = armedLabel; b.classList.add('danger');
        t = setTimeout(() => { armed = false; b.textContent = label; b.classList.remove('danger'); }, 3500);
      } else { clearTimeout(t); fn(); }
    });
    return b;
  }

  /* ---------- What can be edited ---------- */
  const SECTIONS = [
    { id: 'profile', label: 'Profile and contact', kind: 'object',
      help: 'Your name, headline, photo, About text and links. Empty fields are left out of the page.',
      fields: [
        { k: 'name', l: 'Full name', t: 'text' },
        { k: 'photo', l: 'Portrait photo', t: 'image' },
        { k: 'headline', l: 'Headline', t: 'text', wide: true, hint: 'Put the words you want highlighted between asterisks, like *industrial automation*.' },
        { k: 'lede', l: 'Intro under the headline', t: 'textarea', rows: 3 },
        { k: 'availability', l: 'Availability banner', t: 'text', wide: true, hint: 'Leave empty to hide it.' },
        { k: 'degree', l: 'Degree', t: 'text' },
        { k: 'university', l: 'University', t: 'text' },
        { k: 'level', l: 'Current level', t: 'text', ph: 'Fourth year, 2026' },
        { k: 'started', l: 'Started', t: 'text', ph: 'August 2023' },
        { k: 'graduation', l: 'Graduation', t: 'text', ph: 'August 2028 (expected)' },
        { k: 'base', l: 'Based in', t: 'text' },
        { k: 'focus', l: 'Focus areas', t: 'text', wide: true },
        { k: 'about', l: 'About me', t: 'textarea', rows: 10, hint: 'Leave a blank line between paragraphs.' },
        { k: 'email', l: 'Professional email', t: 'text' },
        { k: 'linkedin', l: 'LinkedIn link', t: 'text' },
        { k: 'github', l: 'GitHub link', t: 'text' },
        { k: 'contactHeading', l: 'Contact heading', t: 'text', wide: true }
      ] },
    { id: 'skills', label: 'Technical skills', kind: 'list', item: 'skill group', titleKey: 'title',
      help: 'Each group becomes a column. Add a group for any new area, such as a new tool or language.',
      fields: [
        { k: 'title', l: 'Group name', t: 'text', ph: 'Industrial automation and control' },
        { k: 'items', l: 'Skills', t: 'lines', rows: 7, hint: 'One skill per line.' }
      ] },
    { id: 'projects', label: 'Projects and ventures', kind: 'list', item: 'project', titleKey: 'title',
      help: 'Academic work, independent innovation and ventures all live here. Projects that share the same group heading appear together. Pictures show under the description.',
      fields: [
        { k: 'title', l: 'Project title', t: 'text', wide: true },
        { k: 'category', l: 'Group heading', t: 'text', list: true, ph: 'Independent innovation and ventures', hint: 'Type a new heading to start a new group.' },
        { k: 'stage', l: 'Status tag', t: 'text', ph: 'Concept, Active MVP, Laboratory project' },
        { k: 'tagline', l: 'One-line description', t: 'text', wide: true },
        { k: 'summary', l: 'Summary', t: 'textarea', rows: 6, hint: 'Leave a blank line between paragraphs.' },
        { k: 'concepts', l: 'Engineering concepts', t: 'text', wide: true, ph: 'PID control · signal conditioning' },
        { k: 'highlightsTitle', l: 'Side list heading', t: 'text', ph: 'What I produced' },
        { k: 'highlights', l: 'Side list', t: 'lines', rows: 5, hint: 'One point per line.' },
        { k: 'specs', l: 'Specification table', t: 'lines', rows: 5, hint: 'One row per line, written as Label: value.' },
        { k: 'linkLabel', l: 'Link button text', t: 'text', ph: 'Visit the live site' },
        { k: 'linkUrl', l: 'Link address', t: 'text', ph: 'https://' },
        { k: 'images', l: 'Pictures', t: 'images' }
      ] },
    { id: 'experience', label: 'Experience', kind: 'list', item: 'experience', titleKey: 'title',
      help: 'Internships, attachments and work. Add the equipment and tasks you actually handled.',
      fields: [
        { k: 'title', l: 'Organisation or role', t: 'text', wide: true },
        { k: 'place', l: 'Place', t: 'text' },
        { k: 'dates', l: 'Dates', t: 'text', ph: 'Dec 2025 to Feb 2026' },
        { k: 'summary', l: 'Summary', t: 'textarea', rows: 3 },
        { k: 'highlights', l: 'What I did', t: 'lines', rows: 6, hint: 'One point per line.' },
        { k: 'images', l: 'Pictures', t: 'images' }
      ] },
    { id: 'leadership', label: 'Leadership and community', kind: 'list', item: 'activity', titleKey: 'title',
      help: 'Clubs, events and community work, with photos if you have them.',
      fields: [
        { k: 'title', l: 'Activity or organisation', t: 'text', wide: true },
        { k: 'role', l: 'What I did', t: 'textarea', rows: 3 },
        { k: 'images', l: 'Pictures', t: 'images' }
      ] },
    { id: 'credentials', label: 'Certificates and education', kind: 'list', item: 'entry', titleKey: 'title',
      defaults: { type: 'Certificate' },
      help: 'Degrees, certificates, courses and awards. Add a verification link when one exists.',
      fields: [
        { k: 'type', l: 'Type', t: 'select', options: ['Education', 'Certificate', 'Course', 'Award', 'Participation', 'Other'] },
        { k: 'title', l: 'Title', t: 'text', wide: true },
        { k: 'issuer', l: 'Issued by', t: 'text' },
        { k: 'date', l: 'Date', t: 'text', ph: 'March 2026' },
        { k: 'description', l: 'Notes', t: 'textarea', rows: 3 },
        { k: 'link', l: 'Verification link', t: 'text', wide: true },
        { k: 'images', l: 'Pictures, such as a scan of the certificate', t: 'images' }
      ] },
    { id: 'direction', label: 'Career direction', kind: 'object',
      help: 'Where you want to go. The list on the right of the section is built from the lines below.',
      fields: [
        { k: 'text', l: 'Statement', t: 'textarea', rows: 8, hint: 'Leave a blank line between paragraphs.' },
        { k: 'areas', l: 'Focus areas', t: 'lines', rows: 6, hint: 'One per line, written as Label: description. Example: Also: Robotics.' }
      ] }
  ];
  const LISTS = ['skills', 'projects', 'experience', 'leadership', 'credentials'];

  /* ---------- State ---------- */
  let published, data, view = 'home', saveTimer, toastTimer;
  let conn = { token: '', repo: '', branch: '' };
  let hasDraft = false, publishing = false;
  const openIds = new Set();

  function normalize(d) {
    d = d && typeof d === 'object' ? d : {};
    d.profile = d.profile || {};
    d.direction = d.direction || {};
    d.meta = d.meta || { revision: 1, updated: '' };
    LISTS.forEach((k) => {
      d[k] = Array.isArray(d[k]) ? d[k] : [];
      d[k].forEach((it) => { if (!it._id) it._id = uid(); });
    });
    return d;
  }

  /* ---------- Saving ---------- */
  function setStatus(msg, kind) {
    const s = $('#status');
    s.textContent = msg;
    if (kind) s.dataset.kind = kind; else delete s.dataset.kind;
  }
  const sizeLabel = () => {
    const b = new Blob([JSON.stringify(data)]).size;
    return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  };
  function queueSave() {
    setStatus('Saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 350);
  }
  async function saveNow() {
    clearTimeout(saveTimer);
    try {
      await Store.set('draft', data);
      hasDraft = true;
      setStatus('Unpublished changes saved in this browser, ' + sizeLabel());
    } catch (e) {
      setStatus('Could not save in this browser. Export now to keep your work.', 'err');
    }
  }

  // act is either an undo function or { label, fn }.
  function toast(msg, act) {
    const t = $('#toast');
    const parts = [h('span', {}, msg)];
    if (act) {
      const a = typeof act === 'function' ? { label: 'Undo', fn: act } : act;
      parts.push(btn(a.label, () => { t.hidden = true; a.fn(); }));
    }
    parts.push(btn('Dismiss', () => { t.hidden = true; }));
    t.replaceChildren(...parts);
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 10000);
  }

  /* ---------- Pictures ---------- */
  async function resizeImage(file, max, quality) {
    if (!/^image\//.test(file.type)) throw new Error('not an image');
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = () => rej(new Error('unreadable'));
        i.src = url;
      });
      const w = img.naturalWidth, hgt = img.naturalHeight;
      const s = Math.min(1, max / Math.max(w, hgt));
      const c = document.createElement('canvas');
      c.width = Math.round(w * s); c.height = Math.round(hgt * s);
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', quality || 0.82);
    } finally { URL.revokeObjectURL(url); }
  }

  function imagesField(obj, f) {
    obj[f.k] = Array.isArray(obj[f.k]) ? obj[f.k] : [];
    const grid = h('div', { class: 'img-grid' });
    const msg = h('p', { class: 'hint', role: 'status' });

    function draw() {
      grid.replaceChildren();
      obj[f.k].forEach((im, i) => {
        const move = (d) => () => {
          const j = i + d; if (j < 0 || j >= obj[f.k].length) return;
          [obj[f.k][i], obj[f.k][j]] = [obj[f.k][j], obj[f.k][i]]; draw(); saveNow();
        };
        grid.append(h('div', { class: 'img-card' },
          h('img', { src: im.src, alt: '' }),
          h('input', { type: 'text', value: im.caption || '', placeholder: 'Caption (optional)', 'aria-label': 'Picture caption', oninput: (e) => { im.caption = e.target.value; queueSave(); } }),
          h('div', { class: 'img-tools' },
            btn('Left', move(-1)), btn('Right', move(1)),
            btn('Remove', () => { obj[f.k].splice(i, 1); draw(); saveNow(); }))));
      });
    }

    const input = h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      let failed = 0;
      msg.textContent = 'Adding pictures';
      for (const file of files) {
        try { obj[f.k].push({ src: await resizeImage(file, 1600, 0.82), caption: '' }); }
        catch (err) { failed++; }
      }
      msg.textContent = failed ? failed + ' file(s) could not be read. Use JPG or PNG pictures.' : 'Pictures are resized to fit the page.';
      draw(); saveNow();
    } });
    draw();
    return h('div', {}, grid, h('label', { class: 'btn ghost sm file-btn' }, 'Add pictures', input), msg);
  }

  function imageField(obj, f) {
    const wrap = h('div', { class: 'single-img' });
    const msg = h('p', { class: 'hint', role: 'status' });
    function draw() {
      wrap.replaceChildren();
      if (obj[f.k]) wrap.append(h('img', { src: obj[f.k], alt: '' }));
      const input = h('input', { type: 'file', accept: 'image/*', onchange: async (e) => {
        const file = e.target.files && e.target.files[0]; e.target.value = '';
        if (!file) return;
        try { obj[f.k] = await resizeImage(file, 1000, 0.86); msg.textContent = ''; draw(); saveNow(); }
        catch (err) { msg.textContent = 'That file could not be read. Use a JPG or PNG picture.'; }
      } });
      wrap.append(h('div', { class: 'btns' },
        h('label', { class: 'btn ghost sm file-btn' }, obj[f.k] ? 'Replace picture' : 'Choose picture', input),
        obj[f.k] ? btn('Remove', () => { obj[f.k] = ''; draw(); saveNow(); }) : null), msg);
    }
    draw();
    return wrap;
  }

  /* ---------- Fields ---------- */
  function field(f, obj, isTitle) {
    const id = 'f' + uid();
    const wide = f.wide || ['textarea', 'lines', 'images', 'image'].includes(f.t);
    const set = (v) => {
      obj[f.k] = v;
      if (isTitle) {
        const el = document.querySelector('[data-title="' + obj._id + '"]');
        if (el) el.textContent = v || 'Untitled';
      }
      queueSave();
    };
    const box = h('div', { class: 'field' + (wide ? ' wide' : '') });
    const plain = f.t === 'images' || f.t === 'image';
    box.append(plain ? h('span', { class: 'lbl' }, f.l) : h('label', { class: 'lbl', for: id }, f.l));

    if (f.t === 'text') {
      const attrs = { id, type: 'text', value: obj[f.k] || '', placeholder: f.ph || '', autocomplete: 'off', oninput: (e) => set(e.target.value) };
      if (f.list) attrs.list = 'dl' + id;
      box.append(h('input', attrs));
      if (f.list) {
        const cats = [...new Set(data.projects.map((p) => p.category).filter(Boolean))];
        box.append(h('datalist', { id: 'dl' + id }, cats.map((c) => h('option', { value: c }))));
      }
    } else if (f.t === 'textarea') {
      box.append(h('textarea', { id, rows: f.rows || 5, value: obj[f.k] || '', oninput: (e) => set(e.target.value) }));
    } else if (f.t === 'lines') {
      box.append(h('textarea', { id, rows: f.rows || 6, value: (obj[f.k] || []).join('\n'),
        oninput: (e) => set(e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)) }));
    } else if (f.t === 'select') {
      const sel = h('select', { id, onchange: (e) => set(e.target.value) }, f.options.map((o) => h('option', { value: o }, o)));
      sel.value = obj[f.k] || f.options[0];
      box.append(sel);
    } else if (f.t === 'images') {
      box.append(imagesField(obj, f));
    } else if (f.t === 'image') {
      box.append(imageField(obj, f));
    }
    if (f.hint) box.append(h('p', { class: 'hint' }, f.hint));
    return box;
  }

  /* ---------- Views ---------- */
  function todos() {
    const t = [];
    if (!conn.token) t.push({ v: 'home', m: 'Connect GitHub so you can publish' });
    const p = data.profile;
    if (!p.photo) t.push({ v: 'profile', m: 'Add a portrait photo' });
    if (!p.email) t.push({ v: 'profile', m: 'Add a professional email' });
    if (!p.linkedin) t.push({ v: 'profile', m: 'Add your LinkedIn link' });
    if (!p.github) t.push({ v: 'profile', m: 'Add your GitHub link' });
    const pics = (sec, label) => data[sec].forEach((x) => {
      if (!(x.images || []).length) t.push({ v: sec, id: x._id, m: 'Add a picture to ' + label + ' "' + (x.title || 'Untitled') + '"' });
    });
    pics('projects', 'project'); pics('experience', 'experience'); pics('leadership', 'activity');
    data.credentials.forEach((x) => {
      if (!x.issuer || !x.date) t.push({ v: 'credentials', id: x._id, m: 'Add the issuer and date for "' + (x.title || 'Untitled') + '"' });
    });
    data.experience.forEach((x) => {
      if (!(x.highlights || []).length) t.push({ v: 'experience', id: x._id, m: 'Describe what you did at "' + (x.title || 'Untitled') + '"' });
    });
    return t;
  }

  function home() {
    const list = todos();
    return h('div', { class: 'panel' },
      h('h2', {}, 'Overview'),
      h('p', { class: 'help' }, 'Edit your portfolio here without touching any code. Pick a section on the left.'),
      connectCard(),
      h('div', { class: 'callout', style: 'margin-top:16px' },
        h('h3', {}, 'How it works'),
        h('ol', { class: 'steps' },
          h('li', {}, 'Edit any section. Your changes save as a draft in this browser as you type.'),
          h('li', {}, 'Choose View site to preview the draft. Visitors do not see it yet.'),
          h('li', {}, 'Press Publish. Everything is saved to GitHub in one go and Vercel updates the live site about a minute later.')),
        h('p', { class: 'hint' }, 'Download backup saves your content as a file, and Import loads one back. Visitors can open this page, but without your token they cannot publish anything.')),
      h('h3', {}, 'Still to fill in'),
      list.length
        ? h('ul', { class: 'todo-list' }, list.map((x) => h('li', {}, h('button', { type: 'button', onclick: () => { if (x.id) openIds.add(x.id); go(x.v); } }, h('span', {}, x.m), h('span', { class: 'go' }, 'Open')))))
        : h('p', { class: 'hint' }, 'Nothing missing.'));
  }

  function itemCard(sec, arr, it, i) {
    const open = openIds.has(it._id);
    const body = h('div', { class: 'item-body' },
      h('div', { class: 'fields' }, sec.fields.map((f) => field(f, it, f.k === sec.titleKey))));
    body.hidden = !open;
    const toggle = h('button', { type: 'button', class: 'item-toggle', 'aria-expanded': String(open), onclick: () => {
      if (openIds.has(it._id)) openIds.delete(it._id); else openIds.add(it._id);
      body.hidden = !openIds.has(it._id);
      toggle.setAttribute('aria-expanded', String(!body.hidden));
    } }, h('span', { class: 'idx' }, String(i + 1).padStart(2, '0')),
      h('span', { class: 'item-title', 'data-title': it._id }, it[sec.titleKey] || 'Untitled'));
    const move = (d) => () => {
      const j = i + d; if (j < 0 || j >= arr.length) return;
      [arr[i], arr[j]] = [arr[j], arr[i]]; saveNow(); show();
    };
    const tools = h('div', { class: 'item-tools' },
      btn('Up', move(-1)), btn('Down', move(1)),
      btn('Duplicate', () => {
        const c = clone(it); c._id = uid(); c[sec.titleKey] = (c[sec.titleKey] || 'Untitled') + ' (copy)';
        arr.splice(i + 1, 0, c); openIds.add(c._id); saveNow(); show();
      }),
      confirmBtn('Delete', 'Click again to delete', () => { arr.splice(i, 1); openIds.delete(it._id); saveNow(); show(); }));
    return h('div', { class: 'item' }, h('div', { class: 'item-head' }, toggle, tools), body);
  }

  function editor(sec) {
    if (sec.kind === 'object') {
      return h('div', { class: 'panel' }, h('h2', {}, sec.label), h('p', { class: 'help' }, sec.help),
        h('div', { class: 'fields' }, sec.fields.map((f) => field(f, data[sec.id], false))));
    }
    const arr = data[sec.id];
    const add = () => {
      const last = arr[arr.length - 1];
      const it = Object.assign({ _id: uid() }, clone(sec.defaults || {}));
      if (sec.id === 'projects' && last && last.category) it.category = last.category;
      arr.push(it); openIds.add(it._id); saveNow(); show();
      setTimeout(() => { const el = document.querySelector('[data-title="' + it._id + '"]'); if (el) el.closest('.item').scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 30);
    };
    return h('div', { class: 'panel' },
      h('div', { class: 'panel-head' }, h('div', {}, h('h2', {}, sec.label), h('p', { class: 'help' }, sec.help)),
        h('button', { type: 'button', class: 'btn solid', onclick: add }, 'Add ' + sec.item)),
      arr.length ? arr.map((it, i) => itemCard(sec, arr, it, i)) : h('p', { class: 'empty' }, 'Nothing here yet. Choose Add ' + sec.item + ' to create the first one.'));
  }

  function renderNav() {
    const nav = $('#nav');
    nav.replaceChildren(h('button', { type: 'button', 'aria-current': String(view === 'home'), onclick: () => go('home') }, h('span', {}, 'Overview')),
      ...SECTIONS.map((s) => h('button', { type: 'button', 'aria-current': String(view === s.id), onclick: () => go(s.id) },
        h('span', {}, s.label), s.kind === 'list' ? h('span', { class: 'count' }, String(data[s.id].length)) : null)));
  }

  function show() {
    renderNav();
    const sec = SECTIONS.find((s) => s.id === view);
    $('#main').replaceChildren(sec ? editor(sec) : home());
  }
  function go(v) { view = v; show(); window.scrollTo({ top: 0 }); }

  /* ---------- Export, import, reset ---------- */
  function download(name, text, type) {
    const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function exportFile() {
    download('content.js', GH.serialize(data), 'text/javascript');
    toast('Downloaded a backup copy of your content.');
  }

  const parseContent = (text) => GH.parse(text);

  /* ---------- GitHub: connect and publish ---------- */
  async function afterConnect() {
    setStatus('Loading from GitHub');
    const remote = await GH.loadContent(conn);
    if (remote) { published = remote; if (!hasDraft) data = normalize(clone(remote)); }
    setStatus(hasDraft ? 'Editing your unpublished draft' : 'Showing the live content');
    show();
  }

  function disconnect() {
    GH.clearToken();
    conn = GH.getConn();
    show();
    toast('Disconnected. The token was removed from this browser.');
  }

  function connectCard() {
    if (conn.token) {
      return h('div', { class: 'callout' },
        h('h3', {}, 'Publishing is connected'),
        h('p', {}, 'Connected to ', h('strong', {}, conn.repo), '. Press Publish at the top to save your changes to GitHub. Vercel then updates the live site about a minute later.'),
        h('p', { class: 'hint' }, 'Pictures you add are saved in the repository too, and pictures you remove are deleted from it.'),
        h('div', { class: 'item-tools' }, confirmBtn('Disconnect', 'Click again to disconnect', disconnect)));
    }
    const repo = h('input', { id: 'gh-repo', type: 'text', value: conn.repo, placeholder: 'ilyisaac/isaac-portfolio', autocomplete: 'off' });
    const tok = h('input', { id: 'gh-token', type: 'password', placeholder: 'github_pat_...', autocomplete: 'off' });
    const msg = h('p', { class: 'hint', role: 'status' });
    const go1 = h('button', { type: 'button', class: 'btn solid', id: 'gh-connect', onclick: async () => {
      const c = { token: tok.value.trim(), repo: repo.value.trim().replace(/^https:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, ''), branch: '' };
      msg.textContent = 'Checking';
      try {
        const v = await GH.verify(c);
        c.branch = v.branch;
        GH.saveConn(c); conn = c;
        await afterConnect();
        toast('Connected. You can publish now.');
      } catch (err) { msg.textContent = err.message; }
    } }, 'Connect');
    return h('div', { class: 'callout' },
      h('h3', {}, 'Connect GitHub to publish'),
      h('ol', { class: 'steps' },
        h('li', {}, 'On GitHub open Settings, Developer settings, Personal access tokens, Fine-grained tokens, then Generate new token.'),
        h('li', {}, 'Under Repository access choose Only select repositories and pick your portfolio repository.'),
        h('li', {}, 'Under Permissions, Repository permissions, set Contents to Read and write. Generate the token and copy it.'),
        h('li', {}, 'Paste it below. It is saved in this browser only, so do this once on each device.')),
      h('div', { class: 'fields' },
        h('div', { class: 'field' }, h('label', { class: 'lbl', for: 'gh-repo' }, 'Repository'), repo),
        h('div', { class: 'field' }, h('label', { class: 'lbl', for: 'gh-token' }, 'Token'), tok)),
      go1, msg);
  }

  async function doPublish(force) {
    if (publishing) return;
    if (!conn.token) { go('home'); toast('Connect GitHub first. The steps are on this page.'); return; }
    publishing = true;
    $('#publish').disabled = true;
    setStatus('Publishing to GitHub');
    try {
      const next = await GH.publish(conn, {
        data, baseRevision: data.meta.revision, force: !!force,
        message: 'Update portfolio content from admin',
        onProgress: (m) => setStatus(m)
      });
      published = clone(next);
      data = normalize(next);
      hasDraft = false;
      await Store.del('draft');
      setStatus('Published. Vercel is updating the site');
      show();
      toast('Published. The live site updates in about a minute.');
    } catch (err) {
      setStatus('Not published', 'err');
      if (err.code === 'stale') toast(err.message, { label: 'Publish anyway', fn: () => doPublish(true) });
      else toast('Could not publish: ' + err.message);
    } finally {
      publishing = false;
      $('#publish').disabled = false;
    }
  }

  async function resetDraft() {
    const snap = clone(data);
    data = normalize(clone(published));
    await Store.del('draft');
    hasDraft = false;
    setStatus('Showing the live content');
    view = 'home'; show();
    toast('Draft discarded.', () => { data = snap; saveNow(); show(); });
  }

  function wire() {
    $('#export').addEventListener('click', exportFile);
    $('#publish').addEventListener('click', () => doPublish(false));
    $('#reset-slot').replaceWith(confirmBtn('Discard draft', 'Click again to discard', resetDraft));
    $('#import-file').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0]; e.target.value = '';
      if (!file) return;
      try {
        const obj = parseContent(await file.text());
        if (!obj || typeof obj !== 'object' || !obj.profile) throw new Error('this does not look like a portfolio content file');
        const snap = clone(data);
        data = normalize(obj);
        await saveNow(); view = 'home'; show();
        toast('Imported ' + file.name + '.', () => { data = snap; saveNow(); show(); });
      } catch (err) { toast('Import failed: ' + err.message + '.'); }
    });
  }

  /* ---------- Start ---------- */
  async function init() {
    if (!window.PORTFOLIO_DATA) { $('#main').textContent = 'The content file data/content.js did not load.'; return; }
    published = window.PORTFOLIO_DATA;
    conn = GH.getConn();
    let draft;
    try { draft = await Store.get('draft'); } catch (e) { /* no saved draft */ }
    hasDraft = !!(draft && draft.profile);
    let problem = '';
    if (conn.token) {
      setStatus('Loading from GitHub');
      try { const remote = await GH.loadContent(conn); if (remote) published = remote; }
      catch (e) { problem = 'Could not load the latest content from GitHub: ' + e.message; }
    }
    data = normalize(clone(hasDraft ? draft : published));
    wire(); show();
    setStatus(hasDraft ? 'Editing your unpublished draft' : conn.token ? 'Showing the live content' : 'Showing the deployed content');
    if (problem) toast(problem);
  }
  init();
})();
