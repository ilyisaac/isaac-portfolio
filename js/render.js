// Builds the whole page from data/content.js (or from your draft, when you are previewing in your own browser).
(function () {
  'use strict';

  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var paras = function (s) { return String(s || '').split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean); };
  var lines = function (a) { return Array.isArray(a) ? a.map(function (x) { return String(x).trim(); }).filter(Boolean) : []; };
  var pairs = function (a) {
    return lines(a).map(function (l) {
      var i = l.indexOf(':');
      return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : ['', l];
    });
  };
  var safeUrl = function (u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (/^(https?:|mailto:|tel:)/i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return '';
    return 'https://' + u.replace(/^\/+/, '');
  };
  var safeSrc = function (u) {
    u = String(u || '').trim();
    if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(u)) return u;
    if (/^(https?:)?\/\//i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return '';
    return u;
  };
  var shortUrl = function (u) { return u.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''); };
  var pad = function (n) { return String(n).padStart(2, '0'); };

  function gallery(imgs) {
    var list = (Array.isArray(imgs) ? imgs : []).filter(function (i) { return i && safeSrc(i.src); });
    if (!list.length) return '';
    return '<div class="gallery' + (list.length === 1 ? ' one' : '') + '">' + list.map(function (i) {
      return '<figure class="shot"><img src="' + esc(safeSrc(i.src)) + '" alt="' + esc(i.caption || '') + '" loading="lazy">' +
        (i.caption ? '<figcaption>' + esc(i.caption) + '</figcaption>' : '') + '</figure>';
    }).join('') + '</div>';
  }

  function ticks(arr) {
    var l = lines(arr);
    return l.length ? '<ul class="ticks">' + l.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '';
  }

  function specTable(arr, caption) {
    var p = pairs(arr);
    if (!p.length) return '';
    return '<table class="spec">' + (caption ? '<caption class="label">' + esc(caption) + '</caption>' : '') +
      p.map(function (r) { return '<tr><th scope="row">' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>';
  }

  function project(x, n) {
    var hl = lines(x.highlights);
    var sp = pairs(x.specs);
    var hasSide = hl.length || sp.length;
    var chip = x.stage ? '<span class="chip' + (/concept|propos|idea/i.test(x.stage) ? ' warn' : '') + '">' + esc(x.stage) + '</span>' : '';
    var link = safeUrl(x.linkUrl);
    var side = hasSide ? '<div class="d-side">' +
      (hl.length ? '<p class="label">' + esc(x.highlightsTitle || 'Highlights') + '</p>' + ticks(hl) : '') +
      (sp.length ? specTable(sp, 'Specification') : '') + '</div>' : '';
    return '<article class="drawing"><div class="drawing-bar"><span class="label">Drawing ' + pad(n) + '</span>' + chip + '</div>' +
      '<div class="drawing-body' + (hasSide ? '' : ' single') + '"><div class="d-text"><h3>' + esc(x.title) + '</h3>' +
      (x.tagline ? '<p class="tagline">' + esc(x.tagline) + '</p>' : '') +
      paras(x.summary).map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') +
      (x.concepts ? '<p class="concepts">' + esc(x.concepts) + '</p>' : '') +
      (link ? '<p><a class="btn solid" href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(x.linkLabel || 'View project') + '</a></p>' : '') +
      gallery(x.images) + '</div>' + side + '</div></article>';
  }

  function build(data) {
    var p = data.profile || {};
    var meta = data.meta || {};
    var secs = [];

    // About
    var about = paras(p.about);
    var glance = [['Institution', p.university], ['Degree', p.degree], ['Started', p.started], ['Expected', p.graduation], ['Focus', p.focus]]
      .filter(function (r) { return r[1]; });
    if (about.length || glance.length) {
      secs.push({ id: 'about', nav: 'About', title: 'About', html: function () {
        return '<div class="about"><div class="copy">' + about.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</div>' +
          (glance.length ? '<dl class="glance">' + glance.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' : '') + '</div>';
      } });
    }

    // Skills
    var skills = (data.skills || []).filter(function (g) { return g && g.title; });
    if (skills.length) {
      secs.push({ id: 'skills', nav: 'Skills', title: 'Technical skills', html: function () {
        return '<div class="skills">' + skills.map(function (g) {
          var items = lines(g.items);
          return '<div><h3>' + esc(g.title) + '</h3>' + (items.length ? '<ul>' + items.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
        }).join('') + '</div>';
      } });
    }

    // Projects, grouped by heading in order of first appearance
    var projs = (data.projects || []).filter(function (x) { return x && x.title; });
    if (projs.length) {
      secs.push({ id: 'projects', nav: 'Projects', title: 'Projects', html: function () {
        var cats = [], by = {};
        projs.forEach(function (x, i) {
          var c = String(x.category || 'Projects').trim() || 'Projects';
          if (!by[c]) { by[c] = []; cats.push(c); }
          by[c].push({ x: x, i: i });
        });
        return cats.map(function (c, ci) {
          return (cats.length > 1 ? '<h3 class="sub"><span>' + String.fromCharCode(65 + (ci % 26)) + '</span><span>' + esc(c) + '</span></h3>' : '') +
            by[c].map(function (e) { return project(e.x, e.i + 1); }).join('');
        }).join('');
      } });
    }

    // Experience
    var exp = (data.experience || []).filter(function (x) { return x && x.title; });
    if (exp.length) {
      secs.push({ id: 'experience', nav: 'Experience', title: 'Experience', html: function () {
        return '<div class="cards">' + exp.map(function (x) {
          var meta1 = [x.place, x.dates].filter(Boolean).join(' · ');
          return '<div class="card">' + (meta1 ? '<span class="label">' + esc(meta1) + '</span>' : '') + '<h3>' + esc(x.title) + '</h3>' +
            (x.summary ? '<p>' + esc(x.summary) + '</p>' : '') + ticks(x.highlights) + gallery(x.images) + '</div>';
        }).join('') + '</div>';
      } });
    }

    // Leadership
    var lead = (data.leadership || []).filter(function (x) { return x && x.title; });
    if (lead.length) {
      secs.push({ id: 'leadership', nav: 'Leadership', title: 'Innovation, leadership and community', html: function () {
        return '<div class="drawing"><div class="d-text" style="padding-block:8px"><table class="spec">' + lead.map(function (x) {
          return '<tr><th scope="row">' + esc(x.title) + '</th><td>' + esc(x.role || '') + gallery(x.images) + '</td></tr>';
        }).join('') + '</table></div></div>';
      } });
    }

    // Credentials
    var cred = (data.credentials || []).filter(function (x) { return x && x.title; });
    if (cred.length) {
      secs.push({ id: 'credentials', nav: 'Credentials', title: 'Certifications and education', html: function () {
        return '<div class="cards">' + cred.map(function (x) {
          var l = [x.type, x.date].filter(Boolean).join(' · ');
          var link = safeUrl(x.link);
          return '<div class="card">' + (l ? '<span class="label">' + esc(l) + '</span>' : '') + '<h3>' + esc(x.title) + '</h3>' +
            (x.issuer ? '<p>' + esc(x.issuer) + '</p>' : '') + (x.description ? '<p>' + esc(x.description) + '</p>' : '') +
            (link ? '<p><a href="' + esc(link) + '" target="_blank" rel="noopener">Verify or view</a></p>' : '') + gallery(x.images) + '</div>';
        }).join('') + '</div>';
      } });
    }

    // Career direction
    var dir = data.direction || {};
    var dtext = paras(dir.text);
    var dareas = pairs(dir.areas);
    if (dtext.length || dareas.length) {
      secs.push({ id: 'direction', nav: 'Career', title: 'Career direction', html: function () {
        return '<div class="about"><div class="copy">' + dtext.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</div>' +
          (dareas.length ? '<dl class="glance">' + dareas.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' : '') + '</div>';
      } });
    }

    // Contact
    var li = safeUrl(p.linkedin), gh = safeUrl(p.github);
    var email = String(p.email || '').trim();
    var emailHref = email ? (/^mailto:/i.test(email) ? email : 'mailto:' + email) : '';
    var crows = [];
    if (li) crows.push(['LinkedIn', '<a href="' + esc(li) + '" target="_blank" rel="noopener">' + esc(shortUrl(li)) + '</a>']);
    if (gh) crows.push(['GitHub', '<a href="' + esc(gh) + '" target="_blank" rel="noopener">' + esc(shortUrl(gh)) + '</a>']);
    if (email) crows.push(['Email', '<a href="' + esc(emailHref) + '">' + esc(email.replace(/^mailto:/i, '')) + '</a>']);
    if (p.base) crows.push(['Location', esc(p.base)]);
    if (crows.length || p.contactHeading) {
      secs.push({ id: 'contact', nav: 'Contact', contact: true, html: function (n, N) {
        return '<section class="sheet" id="contact" aria-labelledby="contact-title" style="border-bottom:0"><div class="contact"><div>' +
          '<p class="label">Sheet ' + n + ' of ' + N + ' · Contact</p><h2 class="big" id="contact-title" style="margin-top:12px">' +
          esc(p.contactHeading || 'Get in touch') + '</h2></div><dl class="rows">' +
          crows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl></div></section>';
      } });
    }

    var N = secs.length + 1;
    var hasProjects = projs.length > 0;
    var rows = [['Name', p.name], ['Degree', p.degree], ['University', p.university], ['Level', p.level], ['Graduation', p.graduation, 'mono'], ['Base', p.base]]
      .filter(function (r) { return r[1]; });
    var photo = safeSrc(p.photo);
    var head = esc(p.headline || p.name || '').replace(/\*(.+?)\*/g, '<em>$1</em>');

    var html = '<section class="hero" aria-labelledby="top-title"><div><p class="label">Sheet 1 of ' + N + ' · Portfolio</p>' +
      '<h1 id="top-title">' + head + '</h1>' +
      (p.lede ? '<p class="lede">' + esc(p.lede) + '</p>' : '') +
      (p.availability ? '<p class="avail">' + esc(p.availability) + '</p>' : '') +
      '<div class="hero-actions">' +
      (hasProjects ? '<a class="btn solid" href="#projects">See the projects</a>' : '') +
      (li ? '<a class="btn ghost" href="' + esc(li) + '" target="_blank" rel="noopener">LinkedIn</a>' : '') +
      (gh ? '<a class="btn ghost" href="' + esc(gh) + '" target="_blank" rel="noopener">GitHub</a>' : '') +
      '</div></div><div class="titleblock">' +
      (photo ? '<figure class="portrait"><img src="' + esc(photo) + '" alt="Portrait of ' + esc(p.name || 'the engineer') + '"></figure>' : '') +
      '<div class="tb-head"><span class="label">Title block</span><span class="label">Rev ' + esc(meta.revision || 1) + '</span></div>' +
      '<table>' + rows.map(function (r) { return '<tr><th scope="row">' + esc(r[0]) + '</th><td' + (r[2] ? ' class="' + r[2] + '"' : '') + '>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table></div></section>';

    secs.forEach(function (s, i) {
      var n = i + 2;
      if (s.contact) { html += s.html(n, N); return; }
      html += '<section class="sheet" id="' + s.id + '" aria-labelledby="' + s.id + '-title"><div class="sheet-head"><h2 id="' + s.id + '-title">' +
        esc(s.title) + '</h2><span class="label">Sheet ' + n + ' of ' + N + '</span></div>' + s.html() + '</section>';
    });

    return {
      html: html,
      nav: secs.map(function (s) { return '<a href="#' + s.id + '">' + esc(s.nav) + '</a>'; }).join(''),
      mark: String(p.name || '').toUpperCase(),
      title: (p.name ? p.name + ' | ' : '') + 'Engineering Portfolio',
      footer: '<div class="rev-wrap"><table class="rev"><thead><tr><th>Rev</th><th>Last updated</th></tr></thead><tbody><tr><td>' +
        esc(meta.revision || 1) + '</td><td>' + esc(meta.updated || '') + '</td></tr></tbody></table></div>'
    };
  }

  function render(data) {
    var out = build(data);
    document.getElementById('app').innerHTML = out.html;
    document.getElementById('nav-links').innerHTML = out.nav;
    document.getElementById('footer').innerHTML = out.footer;
    var mark = document.getElementById('mark');
    if (mark && out.mark) mark.textContent = out.mark;
    if (out.title) document.title = out.title;
  }

  function boot() {
    var app = document.getElementById('app');
    var data = window.PORTFOLIO_DATA;
    if (!data) {
      app.innerHTML = '<section class="sheet"><p>The content file data/content.js did not load. Check that it is in the data folder.</p></section>';
      return;
    }
    var wantPublished = /[?&]published\b/.test(location.search);
    var getDraft = wantPublished || !window.Store ? Promise.resolve(null) : window.Store.get('draft').catch(function () { return null; });
    getDraft.then(function (draft) {
      var useDraft = !!(draft && draft.profile);
      render(useDraft ? draft : data);
      var banner = document.getElementById('preview');
      if (banner) {
        banner.hidden = !useDraft;
        var discard = document.getElementById('discard-draft');
        if (discard) discard.addEventListener('click', function () {
          window.Store.del('draft').then(function () { location.href = 'index.html'; });
        });
      }
      if (location.hash) {
        var el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (el) el.scrollIntoView();
      }
    });
  }

  // Click a picture to see it larger.
  var lb = document.getElementById('lightbox');
  document.addEventListener('click', function (e) {
    var img = e.target.closest && e.target.closest('.shot img');
    if (!img || !lb || !lb.showModal) return;
    lb.querySelector('img').src = img.src;
    lb.querySelector('.cap').textContent = img.alt || '';
    lb.showModal();
  });
  if (lb) lb.addEventListener('click', function () { lb.close(); });

  boot();
})();
