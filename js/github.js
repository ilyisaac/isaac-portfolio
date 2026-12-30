// Saves the portfolio to your GitHub repository. Vercel then rebuilds the website.
// Everything goes into ONE commit (content file, new pictures, removed pictures),
// so you get one update per Publish. Same idea as the dealership admin.
window.GH = (function () {
  'use strict';

  var DATA_FILE = 'data/content.js';
  var UPLOADS = 'assets/uploads/';
  var K_TOKEN = 'portfolio-gh-token', K_REPO = 'portfolio-gh-repo', K_BRANCH = 'portfolio-gh-branch';
  var mem = { token: '', repo: '', branch: '' };

  function AdminError(message, code, status) {
    var e = new Error(message);
    e.name = 'AdminError'; e.code = code || ''; e.status = status || 0;
    return e;
  }

  function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* storage blocked */ } }

  function getConn() {
    var d = (window.PORTFOLIO_CONFIG && window.PORTFOLIO_CONFIG.github) || {};
    return {
      token: lsGet(K_TOKEN) || mem.token,
      repo: lsGet(K_REPO) || mem.repo || (d.owner && d.repo ? d.owner + '/' + d.repo : ''),
      branch: lsGet(K_BRANCH) || mem.branch || d.branch || ''
    };
  }
  function saveConn(c) {
    mem = { token: c.token || '', repo: c.repo || '', branch: c.branch || '' };
    lsSet(K_TOKEN, mem.token); lsSet(K_REPO, mem.repo); lsSet(K_BRANCH, mem.branch);
  }
  function clearToken() { mem.token = ''; lsSet(K_TOKEN, ''); }

  var branchOf = function (c) { return c.branch || 'main'; };

  async function call(conn, path, opt) {
    opt = opt || {};
    var res;
    try {
      res = await fetch('https://api.github.com/repos/' + conn.repo + path, {
        method: opt.method || 'GET',
        cache: 'no-store',
        headers: Object.assign({
          Accept: opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
          Authorization: 'Bearer ' + conn.token,
          'X-GitHub-Api-Version': '2022-11-28'
        }, opt.body ? { 'Content-Type': 'application/json' } : {}),
        body: opt.body ? JSON.stringify(opt.body) : undefined
      });
    } catch (e) {
      throw AdminError('Could not reach GitHub. Check your internet connection and try again.', 'network');
    }
    if (res.ok) return opt.raw ? res.text() : res.json();
    var msg = res.status === 401
      ? 'GitHub did not accept this token. It may be wrong or expired. Disconnect and paste a new one.'
      : (res.status === 403 || res.status === 404)
        ? 'This token cannot change ' + conn.repo + '. When you create it, choose only that repository and set "Contents" to "Read and write".'
        : 'GitHub returned an error (' + res.status + '). Try again in a minute.';
    throw AdminError(msg, 'http', res.status);
  }

  function parse(text) {
    var t = String(text).trim();
    var m = t.match(/window\.PORTFOLIO_DATA\s*=\s*([\s\S]*?);?\s*$/);
    return JSON.parse(m ? m[1] : t);
  }

  function serialize(data) {
    return '// Portfolio content. Edit it in admin.html and press Publish; this file is rewritten on every publish.\n' +
      'window.PORTFOLIO_DATA = ' + JSON.stringify(data, function (k, v) { return k === '_id' ? undefined : v; }, 2) + ';\n';
  }

  // Calls fn(src) for the profile photo and every picture, and stores what it returns.
  function mapImages(d, fn) {
    if (d.profile && typeof d.profile.photo === 'string') d.profile.photo = fn(d.profile.photo) || '';
    ['projects', 'experience', 'leadership', 'credentials'].forEach(function (k) {
      (d[k] || []).forEach(function (it) {
        (it.images || []).forEach(function (im) { if (im && typeof im.src === 'string') im.src = fn(im.src); });
      });
    });
    return d;
  }

  async function verify(conn) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(conn.repo)) throw AdminError('Write the repository as owner/name, for example ilyisaac/isaac-portfolio.', 'input');
    if (!conn.token) throw AdminError('Paste your GitHub token first.', 'input');
    var r;
    try { r = await call(conn, ''); }
    catch (e) {
      if (e.status === 404 || e.status === 403) e.message = 'GitHub cannot open ' + conn.repo + ' with this token. Check the repository name, and that the token was created for that repository with "Contents" set to "Read and write".';
      throw e;
    }
    return { branch: conn.branch || r.default_branch || 'main' };
  }

  async function loadContent(conn) {
    try {
      return parse(await call(conn, '/contents/' + DATA_FILE + '?ref=' + encodeURIComponent(branchOf(conn)), { raw: true }));
    } catch (e) {
      if (e.status === 404) return null;
      throw e;
    }
  }

  /**
   * Publishes `data`. Pictures still held as data: addresses become files in assets/uploads/,
   * pictures that are no longer used are deleted, all in one commit.
   * Refuses (code "stale") when the repository holds a newer revision than the draft was based on,
   * unless force is true. Returns the content that was saved.
   */
  async function publish(conn, opts) {
    var branch = branchOf(conn);
    var head = (await call(conn, '/git/ref/heads/' + branch)).object.sha;
    var baseTree = (await call(conn, '/git/commits/' + head)).tree.sha;

    var latest = null;
    try { latest = parse(await call(conn, '/contents/' + DATA_FILE + '?ref=' + head, { raw: true })); }
    catch (e) { if (e.status !== 404) throw e; }
    var latestRev = latest && latest.meta ? Number(latest.meta.revision) || 0 : 0;
    var baseRev = Number(opts.baseRevision) || 0;
    if (latest && !opts.force && latestRev !== baseRev) {
      throw AdminError('The site was published from somewhere else after you started this draft. Publishing now would replace those changes.', 'stale');
    }

    var next = JSON.parse(JSON.stringify(opts.data));
    next.meta = { revision: Math.max(latestRev, baseRev) + 1, updated: new Date().toISOString().slice(0, 10) };

    var add = [];
    var stamp = Date.now().toString(36);
    mapImages(next, function (src) {
      var comma = src.indexOf(',');
      var m = comma > 0 && /^data:image\/(jpeg|png|webp|gif);base64$/i.exec(src.slice(0, comma));
      if (!m) return src;
      var ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
      var path = UPLOADS + stamp + '-' + (add.length + 1) + '-' + Math.random().toString(36).slice(2, 6) + '.' + ext;
      add.push({ path: path, base64: src.slice(comma + 1) });
      return path;
    });

    var used = {}, before = [];
    mapImages(next, function (s) { if (s.indexOf(UPLOADS) === 0) used[s] = true; return s; });
    if (latest) mapImages(JSON.parse(JSON.stringify(latest)), function (s) { if (s.indexOf(UPLOADS) === 0) before.push(s); return s; });
    var remove = before.filter(function (p) { return !used[p]; });

    var entries = [];
    for (var i = 0; i < add.length; i++) {
      if (opts.onProgress) opts.onProgress('Uploading picture ' + (i + 1) + ' of ' + add.length);
      var blob = await call(conn, '/git/blobs', { method: 'POST', body: { content: add[i].base64, encoding: 'base64' } });
      entries.push({ path: add[i].path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    if (opts.onProgress) opts.onProgress('Saving your content');
    var json = await call(conn, '/git/blobs', { method: 'POST', body: { content: serialize(next), encoding: 'utf-8' } });
    entries.push({ path: DATA_FILE, mode: '100644', type: 'blob', sha: json.sha });

    if (remove.length) {
      var existing = {};
      (await call(conn, '/git/trees/' + baseTree + '?recursive=1')).tree.forEach(function (t) { existing[t.path] = true; });
      remove.filter(function (p) { return existing[p]; }).forEach(function (p) {
        entries.push({ path: p, mode: '100644', type: 'blob', sha: null });
      });
    }

    var tree = await call(conn, '/git/trees', { method: 'POST', body: { base_tree: baseTree, tree: entries } });
    var commit = await call(conn, '/git/commits', { method: 'POST', body: { message: opts.message || 'Update portfolio content from admin', tree: tree.sha, parents: [head] } });
    try {
      await call(conn, '/git/refs/heads/' + branch, { method: 'PATCH', body: { sha: commit.sha, force: false } });
    } catch (e) {
      if (e.status === 422 || e.status === 409) throw AdminError('The site was changed somewhere else a moment ago. Press Publish again.', 'race');
      throw e;
    }
    return next;
  }

  return { getConn: getConn, saveConn: saveConn, clearToken: clearToken, verify: verify, loadContent: loadContent, publish: publish, parse: parse, serialize: serialize };
})();
