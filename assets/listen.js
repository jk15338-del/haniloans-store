/* HANI Loans Store – audiobook player (listen.html?book=N).
   Owners hear every chapter; everyone else hears the sample chapters. Remembers where you stopped. */
(function () {
  var H = window.HANI, A = H.acct, both = H.both, L = H.L;
  var qs = new URLSearchParams(location.search), bookId = Number(qs.get('book') || 1);
  var root = document.getElementById('listen-root');
  if (!root) return;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mmss(t) { t = Math.max(0, Math.floor(t || 0)); var h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); }
  function note(text, kind) { $('ls-msg').innerHTML = text ? '<div class="note ' + (kind || '') + '">' + text + '</div>' : ''; }
  var KEY = 'hani-listen-' + bookId;
  var meta = null, tracks = [], own = false, cur = -1, urls = {}, saveT = 0, sleepAt = 0, sleepEnd = false, sleepTimer = null;
  var au = new Audio(); au.preload = 'metadata';

  function playable(t) { return own || t.is_sample; }
  function title(t) { return L(t.title_en || t.title_te, t.title_te); }

  function getUrl(t) {
    var u = urls[t.track_no];
    if (u && u.until > Date.now() + 60000) return Promise.resolve(u.url);
    return A.fn('audio-url', { book_id: bookId, track_no: t.track_no }).then(function (j) {
      urls[t.track_no] = { url: j.url, until: Date.now() + (j.expires_in || 3600) * 1000 };
      return j.url;
    });
  }

  function load(i, startAt, autoplay, after) {
    var t = tracks[i]; if (!t) return;
    if (!playable(t)) { note(own ? '' : lockText(), ''); return; }
    cur = i; render();
    note(both('Loading…', 'లోడ్ అవుతోంది…'));
    getUrl(t).then(function (url) {
      au.src = url; au.playbackRate = Number($('ls-speed').value);
      var seek = function () { if (startAt > 0 && startAt < (au.duration || t.duration_sec || 1e9) - 2) au.currentTime = startAt; au.removeEventListener('loadedmetadata', seek); };
      au.addEventListener('loadedmetadata', seek);
      note(after ? after[0] : '', after ? after[1] : '');
      if (autoplay) au.play().catch(function () { /* the browser wants a tap first */ });
      media();
    }).catch(function (e) {
      note(e.code === 'signin' || e.code === 'not_owned' ? lockText() : both('Could not load this chapter. Check your internet and try again.', 'ఈ అధ్యాయం లోడ్ కాలేదు. ఇంటర్నెట్ చూసి మళ్ళీ ప్రయత్నించండి.'), 'err');
    });
  }

  function lockText() {
    var go = meta ? esc(meta.slug) + '.html' : 'index.html';
    return A.user ? both('This chapter is for readers who have the book. <a href="' + go + '">Get the book</a> to hear every chapter.', 'ఈ అధ్యాయం బుక్ ఉన్నవాళ్ళకే. అన్ని అధ్యాయాలు వినడానికి <a href="' + go + '">బుక్ తీసుకోండి</a>.')
      : both('Sign in to hear every chapter of a book in your library. <a href="account.html?next=' + encodeURIComponent('listen.html?book=' + bookId) + '">Sign in</a>', 'మీ లైబ్రరీలోని బుక్ అన్ని అధ్యాయాలు వినడానికి <a href="account.html?next=' + encodeURIComponent('listen.html?book=' + bookId) + '">సైన్ ఇన్</a> చేయండి.');
  }

  /* ---------- remember where you stopped ---------- */
  function save(force) {
    if (cur < 0) return;
    var now = Date.now(), pos = Math.round(au.currentTime * 10) / 10, tno = tracks[cur].track_no;
    try { localStorage.setItem(KEY, JSON.stringify({ t: tno, p: pos, at: now })); } catch (e) {}
    if (own && A.user && (force || now - saveT > 15000)) {
      saveT = now;
      A.sb.from('listen_progress').upsert({ user_id: A.user.id, book_id: bookId, track_no: tno, position_sec: pos, updated_at: new Date(now).toISOString() }, { onConflict: 'user_id,book_id' }).then(function () {});
    }
  }
  function resumePoint() {
    var local = null; try { local = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!(own && A.user)) return Promise.resolve(local);
    return A.sb.from('listen_progress').select('track_no,position_sec,updated_at').eq('book_id', bookId).maybeSingle().then(function (r) {
      var d = r.data; if (!d) return local;
      var remote = { t: d.track_no, p: Number(d.position_sec), at: Date.parse(d.updated_at) };
      return (!local || remote.at > local.at) ? remote : local;
    }, function () { return local; });
  }

  /* ---------- screen ---------- */
  function shell() {
    var cover = meta && meta.ready ? '<img src="assets/preview/book01-cover.jpg" alt="">' : '<div class="cov" style="--c:' + (meta ? meta.col : '#0B2A5B') + '"><span class="ser">HANI GUIDE SERIES</span><span class="no">' + (meta ? meta.nn : '') + '</span><span class="ti">' + esc(meta ? meta.title : '') + '</span></div>';
    root.innerHTML =
      '<div class="player card"><div class="pl-cover">' + cover + '</div><div class="pl-main">' +
      '<div class="pl-book">' + esc(meta ? meta.title : '') + ' · ' + both('Audiobook', 'ఆడియోబుక్') + '</div>' +
      '<h2 id="ls-now" class="pl-now">–</h2>' +
      '<input id="ls-seek" class="pl-seek" type="range" min="0" max="100" step="0.1" value="0" aria-label="Position">' +
      '<div class="pl-time"><span id="ls-pos">0:00</span><span id="ls-dur">0:00</span></div>' +
      '<div class="pl-ctl">' +
      '<button type="button" id="ls-prev" aria-label="Previous chapter">⏮</button>' +
      '<button type="button" id="ls-back" aria-label="Back 15 seconds">↺15</button>' +
      '<button type="button" id="ls-play" class="pl-play" aria-label="Play">▶</button>' +
      '<button type="button" id="ls-fwd" aria-label="Forward 15 seconds">15↻</button>' +
      '<button type="button" id="ls-next" aria-label="Next chapter">⏭</button></div>' +
      '<div class="pl-opt"><label>' + both('Speed', 'వేగం') + ' <select id="ls-speed">' + [0.75, 1, 1.25, 1.5, 1.75, 2].map(function (s) { return '<option value="' + s + '"' + (s === 1 ? ' selected' : '') + '>' + s + '×</option>'; }).join('') + '</select></label>' +
      '<label>' + both('Sleep timer', 'స్లీప్ టైమర్') + ' <select id="ls-sleep"><option value="0">' + L('Off', 'ఆఫ్') + '</option><option value="10">10 ' + L('min', 'నిమి') + '</option><option value="20">20 ' + L('min', 'నిమి') + '</option><option value="30">30 ' + L('min', 'నిమి') + '</option><option value="45">45 ' + L('min', 'నిమి') + '</option><option value="60">60 ' + L('min', 'నిమి') + '</option><option value="end">' + L('End of chapter', 'అధ్యాయం చివరికి') + '</option></select></label><span id="ls-sleepleft" class="pl-left"></span></div>' +
      '<div id="ls-msg" aria-live="polite"></div></div></div>' +
      '<h2 style="margin-top:28px">' + both('Chapters', 'అధ్యాయాలు') + '</h2><ol id="ls-list" class="pl-list"></ol>' +
      '<div id="ls-cta"></div>';
    $('ls-play').onclick = toggle;
    $('ls-back').onclick = function () { au.currentTime = Math.max(0, au.currentTime - 15); };
    $('ls-fwd').onclick = function () { au.currentTime = Math.min(au.duration || 1e9, au.currentTime + 15); };
    $('ls-prev').onclick = function () { if (au.currentTime > 5) au.currentTime = 0; else step(-1, true); };
    $('ls-next').onclick = function () { step(1, true); };
    $('ls-speed').onchange = function () { au.playbackRate = Number(this.value); try { localStorage.setItem('hani-listen-speed', this.value); } catch (e) {} };
    try { var sp = localStorage.getItem('hani-listen-speed'); if (sp) { $('ls-speed').value = sp; } } catch (e) {}
    $('ls-sleep').onchange = function () { setSleep(this.value); };
    var seeking = false;
    $('ls-seek').oninput = function () { seeking = true; $('ls-pos').textContent = mmss(this.value); };
    $('ls-seek').onchange = function () { au.currentTime = Number(this.value); seeking = false; save(true); };
    au.ontimeupdate = function () {
      if (!seeking) { $('ls-seek').value = au.currentTime; $('ls-pos').textContent = mmss(au.currentTime); }
      if (Date.now() - (au._last || 0) > 5000) { au._last = Date.now(); save(false); }
    };
    au.onloadedmetadata = function () { $('ls-seek').max = au.duration || 0; $('ls-dur').textContent = mmss(au.duration); };
    au.onplay = function () { $('ls-play').textContent = '❚❚'; $('ls-play').setAttribute('aria-label', 'Pause'); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing'; };
    au.onpause = function () { $('ls-play').textContent = '▶'; $('ls-play').setAttribute('aria-label', 'Play'); save(true); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'; };
    au.onended = function () {
      save(true);
      if (sleepEnd) { setSleep('0'); $('ls-sleep').value = '0'; return; }
      step(1, true, true);
    };
    au.onerror = function () { if (cur >= 0) { delete urls[tracks[cur].track_no]; } };
    document.addEventListener('visibilitychange', function () { if (document.hidden) save(true); });
    window.addEventListener('pagehide', function () { save(true); });
    document.addEventListener('keydown', function (e) { if (e.code === 'Space' && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) { e.preventDefault(); toggle(); } });
    document.addEventListener('hani:lang', render);
  }

  function step(d, autoplay, fromEnd) {
    for (var i = cur + d; i >= 0 && i < tracks.length; i += d) {
      if (playable(tracks[i])) { load(i, 0, autoplay); return; }
      if (d > 0 && !own) break;
    }
    if (fromEnd) {
      note(own ? both('You finished the audiobook. Thank you for listening!', 'ఆడియోబుక్ పూర్తయింది. విన్నందుకు ధన్యవాదాలు!') : lockText(), own ? 'ok' : '');
      if (!own) return;
    }
  }
  function toggle() {
    if (cur < 0) { var first = tracks.findIndex(playable); if (first >= 0) load(first, 0, true); return; }
    if (au.paused) au.play().catch(function () {}); else au.pause();
  }
  function setSleep(v) {
    clearInterval(sleepTimer); sleepAt = 0; sleepEnd = false; $('ls-sleepleft').textContent = '';
    if (v === 'end') { sleepEnd = true; $('ls-sleepleft').textContent = L('stops after this chapter', 'ఈ అధ్యాయం తర్వాత ఆగుతుంది'); return; }
    var min = Number(v); if (!min) return;
    sleepAt = Date.now() + min * 60000;
    sleepTimer = setInterval(function () {
      var left = sleepAt - Date.now();
      if (left <= 0) { au.pause(); clearInterval(sleepTimer); sleepAt = 0; $('ls-sleep').value = '0'; $('ls-sleepleft').textContent = ''; return; }
      $('ls-sleepleft').textContent = mmss(left / 1000);
    }, 1000);
  }
  function render() {
    var list = $('ls-list'); if (!list) return;
    list.innerHTML = tracks.map(function (t, i) {
      var lock = playable(t) ? '' : ' 🔒', sample = t.is_sample && !own ? ' <span class="pill now">' + both('Free sample', 'ఉచిత శాంపిల్') + '</span>' : '';
      return '<li class="' + (i === cur ? 'on' : '') + (playable(t) ? '' : ' locked') + '"><button type="button" data-i="' + i + '"><span class="pl-no">' + String(t.track_no).padStart(2, '0') + '</span><span class="pl-ti">' + esc(title(t)) + sample + '</span><span class="pl-d">' + mmss(t.duration_sec) + lock + '</span></button></li>';
    }).join('');
    [].forEach.call(list.querySelectorAll('button[data-i]'), function (b) { b.onclick = function () { var i = Number(b.dataset.i); if (i === cur) toggle(); else load(i, 0, true); }; });
    if (cur >= 0) $('ls-now').textContent = title(tracks[cur]);
    var total = tracks.reduce(function (s, t) { return s + (t.duration_sec || 0); }, 0);
    $('ls-cta').innerHTML = own ? '<p style="color:#5B6576;font-size:14px">' + both('Total length', 'మొత్తం నిడివి') + ': ' + mmss(total) + ' · ' + both('Your place is saved on this phone and in your account.', 'మీరు ఆపిన చోటు ఈ ఫోన్‌లో, మీ అకౌంట్‌లో సేవ్ అవుతుంది.') + '</p>'
      : '<div class="bookband"><div>' + lockText() + '</div></div>';
  }
  function media() {
    if (!('mediaSession' in navigator) || cur < 0) return;
    var t = tracks[cur];
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: title(t), artist: 'HANI Loans', album: meta ? meta.title : 'HANI Guide Series',
        artwork: [{ src: new URL(meta && meta.ready ? 'assets/preview/book01-cover.jpg' : 'assets/apple-touch-icon.png', location.href).href, sizes: '512x512', type: meta && meta.ready ? 'image/jpeg' : 'image/png' }] });
      var M = navigator.mediaSession;
      M.setActionHandler('play', function () { au.play(); });
      M.setActionHandler('pause', function () { au.pause(); });
      M.setActionHandler('seekbackward', function () { au.currentTime = Math.max(0, au.currentTime - 15); });
      M.setActionHandler('seekforward', function () { au.currentTime = Math.min(au.duration || 1e9, au.currentTime + 15); });
      M.setActionHandler('previoustrack', function () { step(-1, true); });
      M.setActionHandler('nexttrack', function () { step(1, true); });
      M.setActionHandler('seekto', function (d) { au.currentTime = d.seekTime; });
    } catch (e) { /* older phones */ }
  }

  /* ---------- start ---------- */
  A.ready.then(function () {
    if (!A.on) {
      root.innerHTML = '<div class="note">' + both('Audiobooks open soon. Meanwhile, Book 01 is free to read from its page.', 'ఆడియోబుక్స్ త్వరలో మొదలవుతాయి. అప్పటివరకు బుక్ 01 దాని పేజీ నుంచి ఉచితంగా చదవండి.') + '</div><a class="btn btn-gold" href="loan-basics-for-beginners.html">' + both('Get Book 01 free', 'బుక్ 01 ఉచితంగా') + '</a>';
      return;
    }
    Promise.all([
      fetch('assets/books.json').then(function (r) { return r.json(); }),
      A.sb.from('audio_tracks').select('track_no,title_te,title_en,duration_sec,is_sample').eq('book_id', bookId).order('track_no'),
      A.owns(bookId)
    ]).then(function (res) {
      meta = res[0].filter(function (b) { return b.n === bookId; })[0] || null;
      tracks = (res[1].data || []);
      own = res[2];
      if (meta) { document.title = (meta.title + ' – ' + L('Audiobook', 'ఆడియోబుక్') + ' | HANI Loans'); }
      if (!tracks.length) { root.innerHTML = '<div class="note">' + both('The audiobook for this book is not ready yet.', 'ఈ బుక్ ఆడియోబుక్ ఇంకా సిద్ధం కాలేదు.') + '</div>'; return; }
      shell(); render();
      return resumePoint().then(function (rp) {
        var i = rp ? tracks.findIndex(function (t) { return t.track_no === rp.t; }) : -1;
        if (i >= 0 && playable(tracks[i])) {
          load(i, rp.p, false, rp.p > 5 ? [both('Continuing from where you stopped', 'మీరు ఆపిన చోటు నుంచి కొనసాగుతోంది') + ': ' + esc(title(tracks[i])) + ' · ' + mmss(rp.p), 'ok'] : null);
        } else {
          var first = tracks.findIndex(playable); if (first >= 0) load(first, 0, false);
        }
        var want = qs.get('t'); if (want != null) { var w = tracks.findIndex(function (t) { return String(t.track_no) === want; }); if (w >= 0 && playable(tracks[w])) load(w, 0, false); }
      });
    }).catch(function () { root.innerHTML = '<div class="note err">' + both('Could not load the audiobook. Please try again.', 'ఆడియోబుక్ లోడ్ కాలేదు. మళ్ళీ ప్రయత్నించండి.') + '</div>'; });
  });
})();
