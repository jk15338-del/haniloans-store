/* HANI Loans Store – sign-in, library, buying and reviews.
   Everything here stays switched off until assets/config.js has the Supabase address and key. */
(function () {
  var H = window.HANI, C = window.HANI_CONFIG || {};
  var ON = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY);
  var SB_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
  var RZP_JS = 'https://checkout.razorpay.com/v1/checkout.js';
  var A = H.acct = { on: ON, sb: null, user: null, session: null };
  var both = H.both, L = H.L;
  var qs = new URLSearchParams(location.search);
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('load ' + src)); }; document.head.appendChild(s); }); }
  function rs(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
  function here() { return location.pathname.split('/').pop() || 'index.html'; }
  function msg(el, text, kind) { if (!el) return; el.innerHTML = text ? '<div class="note ' + (kind || '') + '">' + text + '</div>' : ''; }
  var ERR = {
    signin: both('Please sign in first.', 'ముందుగా సైన్ ఇన్ చేయండి.'),
    owned: both('This book is already in your library.', 'ఈ బుక్ ఇప్పటికే మీ లైబ్రరీలో ఉంది.'),
    payments_off: both('Payments are not switched on yet. Please try again soon.', 'పేమెంట్లు ఇంకా మొదలవలేదు. కొద్ది రోజుల్లో ప్రయత్నించండి.'),
    not_released: both('This book is not released yet.', 'ఈ బుక్ ఇంకా విడుదల కాలేదు.'),
    no_english: both('The English edition of this book is not ready yet.', 'ఈ బుక్ ఇంగ్లీష్ ఎడిషన్ ఇంకా సిద్ధం కాలేదు.'),
    limit: both('Download limit reached for this book. Please WhatsApp us on +91 83280 24726.', 'ఈ బుక్ డౌన్‌లోడ్ పరిమితి అయిపోయింది. +91 83280 24726 కి WhatsApp చేయండి.'),
    signature: both('We could not confirm this payment. If money was taken, it will reach your library within a few minutes, or contact us.', 'పేమెంట్ నిర్ధారించలేకపోయాం. డబ్బు కట్ అయితే కొన్ని నిమిషాల్లో మీ లైబ్రరీలోకి వస్తుంది, లేదా మమ్మల్ని సంప్రదించండి.'),
    generic: both('Something went wrong. Please try again, or WhatsApp +91 83280 24726.', 'ఏదో సమస్య వచ్చింది. మళ్ళీ ప్రయత్నించండి, లేదా +91 83280 24726 కి WhatsApp చేయండి.')
  };
  function errText(code) { return ERR[code] || ERR.generic; }

  /* ---------- call a server function ---------- */
  A.fn = function (name, body, asBlob) {
    var tok = A.session && A.session.access_token;
    return fetch(C.SUPABASE_URL.replace(/\/$/, '') + '/functions/v1/' + name, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': C.SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + (tok || C.SUPABASE_ANON_KEY) },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      if (asBlob && r.ok) return r.blob();
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || 'generic'); e.code = j.error || 'generic'; throw e; } return j; });
    });
  };

  /* ---------- header link ---------- */
  function headerLink() {
    var nav = document.querySelector('#top .nav'); if (!nav || !ON) return;
    var a = $('acct-link');
    if (!a) { a = document.createElement('a'); a.id = 'acct-link'; a.className = 'acct'; nav.insertBefore(a, $('lang-btn')); }
    a.href = A.user ? 'library.html' : 'account.html?next=' + encodeURIComponent(here() + location.search);
    a.innerHTML = A.user ? both('My library', 'నా లైబ్రరీ') : both('Sign in', 'సైన్ ఇన్');
  }

  /* ---------- start ---------- */
  A.ready = (function () {
    if (!ON) return Promise.resolve(A);
    return load(SB_JS).then(function () {
      A.sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } });
      return A.sb.auth.getSession();
    }).then(function (r) {
      A.session = r.data.session; A.user = A.session ? A.session.user : null;
      A.sb.auth.onAuthStateChange(function (_e, s) { A.session = s; A.user = s ? s.user : null; headerLink(); });
      headerLink();
      return A;
    }).catch(function () { A.on = false; return A; });
  })();

  A.signOut = function () { return A.sb.auth.signOut().then(function () { location.href = 'index.html'; }); };
  A.mustSignIn = function (extra) { location.href = 'account.html?next=' + encodeURIComponent(here() + (extra || '')); };

  A.owns = function (bookId) {
    if (!A.user) return Promise.resolve(false);
    return A.sb.from('library').select('book_id').eq('book_id', bookId).maybeSingle().then(function (r) { return !!r.data; });
  };
  A.claimFree = function (bookId) { return A.sb.rpc('claim_free_book', { b: bookId }); };

  A.download = function (bookId, btn, out, lang) {
    var old = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = both('Preparing your copy…', 'మీ కాపీ సిద్ధమవుతోంది…'); }
    return A.fn('download', { book_id: bookId, lang: lang === 'en' ? 'en' : 'te' }, true).then(function (blob) {
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = 'HANI-Book' + String(bookId).padStart(2, '0') + (lang === 'en' ? '-English' : '-Telugu') + '.pdf'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      msg(out, both('Downloaded. Your copy carries your e-mail — please keep it for yourself.', 'డౌన్‌లోడ్ అయింది. మీ కాపీపై మీ ఈమెయిల్ ఉంటుంది — మీ కోసమే ఉంచుకోండి.'), 'ok');
    }).catch(function (e) { msg(out, errText(e.code), 'err'); })
      .then(function () { if (btn) { btn.disabled = false; btn.innerHTML = old; } });
  };

  /* ---------- buying ---------- */
  A.buy = function (book, out) {
    if (!A.user) return A.mustSignIn('?buy=1');
    msg(out, both('Opening secure payment…', 'సురక్షిత పేమెంట్ తెరుస్తోంది…'));
    Promise.all([A.fn('create-order', { book_id: book.id }), window.Razorpay ? null : load(RZP_JS)]).then(function (res) {
      var o = res[0];
      msg(out, '');
      var rz = new window.Razorpay({
        key: o.key_id, amount: o.amount, currency: o.currency, order_id: o.order_id,
        name: 'HANI Consultancy Services', description: o.title, prefill: { email: o.email },
        notes: { book_id: String(book.id) }, theme: { color: '#0B2A5B' },
        handler: function (p) {
          msg(out, both('Payment received. Adding the book to your library…', 'పేమెంట్ అందింది. బుక్ మీ లైబ్రరీలో చేరుస్తోంది…'), 'ok');
          A.fn('verify-payment', p).then(function () { location.href = 'library.html?new=' + book.id; })
            .catch(function (e) { msg(out, errText(e.code), 'err'); });
        },
        modal: { ondismiss: function () { msg(out, both('Payment was not completed. No money was taken.', 'పేమెంట్ పూర్తి కాలేదు. డబ్బు కట్ కాలేదు.')); } }
      });
      rz.on('payment.failed', function () { msg(out, both('The payment failed. Please try again or use another method.', 'పేమెంట్ విఫలమైంది. మళ్ళీ ప్రయత్నించండి లేదా వేరే పద్ధతి వాడండి.'), 'err'); });
      rz.open();
    }).catch(function (e) {
      if (e.code === 'owned') { location.href = 'library.html'; return; }
      msg(out, errText(e.code), 'err');
    });
  };

  /* ---------- book page: live price, buy button, reviews ---------- */
  function stars(n) { var s = ''; for (var i = 1; i <= 5; i++) s += '<span style="color:' + (i <= Math.round(n) ? '#C9A227' : '#D9DEE8') + '">★</span>'; return s; }
  function bookPage(box) {
    var id = Number(box.dataset.book), out = $('buy-msg');
    A.sb.from('books').select('id,title,price_inr,is_released').eq('id', id).maybeSingle().then(function (r) {
      var b = r.data; if (!b) return;
      var pill = document.querySelector('.bhead .pill');
      if (pill && b.is_released) { pill.className = 'pill now'; pill.innerHTML = both('Available', 'అందుబాటులో ఉంది'); }
      return A.owns(id).then(function (own) {
        var bp = document.querySelector('.bhead .bprice');
        function setPrice(amt, note, free) { if (!bp) return; bp.className = 'bprice' + (free ? ' free' : ''); bp.innerHTML = '<span class="amt">' + amt + '</span><span class="pnote">' + note + '</span>'; }
        if (own && b.price_inr > 0) {
          setPrice(both('✓ Yours', '✓ మీదే'), both('In your library<br>download any time', 'మీ లైబ్రరీలో ఉంది<br>ఎప్పుడైనా డౌన్‌లోడ్'), true);
          box.innerHTML = '<div class="gbtn"><button class="btn btn-gold" type="button" id="dl-btn">' + both('Download my copy (PDF)', 'నా కాపీ డౌన్‌లోడ్ (PDF)') + '</button><a class="btn btn-out" href="library.html">' + both('Open my library', 'నా లైబ్రరీ') + '</a></div>';
          $('dl-btn').onclick = function () { A.download(id, this, out); };
        } else if (b.is_released && b.price_inr > 0) {
          setPrice(rs(b.price_inr), both('One-time · instant download<br>price includes all charges', 'ఒకేసారి · వెంటనే డౌన్‌లోడ్<br>అన్ని చార్జీలతో కలిపి'), false);
          box.innerHTML = '' +
            '<div class="gbtn"><button class="btn btn-gold" type="button" id="buy-btn">' + both('Buy now', 'ఇప్పుడే కొనండి') + ' · ' + rs(b.price_inr) + '</button></div>' +
            '<p style="font-size:13.5px;color:#5B6576;margin:10px 0 0">' + both('Secure payment by Razorpay: UPI, cards, net banking. See our <a href="https://haniloans.in/refund.html">refund & delivery policy</a>.', 'Razorpay ద్వారా సురక్షిత పేమెంట్: UPI, కార్డులు, నెట్ బ్యాంకింగ్. మా <a href="https://haniloans.in/refund.html">రీఫండ్ & డెలివరీ పాలసీ</a> చూడండి.') + '</p>';
          $('buy-btn').onclick = function () { A.buy(b, out); };
          if (qs.get('buy') === '1' && A.user) A.buy(b, out);
        }
      });
    });
    reviews(id);
    listenSection(id);
  }

  /* ---------- book page: audiobook section (shown only when tracks exist) ---------- */
  function mmss(t) { t = Math.max(0, Math.floor(t || 0)); var m = Math.floor(t / 60), s = t % 60; return m + ':' + String(s).padStart(2, '0'); }
  function listenSection(id) {
    var sec = $('listen'), box = $('listen-box'); if (!sec || !box) return;
    Promise.all([A.sb.from('audio_tracks').select('track_no,title_te,title_en,duration_sec,is_sample').eq('book_id', id).order('track_no'), A.owns(id)]).then(function (res) {
      var t = res[0].data || [], own = res[1]; if (!t.length) return;
      var total = t.reduce(function (s, x) { return s + (x.duration_sec || 0); }, 0), samples = t.filter(function (x) { return x.is_sample; });
      box.innerHTML = '<p style="margin:0 0 10px">' + both(t.length + ' chapters · about ' + Math.round(total / 60) + ' minutes · Telugu', t.length + ' అధ్యాయాలు · సుమారు ' + Math.round(total / 60) + ' నిమిషాలు · తెలుగు') + '</p>' +
        (own ? '<div class="gbtn"><a class="btn btn-gold" href="listen.html?book=' + id + '">' + both('▶ Listen to the full audiobook', '▶ పూర్తి ఆడియోబుక్ వినండి') + '</a></div>'
          : (samples.length ? '<div class="gbtn">' + samples.map(function (x) { return '<a class="btn btn-out" href="listen.html?book=' + id + '&t=' + x.track_no + '">▶ ' + both('Free sample: ', 'ఉచిత శాంపిల్: ') + esc(x.title_en ? L(x.title_en, x.title_te) : x.title_te) + ' (' + mmss(x.duration_sec) + ')</a>'; }).join('') + '</div>' : '') +
            '<p style="font-size:13.5px;color:#5B6576;margin:10px 0 0">' + both('Readers who have this book in their library can hear every chapter, and the player remembers where they stopped.', 'ఈ బుక్ లైబ్రరీలో ఉన్నవాళ్ళు అన్ని అధ్యాయాలు వినొచ్చు; ఆపిన చోటు నుంచి మళ్ళీ మొదలవుతుంది.') + '</p>');
      sec.hidden = false;
    });
  }

  function reviews(id) {
    var sum = $('rv-sum'), list = $('rv-list'), act = $('rv-action'); if (!sum) return;
    A.sb.rpc('review_summary', { b: id }).then(function (r) {
      var s = (r.data && r.data[0]) || {}, n = Number(s.review_count || 0);
      if (n > 0) sum.innerHTML = '<div class="big">' + Number(s.avg_rating).toFixed(1) + '</div><div class="stars" aria-label="' + s.avg_rating + ' out of 5">' + stars(s.avg_rating) + '</div><div style="color:#5B6576;font-size:14px">' + both(n + (n === 1 ? ' review' : ' reviews'), n + ' రివ్యూలు') + '</div>';
    });
    A.sb.from('reviews').select('rating,body,display_name,town,created_at,status,user_id').eq('book_id', id).order('created_at', { ascending: false }).limit(30).then(function (r) {
      var rows = (r.data || []).filter(function (x) { return x.status === 'approved'; });
      list.innerHTML = rows.map(function (x) {
        return '<div class="rv"><div>' + stars(x.rating) + ' <b>' + esc(x.display_name) + '</b>' + (x.town ? ' · ' + esc(x.town) : '') + ' <span class="pill now">' + both('Verified reader', 'నిజమైన పాఠకుడు') + '</span></div><p>' + esc(x.body) + '</p><small>' + new Date(x.created_at).toLocaleDateString('en-IN') + '</small></div>';
      }).join('');
      var mine = (r.data || []).filter(function (x) { return A.user && x.user_id === A.user.id; })[0];
      if (!act) return;
      if (!A.user) {
        act.innerHTML = '<p style="margin:0 0 8px">' + both('Read this book? Sign in to write a review — only readers who have the book in their library can review it.', 'ఈ బుక్ చదివారా? రివ్యూ రాయడానికి సైన్ ఇన్ చేయండి — బుక్ లైబ్రరీలో ఉన్నవాళ్ళే రివ్యూ ఇవ్వగలరు.') + '</p><a class="btn btn-navy" href="account.html?next=' + encodeURIComponent(here() + '?review=1') + '">' + both('Sign in to review', 'రివ్యూ కోసం సైన్ ఇన్') + '</a>';
        return;
      }
      if (mine) { act.innerHTML = '<p style="margin:0">' + (mine.status === 'approved' ? both('Thank you — your review is live.', 'ధన్యవాదాలు — మీ రివ్యూ కనిపిస్తోంది.') : both('Thank you — your review will appear after a quick check.', 'ధన్యవాదాలు — చిన్న పరిశీలన తర్వాత మీ రివ్యూ కనిపిస్తుంది.')) + '</p>'; return; }
      A.sb.from('books').select('price_inr,is_released').eq('id', id).maybeSingle().then(function (b) {
        var free = b.data && b.data.price_inr === 0 && b.data.is_released;
        var claim = (free && (qs.get('review') === '1' || qs.get('claim') === '1')) ? A.claimFree(id) : Promise.resolve();
        return claim.then(function () { return A.owns(id); }).then(function (own) {
          if (!own) {
            act.innerHTML = free ? '<p style="margin:0 0 8px">' + both('Add this free book to your library to review it.', 'రివ్యూ ఇవ్వడానికి ఈ ఉచిత బుక్‌ని మీ లైబ్రరీలో చేర్చండి.') + '</p><button class="btn btn-navy" type="button" id="claim-btn">' + both('Add to my library', 'నా లైబ్రరీలో చేర్చు') + '</button>'
              : '<p style="margin:0">' + both('Only readers who have bought this book can review it.', 'ఈ బుక్ కొన్నవాళ్ళే రివ్యూ ఇవ్వగలరు.') + '</p>';
            if (free) $('claim-btn').onclick = function () { A.claimFree(id).then(function () { reviews(id); }); };
            return;
          }
          reviewForm(id, act);
        });
      });
    });
  }

  function reviewForm(id, act) {
    act.innerHTML = '<form id="rv-form" class="rvf"><div class="starpick" role="radiogroup" aria-label="Rating">' + [1, 2, 3, 4, 5].map(function (i) { return '<button type="button" data-v="' + i + '" aria-label="' + i + ' star">★</button>'; }).join('') + '</div>' +
      '<label>' + both('Your review', 'మీ రివ్యూ') + '<textarea id="rv-body" rows="4" maxlength="1500" required></textarea></label>' +
      '<div class="two"><label>' + both('Name to show', 'చూపించాల్సిన పేరు') + '<input id="rv-name" maxlength="60" required></label><label>' + both('Town (optional)', 'ఊరు (ఐచ్ఛికం)') + '<input id="rv-town" maxlength="60"></label></div>' +
      '<button class="btn btn-gold" type="submit">' + both('Submit review', 'రివ్యూ పంపండి') + '</button><div id="rv-msg"></div></form>';
    var rating = 0, pick = act.querySelector('.starpick');
    pick.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; rating = Number(b.dataset.v); [].forEach.call(pick.children, function (x) { x.classList.toggle('on', Number(x.dataset.v) <= rating); }); };
    $('rv-form').onsubmit = function (e) {
      e.preventDefault();
      var body = $('rv-body').value.trim(), name = $('rv-name').value.trim(), town = $('rv-town').value.trim(), m = $('rv-msg');
      if (!rating) return msg(m, both('Please choose a star rating.', 'దయచేసి స్టార్ రేటింగ్ ఎంచుకోండి.'), 'err');
      if (body.length < 10) return msg(m, both('Please write at least a sentence.', 'కనీసం ఒక వాక్యం రాయండి.'), 'err');
      if (name.length < 2) return msg(m, both('Please enter a name.', 'పేరు రాయండి.'), 'err');
      A.sb.from('reviews').insert({ book_id: id, user_id: A.user.id, rating: rating, body: body, display_name: name, town: town || null }).then(function (r) {
        if (r.error) return msg(m, errText(), 'err');
        act.innerHTML = '<p style="margin:0">' + both('Thank you — your review will appear after a quick check.', 'ధన్యవాదాలు — చిన్న పరిశీలన తర్వాత మీ రివ్యూ కనిపిస్తుంది.') + '</p>';
      });
    };
  }

  /* ---------- catalogue: live release status and prices ---------- */
  function catalogue() {
    A.sb.from('books').select('id,price_inr,is_released').then(function (r) {
      (r.data || []).forEach(function (b) {
        var c = document.querySelector('.bk[data-id="' + b.id + '"]'); if (!c) return;
        var pr = c.querySelector('.pr'), pill = c.querySelector('.pill');
        pr.innerHTML = b.price_inr === 0 ? both('Free', 'ఉచితం') : rs(b.price_inr); pr.classList.toggle('free', b.price_inr === 0);
        c.dataset.free = b.price_inr === 0 ? '1' : '0'; c.dataset.ready = b.is_released ? '1' : '0';
        if (b.is_released) { pill.className = 'pill now'; pill.innerHTML = both('Available', 'అందుబాటులో ఉంది'); }
      });
    });
  }

  /* ---------- account.html ---------- */
  function accountPage(root) {
    var next = qs.get('next') || 'library.html';
    if (!/^[a-z0-9\-]+\.html(\?[a-z0-9=&]*)?$/i.test(next)) next = 'library.html';
    if (A.user) {
      root.innerHTML = '<p>' + both('Signed in as', 'సైన్ ఇన్ అయిన ఈమెయిల్') + ' <b>' + esc(A.user.email) + '</b></p><div class="gbtn"><a class="btn btn-gold" href="' + esc(next) + '">' + both('Continue', 'కొనసాగించండి') + '</a><a class="btn btn-out" href="library.html">' + both('My library', 'నా లైబ్రరీ') + '</a><button class="btn btn-out" type="button" id="so">' + both('Sign out', 'సైన్ అవుట్') + '</button></div>';
      $('so').onclick = A.signOut;
      if (qs.get('next')) location.replace(next);
      return;
    }
    root.innerHTML = '<form id="f1"><label>' + both('Your e-mail', 'మీ ఈమెయిల్') + '<input id="em" type="email" autocomplete="email" required placeholder="name@gmail.com"></label><button class="btn btn-gold" type="submit">' + both('Send me a sign-in code', 'సైన్-ఇన్ కోడ్ పంపండి') + '</button></form>' +
      '<form id="f2" style="display:none"><p id="sent"></p><label>' + both('6-digit code from the e-mail', 'ఈమెయిల్‌లో వచ్చిన 6 అంకెల కోడ్') + '<input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required></label><button class="btn btn-gold" type="submit">' + both('Sign in', 'సైన్ ఇన్') + '</button> <button class="btn btn-out" type="button" id="back">' + both('Change e-mail', 'ఈమెయిల్ మార్చు') + '</button></form>' +
      (C.GOOGLE_LOGIN ? '<div class="or">' + both('or', 'లేదా') + '</div><button class="btn btn-out" type="button" id="g">' + both('Continue with Google', 'Google తో కొనసాగించండి') + '</button>' : '') + '<div id="am"></div>';
    var em = '', m = $('am');
    $('f1').onsubmit = function (e) {
      e.preventDefault(); em = $('em').value.trim().toLowerCase();
      msg(m, both('Sending…', 'పంపుతోంది…'));
      A.sb.auth.signInWithOtp({ email: em, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname.replace(/[^/]*$/, '') + 'account.html?next=' + encodeURIComponent(next) } }).then(function (r) {
        if (r.error) return msg(m, both('Could not send the code. Check the e-mail and try again in a minute.', 'కోడ్ పంపలేకపోయాం. ఈమెయిల్ సరిచూసి, ఒక నిమిషం తర్వాత ప్రయత్నించండి.'), 'err');
        msg(m, ''); $('f1').style.display = 'none'; $('f2').style.display = '';
        $('sent').innerHTML = both('We sent a code to <b>' + esc(em) + '</b>. Check your inbox (and spam). You can also just tap the link in that e-mail.', '<b>' + esc(em) + '</b> కి కోడ్ పంపాం. ఇన్‌బాక్స్ (స్పామ్ కూడా) చూడండి. ఆ ఈమెయిల్‌లోని లింక్ నొక్కినా సరిపోతుంది.');
        $('code').focus();
      });
    };
    $('back').onclick = function () { $('f2').style.display = 'none'; $('f1').style.display = ''; };
    $('f2').onsubmit = function (e) {
      e.preventDefault();
      A.sb.auth.verifyOtp({ email: em, token: $('code').value.trim(), type: 'email' }).then(function (r) {
        if (r.error) return msg(m, both('That code did not work. Check it, or ask for a new one.', 'ఆ కోడ్ పనిచేయలేదు. సరిచూడండి, లేదా కొత్త కోడ్ అడగండి.'), 'err');
        location.replace(next);
      });
    };
    if (C.GOOGLE_LOGIN) $('g').onclick = function () { A.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname.replace(/[^/]*$/, '') + next } }); };
  }

  /* ---------- library.html ---------- */
  function libraryPage(root) {
    if (!A.user) return A.mustSignIn();
    var META = {};
    fetch('assets/books.json').then(function (r) { return r.json(); }).then(function (list) {
      list.forEach(function (b) { META[b.n] = b; });
      return Promise.all([
        A.sb.from('library').select('book_id,source,created_at,downloads').order('created_at', { ascending: false }),
        A.sb.from('orders').select('id,book_id,amount_paise,status,created_at,paid_at').order('created_at', { ascending: false }).limit(50),
        A.sb.from('books').select('id,price_inr,is_released,file_path_en')
      ]);
    }).then(function (res) {
      var lib = res[0].data || [], orders = res[1].data || [], books = res[2].data || [];
      var HASEN = {}; books.forEach(function (x) { if (x.file_path_en) HASEN[x.id] = 1; });
      $('lib-who').innerHTML = both('Signed in as', 'సైన్ ఇన్') + ' <b>' + esc(A.user.email) + '</b> · <a href="#" id="so">' + both('Sign out', 'సైన్ అవుట్') + '</a>';
      $('so').onclick = function (e) { e.preventDefault(); A.signOut(); };
      var cards = lib.map(function (l) {
        var b = META[l.book_id] || { n: l.book_id, nn: l.book_id, title: 'Book ' + l.book_id, slug: '', col: '#0B2A5B', cat_te: '' };
        var cov = b.ready ? '<div class="cov img"><img src="assets/preview/book' + b.nn + '-cover.jpg" alt=""></div>' : '<div class="cov" style="--c:' + b.col + '"><span class="ser">HANI GUIDE SERIES</span><span class="no">' + b.nn + '</span><span class="ti">' + esc(b.title) + '</span><span class="ca">' + esc(b.cat_te) + '</span></div>';
        var fresh = String(l.book_id) === qs.get('new') ? '<span class="pill now">' + both('New', 'కొత్తది') + '</span>' : '';
        return '<div class="libc" data-book="' + l.book_id + '">' + cov + '<div><b>' + esc(b.title) + '</b> ' + fresh + '<div style="font-size:13px;color:#5B6576">' + both('Added', 'చేరింది') + ' ' + new Date(l.created_at).toLocaleDateString('en-IN') + ' · ' + (l.source === 'purchase' ? both('Purchased', 'కొన్నది') : both('Free', 'ఉచితం')) + '</div>' +
          '<div class="gbtn">' + dlButtons(b, l.book_id, HASEN[l.book_id]) + '<a class="btn btn-out" href="' + esc(b.slug) + '.html#reviews">' + both('Write a review', 'రివ్యూ రాయండి') + '</a></div><div class="dlmsg"></div></div></div>';
      }).join('');
      var hasFree1 = lib.some(function (l) { return l.book_id === 1; });
      var b1 = books.filter(function (b) { return b.id === 1 && b.is_released && b.price_inr === 0; })[0];
      $('lib-list').innerHTML = cards || '<p style="color:#5B6576">' + both('Your library is empty.', 'మీ లైబ్రరీ ఖాళీగా ఉంది.') + '</p>';
      $('lib-free').innerHTML = (!hasFree1 && b1) ? '<div class="bookband"><div><b style="color:#0B2A5B">' + both('Free: Book 01 — Loan Basics', 'ఉచితం: బుక్ 01 — లోన్ బేసిక్స్') + '</b></div><button class="btn btn-navy" type="button" id="add1">' + both('Add to my library', 'నా లైబ్రరీలో చేర్చు') + '</button></div>' : '';
      if ($('add1')) $('add1').onclick = function () { A.claimFree(1).then(function () { location.reload(); }); };
      [].forEach.call(document.querySelectorAll('[data-dl]'), function (btn) { btn.onclick = function () { A.download(Number(btn.dataset.dl), btn, btn.closest('.libc').querySelector('.dlmsg'), btn.dataset.lang); }; });
      var ids = lib.map(function (l) { return l.book_id; });
      if (ids.length) A.sb.from('audio_tracks').select('book_id').in('book_id', ids).then(function (r) {
        var has = {}; (r.data || []).forEach(function (x) { has[x.book_id] = 1; });
        [].forEach.call(document.querySelectorAll('.libc[data-book]'), function (c) {
          if (!has[c.dataset.book]) return;
          var g = c.querySelector('.gbtn'), a = document.createElement('a');
          a.className = 'btn btn-navy'; a.href = 'listen.html?book=' + c.dataset.book; a.innerHTML = both('▶ Listen (audiobook)', '▶ వినండి (ఆడియోబుక్)');
          g.insertBefore(a, g.children[1] || null);
        });
      });
      waCard($('lib-wa'));
      var paidRows = orders.filter(function (o) { return o.status !== 'created'; });
      $('lib-orders').innerHTML = paidRows.length ? '<table class="tbl"><thead><tr><th>' + both('Date', 'తేదీ') + '</th><th>' + both('Book', 'బుక్') + '</th><th>' + both('Amount', 'మొత్తం') + '</th><th>' + both('Status', 'స్థితి') + '</th><th>' + both('Order', 'ఆర్డర్') + '</th></tr></thead><tbody>' + paidRows.map(function (o) {
        var b = META[o.book_id] || { title: 'Book ' + o.book_id };
        return '<tr><td>' + new Date(o.paid_at || o.created_at).toLocaleDateString('en-IN') + '</td><td>' + esc(b.title) + '</td><td>' + rs(o.amount_paise / 100) + '</td><td>' + (o.status === 'paid' ? both('Paid', 'చెల్లింది') : both('Failed', 'విఫలం')) + '</td><td>' + o.id.slice(0, 8).toUpperCase() + '</td></tr>';
      }).join('') + '</tbody></table>' : '<p style="color:#5B6576">' + both('No purchases yet.', 'ఇంకా కొనుగోళ్లు లేవు.') + '</p>';
    }).catch(function () { msg(root, errText(), 'err'); });
  }

  /* ---------- library: download buttons per language edition ---------- */
  function dlButtons(b, id, paidEn) {
    var te = both('Telugu PDF', 'తెలుగు PDF'), en = both('English PDF', 'English PDF');
    if (b.pdf) return '<a class="btn btn-gold" href="' + esc(b.pdf) + '" download>' + te + '</a>' + (b.pdf_en ? '<a class="btn btn-navy" href="' + esc(b.pdf_en) + '" download>' + en + '</a>' : '');
    return '<button class="btn btn-gold" type="button" data-dl="' + id + '" data-lang="te">' + te + '</button>' + (paidEn ? '<button class="btn btn-navy" type="button" data-dl="' + id + '" data-lang="en">' + en + '</button>' : '');
  }

  /* ---------- library: WhatsApp updates (only with the reader's consent) ---------- */
  var WA_CONSENT = 'I agree that HANI Consultancy Services may send me WhatsApp messages on this number about the options I ticked. I can stop any time by replying STOP or switching them off here.';
  function waCard(box) {
    if (!box) return;
    A.sb.from('whatsapp_optins').select('phone,lang,order_updates,new_books,opted_out_at').eq('user_id', A.user.id).maybeSingle().then(function (r) {
      var p = r.data, on = p && !p.opted_out_at && (p.order_updates || p.new_books);
      box.innerHTML = '<h2>' + both('WhatsApp updates', 'WhatsApp అప్‌డేట్లు') + '</h2><div class="card"><form id="wa-f" class="waf">' +
        '<p style="margin:0 0 10px">' + both('Get a WhatsApp message when your book is ready, and — only if you want — when a new book is released. We never send loan offers or share your number.', 'మీ బుక్ సిద్ధమైనప్పుడు, మీరు కోరితేనే కొత్త బుక్ విడుదలైనప్పుడు WhatsApp మెసేజ్ వస్తుంది. లోన్ ఆఫర్లు పంపము, మీ నంబర్ ఎవరికీ ఇవ్వము.') + '</p>' +
        '<label>' + both('WhatsApp number', 'WhatsApp నంబర్') + '<span class="ph"><span>+91</span><input id="wa-ph" inputmode="numeric" maxlength="16" autocomplete="tel-national" placeholder="98765 43210" value="' + (p ? esc(p.phone.slice(2)) : '') + '"></span></label>' +
        '<label class="ck"><input type="checkbox" id="wa-o"' + (!p || p.order_updates ? ' checked' : '') + '> ' + both('My book is ready / order updates', 'నా బుక్ సిద్ధం / ఆర్డర్ అప్‌డేట్లు') + '</label>' +
        '<label class="ck"><input type="checkbox" id="wa-n"' + (p && p.new_books ? ' checked' : '') + '> ' + both('New book releases (about once a month)', 'కొత్త బుక్ విడుదలలు (నెలకు సుమారు ఒకసారి)') + '</label>' +
        '<label>' + both('Language', 'భాష') + ' <select id="wa-l"><option value="te"' + (!p || p.lang === 'te' ? ' selected' : '') + '>తెలుగు</option><option value="en"' + (p && p.lang === 'en' ? ' selected' : '') + '>English</option></select></label>' +
        '<p class="fine">' + both(WA_CONSENT, 'ఈ నంబర్‌కి నేను టిక్ చేసిన విషయాల గురించి HANI Consultancy Services WhatsApp మెసేజ్‌లు పంపడానికి అంగీకరిస్తున్నాను. ఎప్పుడైనా STOP అని రిప్లై చేసి లేదా ఇక్కడ ఆఫ్ చేసి ఆపవచ్చు.') + '</p>' +
        '<div class="gbtn"><button class="btn btn-gold" type="submit">' + (on ? both('Save', 'సేవ్') : both('Yes, send me WhatsApp updates', 'అవును, WhatsApp అప్‌డేట్లు పంపండి')) + '</button>' + (on ? '<button class="btn btn-out" type="button" id="wa-stop">' + both('Stop all WhatsApp messages', 'అన్ని WhatsApp మెసేజ్‌లు ఆపు') + '</button>' : '') + '</div>' +
        '<div id="wa-m" aria-live="polite">' + (p && p.opted_out_at ? '<div class="note">' + both('WhatsApp messages are off for you.', 'మీకు WhatsApp మెసేజ్‌లు ఆఫ్‌లో ఉన్నాయి.') + '</div>' : (on ? '<div class="note ok">' + both('WhatsApp updates are on for +91 ' + esc(p.phone.slice(2)) + '.', '+91 ' + esc(p.phone.slice(2)) + ' కి WhatsApp అప్‌డేట్లు ఆన్‌లో ఉన్నాయి.') + '</div>' : '')) + '</div></form></div>';
      var m = $('wa-m');
      $('wa-f').onsubmit = function (e) {
        e.preventDefault();
        var ph = $('wa-ph').value.replace(/\D/g, '').replace(/^(91|0)(?=[6-9]\d{9}$)/, '');
        if (!/^[6-9]\d{9}$/.test(ph)) return msg(m, both('Please enter a 10-digit Indian mobile number.', '10 అంకెల మొబైల్ నంబర్ రాయండి.'), 'err');
        var o = $('wa-o').checked, n = $('wa-n').checked;
        if (!o && !n) return msg(m, both('Tick at least one option, or use “Stop all”.', 'కనీసం ఒకటి టిక్ చేయండి, లేదా “అన్నీ ఆపు” వాడండి.'), 'err');
        A.sb.from('whatsapp_optins').upsert({ user_id: A.user.id, phone: '91' + ph, lang: $('wa-l').value, order_updates: o, new_books: n, consent_text: WA_CONSENT, opted_out_at: null, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }).then(function (u) {
          if (u.error) return msg(m, errText(), 'err');
          waCard(box);
        });
      };
      if ($('wa-stop')) $('wa-stop').onclick = function () {
        A.sb.from('whatsapp_optins').update({ order_updates: false, new_books: false, opted_out_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('user_id', A.user.id).then(function () { waCard(box); });
      };
    });
  }

  /* ---------- admin.html ---------- */
  function adminPage(root) {
    if (!A.user) return A.mustSignIn();
    A.sb.rpc('is_admin').then(function (r) {
      if (!r.data) { root.innerHTML = '<p>' + both('This page is only for the HANI team. You are signed in as ', 'ఈ పేజీ HANI టీమ్ కోసం మాత్రమే. మీరు సైన్ ఇన్ అయిన ఈమెయిల్: ') + '<b>' + esc(A.user.email) + '</b></p>'; return; }
      root.innerHTML = '<div id="ad-stats" class="grid4"></div><h2>' + both('Reviews waiting for a check', 'పరిశీలన కోసం రివ్యూలు') + '</h2><div id="ad-rev"></div><h2>' + both('Latest orders', 'తాజా ఆర్డర్లు') + '</h2><div id="ad-ord" class="scroll"></div><h2>' + both('Books: price, release, PDF', 'బుక్స్: ధర, విడుదల, PDF') + '</h2><p style="color:#5B6576;font-size:14px">' + both('Upload the PDF first, then set the price and tick “Released”.', 'ముందు PDF అప్‌లోడ్ చేసి, తర్వాత ధర పెట్టి “విడుదల” టిక్ చేయండి.') + '</p><div id="ad-books" class="scroll"></div>' +
        '<h2>' + both('Audiobook chapters', 'ఆడియోబుక్ అధ్యాయాలు') + '</h2><div id="ad-audio"></div>' +
        '<h2>' + both('WhatsApp: announce a new book', 'WhatsApp: కొత్త బుక్ ప్రకటన') + '</h2><div id="ad-wa"></div>';
      adminLoad(); adminAudio(); adminWa();
    });
  }
  function adminLoad() {
    A.sb.rpc('admin_stats').then(function (r) {
      var s = (r.data && r.data[0]) || {};
      $('ad-stats').innerHTML = [[both('Paid orders', 'చెల్లించిన ఆర్డర్లు'), s.paid_orders || 0], [both('Revenue', 'ఆదాయం'), rs(s.revenue_inr || 0)], [both('Buyers', 'కొనుగోలుదారులు'), s.buyers || 0], [both('Reviews to check', 'చూడాల్సిన రివ్యూలు'), s.pending_reviews || 0]]
        .map(function (x) { return '<div class="card"><div style="color:#5B6576;font-size:14px">' + x[0] + '</div><div style="font-size:28px;font-weight:800;color:#0B2A5B">' + x[1] + '</div></div>'; }).join('');
    });
    A.sb.from('reviews').select('id,book_id,rating,body,display_name,town,created_at').eq('status', 'pending').order('created_at').then(function (r) {
      var rows = r.data || [];
      $('ad-rev').innerHTML = rows.length ? rows.map(function (x) {
        return '<div class="rv"><div><b>Book ' + x.book_id + '</b> · ' + '★'.repeat(x.rating) + ' · ' + esc(x.display_name) + (x.town ? ', ' + esc(x.town) : '') + '</div><p>' + esc(x.body) + '</p><div class="gbtn"><button class="btn btn-gold" data-rv="' + x.id + '" data-s="approved">' + both('Publish', 'ప్రచురించు') + '</button><button class="btn btn-out" data-rv="' + x.id + '" data-s="hidden">' + both('Hide (abuse / personal data only)', 'దాచు (దూషణ / వ్యక్తిగత వివరాలు ఉంటేనే)') + '</button></div></div>';
      }).join('') : '<p style="color:#5B6576">' + both('Nothing waiting.', 'ఏమీ లేవు.') + '</p>';
      [].forEach.call(document.querySelectorAll('[data-rv]'), function (b) { b.onclick = function () { A.sb.from('reviews').update({ status: b.dataset.s }).eq('id', b.dataset.rv).then(adminLoad); }; });
    });
    A.sb.from('orders').select('id,email,book_id,amount_paise,status,created_at,paid_at').order('created_at', { ascending: false }).limit(100).then(function (r) {
      var rows = r.data || [];
      $('ad-ord').innerHTML = '<table class="tbl"><thead><tr><th>' + both('Date', 'తేదీ') + '</th><th>E-mail</th><th>' + both('Book', 'బుక్') + '</th><th>' + both('Amount', 'మొత్తం') + '</th><th>' + both('Status', 'స్థితి') + '</th><th>' + both('Order', 'ఆర్డర్') + '</th></tr></thead><tbody>' + rows.map(function (o) {
        return '<tr><td>' + new Date(o.created_at).toLocaleString('en-IN') + '</td><td>' + esc(o.email) + '</td><td>' + o.book_id + '</td><td>' + rs(o.amount_paise / 100) + '</td><td>' + esc(o.status) + '</td><td>' + o.id.slice(0, 8).toUpperCase() + '</td></tr>';
      }).join('') + '</tbody></table>';
    });
    A.sb.from('books').select('id,slug,title,price_inr,is_released,file_path,file_path_en').order('id').then(function (r) {
      var rows = r.data || [];
      $('ad-books').innerHTML = '<table class="tbl"><thead><tr><th>#</th><th>' + both('Title', 'పేరు') + '</th><th>' + both('Price ₹', 'ధర ₹') + '</th><th>PDF</th><th>' + both('Released', 'విడుదల') + '</th><th></th></tr></thead><tbody>' + rows.map(function (b) {
        return '<tr data-b="' + b.id + '"><td>' + b.id + '</td><td>' + esc(b.title) + '</td><td><input class="pin" type="number" min="0" step="1" value="' + b.price_inr + '"></td><td><small>తెలుగు</small> ' + (b.file_path ? '✓ ' : '') + '<input type="file" accept="application/pdf" class="fin"><br><small>English</small> ' + (b.file_path_en ? '✓ ' : '') + '<input type="file" accept="application/pdf" class="fin-en"></td><td><input type="checkbox" class="rin"' + (b.is_released ? ' checked' : '') + '></td><td><button class="btn btn-navy sv" type="button">' + both('Save', 'సేవ్') + '</button><span class="svm"></span></td></tr>';
      }).join('') + '</tbody></table>';
      [].forEach.call(document.querySelectorAll('#ad-books tr[data-b]'), function (tr) {
        tr.querySelector('.sv').onclick = function () {
          var id = Number(tr.dataset.b), b = rows.filter(function (x) { return x.id === id; })[0], file = tr.querySelector('.fin').files[0], fileEn = tr.querySelector('.fin-en').files[0], m = tr.querySelector('.svm');
          var rel = tr.querySelector('.rin').checked, price = Math.max(0, Math.round(Number(tr.querySelector('.pin').value) || 0));
          m.textContent = ' …';
          var up = file ? A.sb.storage.from('books').upload(b.slug + '.pdf', file, { upsert: true, contentType: 'application/pdf' }).then(function (u) { if (u.error) throw u.error; return b.slug + '.pdf'; }) : Promise.resolve(b.file_path);
          var upEn = fileEn ? A.sb.storage.from('books').upload(b.slug + '-en.pdf', fileEn, { upsert: true, contentType: 'application/pdf' }).then(function (u) { if (u.error) throw u.error; return b.slug + '-en.pdf'; }) : Promise.resolve(b.file_path_en || null);
          Promise.all([up, upEn]).then(function (paths) {
            var path = paths[0];
            if (rel && !path) throw new Error('nofile');
            return A.sb.from('books').update({ price_inr: price, is_released: rel, file_path: path, file_path_en: paths[1], updated_at: new Date().toISOString() }).eq('id', id);
          }).then(function (u) { if (u && u.error) throw u.error; m.textContent = ' ✓'; })
            .catch(function (e) { m.textContent = e.message === 'nofile' ? L(' Upload the PDF first', ' ముందు PDF అప్‌లోడ్ చేయండి') : L(' Error', ' లోపం'); });
        };
      });
    });
  }

  function adminBooksSelect(id, onlyReleased) {
    return A.sb.from('books').select('id,title,is_released').order('id').then(function (r) {
      return '<select id="' + id + '">' + (r.data || []).filter(function (b) { return !onlyReleased || b.is_released; }).map(function (b) { return '<option value="' + b.id + '">' + b.id + ' · ' + esc(b.title) + '</option>'; }).join('') + '</select>';
    });
  }
  function adminAudio() {
    var box = $('ad-audio');
    adminBooksSelect('au-book').then(function (sel) {
      box.innerHTML = '<p style="color:#5B6576;font-size:14px">' + both('Upload one MP3 / M4A per chapter. Tick “Sample” for chapters anyone may hear (for example the introduction). Files stay private; listeners get a short-lived link.', 'ప్రతి అధ్యాయానికి ఒక MP3 / M4A అప్‌లోడ్ చేయండి. అందరూ వినగలిగే అధ్యాయాలకు (ఉదా: పరిచయం) “శాంపిల్” టిక్ చేయండి. ఫైళ్లు ప్రైవేట్‌గా ఉంటాయి; వినేవాళ్ళకు కొద్దిసేపు పనిచేసే లింక్ మాత్రమే వస్తుంది.') + '</p>' +
        '<label>' + both('Book', 'బుక్') + ' ' + sel + '</label><div id="au-list" class="scroll" style="margin:10px 0"></div>' +
        '<form id="au-f" class="auf"><b>' + both('Add or replace a chapter', 'అధ్యాయం చేర్చు / మార్చు') + '</b><div class="two"><label>' + both('Chapter no.', 'అధ్యాయం నం.') + '<input id="au-no" type="number" min="0" max="199" required></label><label>' + both('Title (Telugu)', 'పేరు (తెలుగు)') + '<input id="au-te" maxlength="120" required></label></div>' +
        '<div class="two"><label>' + both('Title (English, optional)', 'పేరు (ఇంగ్లీష్, ఐచ్ఛికం)') + '<input id="au-en" maxlength="120"></label><label>' + both('Audio file', 'ఆడియో ఫైల్') + '<input id="au-file" type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a" required></label></div>' +
        '<label class="ck"><input type="checkbox" id="au-s"> ' + both('Sample (anyone can hear it)', 'శాంపిల్ (అందరూ వినొచ్చు)') + '</label><button class="btn btn-gold" type="submit">' + both('Upload chapter', 'అధ్యాయం అప్‌లోడ్') + '</button><span id="au-m"></span></form>';
      $('au-book').onchange = audioList; audioList();
      $('au-f').onsubmit = function (e) {
        e.preventDefault();
        var bid = Number($('au-book').value), no = Number($('au-no').value), f = $('au-file').files[0], m = $('au-m');
        if (!f) return; m.textContent = ' ' + L('Reading length…', 'నిడివి చూస్తోంది…');
        var ext = /\.m4a$/i.test(f.name) || /mp4/.test(f.type) ? 'm4a' : 'mp3';
        var path = 'book-' + String(bid).padStart(2, '0') + '/track-' + String(no).padStart(2, '0') + '.' + ext;
        audioLength(f).then(function (sec) {
          m.textContent = ' ' + L('Uploading…', 'అప్‌లోడ్ అవుతోంది…');
          return A.sb.storage.from('audio').upload(path, f, { upsert: true, contentType: ext === 'm4a' ? 'audio/mp4' : 'audio/mpeg' }).then(function (u) {
            if (u.error) throw u.error;
            return A.sb.from('audio_tracks').upsert({ book_id: bid, track_no: no, title_te: $('au-te').value.trim(), title_en: $('au-en').value.trim() || null, file_path: path, duration_sec: Math.round(sec), is_sample: $('au-s').checked, updated_at: new Date().toISOString() }, { onConflict: 'book_id,track_no' });
          });
        }).then(function (u) { if (u && u.error) throw u.error; m.textContent = ' ✓'; $('au-f').reset(); audioList(); })
          .catch(function () { m.textContent = ' ' + L('Upload failed. Check the file and try again.', 'అప్‌లోడ్ కాలేదు. ఫైల్ చూసి మళ్ళీ ప్రయత్నించండి.'); });
      };
    });
  }
  function audioLength(f) {
    return new Promise(function (ok) {
      var a = document.createElement('audio'), u = URL.createObjectURL(f), done = function (v) { URL.revokeObjectURL(u); ok(v); };
      a.preload = 'metadata'; a.onloadedmetadata = function () { done(isFinite(a.duration) ? a.duration : 0); }; a.onerror = function () { done(0); }; a.src = u;
      setTimeout(function () { done(0); }, 15000);
    });
  }
  function audioList() {
    var bid = Number($('au-book').value), box = $('au-list');
    A.sb.from('audio_tracks').select('track_no,title_te,title_en,duration_sec,is_sample,file_path').eq('book_id', bid).order('track_no').then(function (r) {
      var rows = r.data || [];
      box.innerHTML = rows.length ? '<table class="tbl"><thead><tr><th>#</th><th>' + both('Title', 'పేరు') + '</th><th>' + both('Length', 'నిడివి') + '</th><th>' + both('Sample', 'శాంపిల్') + '</th><th></th></tr></thead><tbody>' + rows.map(function (t) {
        return '<tr data-t="' + t.track_no + '" data-p="' + esc(t.file_path) + '"><td>' + t.track_no + '</td><td>' + esc(t.title_te) + (t.title_en ? '<br><small>' + esc(t.title_en) + '</small>' : '') + '</td><td>' + mmss(t.duration_sec) + '</td><td><input type="checkbox" class="au-smp"' + (t.is_sample ? ' checked' : '') + '></td><td><a class="btn btn-out" href="listen.html?book=' + bid + '&t=' + t.track_no + '">▶</a> <button class="btn btn-out au-del" type="button">' + both('Delete', 'తొలగించు') + '</button></td></tr>';
      }).join('') + '</tbody></table>' : '<p style="color:#5B6576">' + both('No chapters uploaded for this book yet.', 'ఈ బుక్‌కి ఇంకా అధ్యాయాలు అప్‌లోడ్ కాలేదు.') + '</p>';
      [].forEach.call(box.querySelectorAll('tr[data-t]'), function (tr) {
        var no = Number(tr.dataset.t);
        tr.querySelector('.au-smp').onchange = function () { A.sb.from('audio_tracks').update({ is_sample: this.checked }).eq('book_id', bid).eq('track_no', no).then(function () {}); };
        var del = tr.querySelector('.au-del');
        del.onclick = function () {
          if (!del.dataset.sure) { del.dataset.sure = '1'; del.innerHTML = both('Tap again to delete', 'మళ్ళీ నొక్కితే తొలగుతుంది'); return; }
          A.sb.storage.from('audio').remove([tr.dataset.p]).then(function () { return A.sb.from('audio_tracks').delete().eq('book_id', bid).eq('track_no', no); }).then(audioList);
        };
      });
    });
  }
  function adminWa() {
    var box = $('ad-wa');
    adminBooksSelect('wa-book', true).then(function (sel) {
      box.innerHTML = '<p style="color:#5B6576;font-size:14px">' + both('Sends the approved “new book” template only to readers who ticked “New book releases” and have not replied STOP. Send it to yourself first.', '“కొత్త బుక్ విడుదలలు” టిక్ చేసి, STOP అనని పాఠకులకు మాత్రమే ఆమోదించిన “new book” టెంప్లేట్ వెళ్తుంది. ముందు మీకు మీరే పంపి చూడండి.') + '</p>' +
        '<label>' + both('Released book', 'విడుదలైన బుక్') + ' ' + sel + '</label><div class="gbtn" style="margin-top:10px"><button class="btn btn-out" type="button" id="wa-count">' + both('How many will get it?', 'ఎంతమందికి వెళ్తుంది?') + '</button><button class="btn btn-out" type="button" id="wa-me">' + both('Send to me first', 'ముందు నాకు పంపు') + '</button><button class="btn btn-gold" type="button" id="wa-all">' + both('Send to all who agreed', 'అంగీకరించిన అందరికీ పంపు') + '</button></div><div id="wa-am" aria-live="polite"></div>';
      var m = $('wa-am'), bid = function () { return Number($('wa-book').value); };
      var fail = function (e) { msg(m, e.code === 'wa_off' ? both('WhatsApp is not connected yet (WA_TOKEN / WA_PHONE_ID secrets missing).', 'WhatsApp ఇంకా కనెక్ట్ కాలేదు (WA_TOKEN / WA_PHONE_ID సీక్రెట్లు లేవు).') : e.code === 'no_optin' ? both('Turn on WhatsApp updates for your own number in your library first.', 'ముందు మీ లైబ్రరీలో మీ నంబర్‌కి WhatsApp అప్‌డేట్లు ఆన్ చేయండి.') : errText(e.code), 'err'); };
      $('wa-count').onclick = function () { A.fn('wa-notify', { book_id: bid(), mode: 'count' }).then(function (j) { msg(m, both(j.count + ' readers agreed to new-book messages.', j.count + ' మంది కొత్త బుక్ మెసేజ్‌లకు అంగీకరించారు.') + (j.configured ? '' : ' ' + both('(WhatsApp not connected yet)', '(WhatsApp ఇంకా కనెక్ట్ కాలేదు)'))); }, fail); };
      $('wa-me').onclick = function () { A.fn('wa-notify', { book_id: bid(), mode: 'me' }).then(function (j) { msg(m, j.sent ? both('Sent to your WhatsApp. Check how it looks.', 'మీ WhatsApp కి పంపాం. ఎలా ఉందో చూడండి.') : both('Could not send. Check the template is approved.', 'పంపలేకపోయాం. టెంప్లేట్ ఆమోదం పొందిందో చూడండి.'), j.sent ? 'ok' : 'err'); }, fail); };
      var all = $('wa-all');
      all.onclick = function () {
        if (!all.dataset.n) {
          A.fn('wa-notify', { book_id: bid(), mode: 'count' }).then(function (j) { all.dataset.n = j.count; all.innerHTML = both('Yes, send to ' + j.count + ' readers', 'అవును, ' + j.count + ' మందికి పంపు'); }, fail);
          return;
        }
        all.disabled = true;
        A.fn('wa-notify', { book_id: bid(), mode: 'all' }).then(function (j) { msg(m, both('Sent: ' + j.sent + ' · Failed: ' + j.failed + ' · Already sent before: ' + j.skipped, 'పంపినవి: ' + j.sent + ' · విఫలం: ' + j.failed + ' · ఇంతకుముందే పంపినవి: ' + j.skipped), 'ok'); }, fail)
          .then(function () { all.disabled = false; delete all.dataset.n; all.innerHTML = both('Send to all who agreed', 'అంగీకరించిన అందరికీ పంపు'); });
      };
      $('wa-book').onchange = function () { delete all.dataset.n; all.innerHTML = both('Send to all who agreed', 'అంగీకరించిన అందరికీ పంపు'); msg(m, ''); };
    });
  }

  /* ---------- route ---------- */
  A.ready.then(function () {
    var acct = $('acct-root'), lib = $('lib-root'), adm = $('admin-root'), box = $('buybox');
    if (!A.on) {
      var off = '<div class="note">' + both('Sign-in and the library open soon. Meanwhile, Book 01 is free to download from its page.', 'సైన్-ఇన్, లైబ్రరీ త్వరలో మొదలవుతాయి. అప్పటివరకు బుక్ 01 దాని పేజీ నుంచి ఉచితంగా డౌన్‌లోడ్ చేసుకోవచ్చు.') + '</div><a class="btn btn-gold" href="loan-basics-for-beginners.html">' + both('Get Book 01 free', 'బుక్ 01 ఉచితంగా') + '</a>';
      [acct, lib, adm].forEach(function (el) { if (el) el.innerHTML = off; });
      return;
    }
    if (acct) accountPage(acct);
    if (lib) libraryPage(lib);
    if (adm) adminPage(adm);
    if (box) bookPage(box);
    if ($('grid')) catalogue();
  });
})();
