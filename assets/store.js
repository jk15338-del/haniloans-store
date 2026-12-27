/* HANI Loans Store – shared script */
(function () {
  var MAIN = 'https://haniloans.in/', TOOLS = 'https://tools.haniloans.in/';
  window.HANI = window.HANI || {}; var H = window.HANI;
  H.lang = function () { return document.documentElement.lang === 'te' ? 'te' : 'en'; };
  H.L = function (en, te) { return H.lang() === 'te' ? te : en; };
  function both(en, te) { return '<span class="t" lang="en">' + en + '</span><span class="t" lang="te">' + te + '</span>'; }
  H.both = both;
  var head = document.getElementById('top');
  if (head) {
    head.className = 'top';
    head.innerHTML = '<div class="wrap"><a class="brand" href="index.html"><img src="assets/logo-sm.png" alt="HANI Loans logo" width="73" height="38"><span><b>HANI Loans <span>Books</span></b><small>store.haniloans.in</small></span></a>' +
      '<nav class="nav" aria-label="Main"><a class="hide-m" href="index.html">' + both('All Books', 'అన్ని బుక్స్') + '</a>' +
      '<a class="hide-m" href="' + TOOLS + '">' + both('Free Tools', 'ఉచిత టూల్స్') + '</a>' +
      '<button class="lang" id="lang-btn" type="button" aria-label="Read this page in Telugu">తెలుగు</button>' +
      '<a class="apply" href="' + MAIN + '#eligibility">' + both('Apply for Loan', 'లోన్‌కి అప్లై') + '</a></nav></div>';
  }
  var foot = document.getElementById('foot');
  if (foot) {
    foot.innerHTML = '<div class="wrap"><b style="color:#fff">HANI Consultancy Services</b> · ' + both('Bobbili, Vizianagaram District, Andhra Pradesh', 'బొబ్బిలి, విజయనగరం జిల్లా, ఆంధ్రప్రదేశ్') +
      '<br>' + both('Phone / WhatsApp', 'ఫోన్ / WhatsApp') + ': <a href="tel:+918328024726">+91 83280 24726</a> · <a href="mailto:haniconsultancyservices.india@gmail.com">haniconsultancyservices.india@gmail.com</a>' +
      '<nav aria-label="Footer"><a href="index.html">' + both('All Books', 'అన్ని బుక్స్') + '</a><a href="' + TOOLS + '">' + both('Free Tools', 'ఉచిత టూల్స్') + '</a><a href="' + MAIN + 'refund.html">' + both('Refund & Delivery', 'రీఫండ్ & డెలివరీ') + '</a><a href="' + MAIN + 'privacy.html">' + both('Privacy', 'ప్రైవసీ') + '</a><a href="' + MAIN + 'terms.html">' + both('Terms', 'నిబంధనలు') + '</a><a href="' + MAIN + 'contact.html">' + both('Contact', 'సంప్రదించండి') + '</a></nav>' +
      '<div class="disc">' + both('These books are for general education only and are not financial, tax or legal advice. Rules change — always confirm with your lender and official sources. HANI Loans is a loan consultancy / DSA, not a bank or NBFC, and never asks for an advance fee to sanction a loan. © 2026 HANI Consultancy Services.',
        'ఈ బుక్స్ సాధారణ అవగాహన కోసం మాత్రమే — ఇవి ఆర్థిక, పన్ను, న్యాయ సలహా కాదు. నియమాలు మారుతుంటాయి — మీ లెండర్, అధికారిక వెబ్‌సైట్లతో నిర్ధారించుకోండి. HANI Loans లోన్ కన్సల్టెన్సీ / DSA — బ్యాంక్ లేదా NBFC కాదు; లోన్ మంజూరుకు ఎప్పుడూ ముందస్తు ఫీజు అడగదు. © 2026 HANI Consultancy Services.') + '</div></div>';
  }
  var btn = document.getElementById('lang-btn');
  function setLang(l) {
    var cur = l === 'te' ? 'te' : 'en';
    document.documentElement.lang = cur;
    if (btn) { btn.textContent = cur === 'te' ? 'English' : 'తెలుగు'; btn.setAttribute('aria-label', cur === 'te' ? 'Read this page in English' : 'Read this page in Telugu'); }
    var tm = document.querySelector('meta[name="t-' + cur + '"]'); if (tm) document.title = tm.content;
    try { localStorage.setItem('hani-lang', cur); } catch (e) {}
    document.dispatchEvent(new Event('hani:lang'));
  }
  if (btn) btn.addEventListener('click', function () { setLang(H.lang() === 'te' ? 'en' : 'te'); });
  var start = null; try { start = new URLSearchParams(location.search).get('lang'); } catch (e) {}
  if (!start) { try { start = localStorage.getItem('hani-lang'); } catch (e) {} }
  if (start === 'te') setLang('te');

  /* ---------- floating WhatsApp chat button ---------- */
  (function () {
    if (document.getElementById('wa-float') || !document.body) return;
    var a = document.createElement('a'); a.id = 'wa-float'; a.className = 'wa-float'; a.target = '_blank'; a.rel = 'noopener';
    a.setAttribute('aria-label', 'Chat with HANI Loans on WhatsApp');
    a.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M12 2.2C6.6 2.2 2.2 6.3 2.2 11.4c0 2.1.7 4 2 5.6L3 21.6l4.9-1.5c1.2.5 2.6.8 4.1.8 5.4 0 9.8-4.1 9.8-9.3S17.4 2.2 12 2.2zm0 2c4.3 0 7.8 3.2 7.8 7.2s-3.5 7.3-7.8 7.3c-1.3 0-2.6-.3-3.7-.9l-.4-.2-2.5.8.7-2.3-.3-.4c-1.1-1.3-1.6-2.8-1.6-4.3 0-4 3.5-7.2 7.8-7.2zM8.6 8.1c-.3 0-.6.1-.8.4-.3.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.8 2.9 4.5 3.9 2.2.9 2.7.7 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3l-1.7-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.3-.1-1.1-.4-2-1.3-.8-.7-1.3-1.5-1.4-1.8-.2-.3 0-.4.1-.5l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.8z"/></svg><span class="t" lang="en">Chat with us</span><span class="t" lang="te">చాట్ చేయండి</span>';
    function upd() { a.href = 'https://wa.me/918328024726?text=' + encodeURIComponent((H.lang() === 'te' ? 'నమస్తే HANI Loans, మీ బుక్స్ గురించి ఒక ప్రశ్న ఉంది.' : 'Hi HANI Loans, I have a question about your books.') + '\n' + location.origin + location.pathname); }
    upd(); a.addEventListener('click', upd); document.addEventListener('hani:lang', upd);
    document.body.appendChild(a);
  })();

  /* ---------- full-screen viewer for sample pages ---------- */
  (function () {
    var imgs = function () { return [].filter.call(document.querySelectorAll('.gal img[data-full]'), function (i) { return i.offsetParent !== null; }); };
    if (!document.querySelector('.gal img[data-full]')) return;
    var box = document.createElement('div'); box.className = 'lbx'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.innerHTML = '<div class="lbx-top"><div class="lbx-cap"><span id="lbx-cap"></span><span class="lbx-n" id="lbx-n"></span></div><button type="button" id="lbx-x" aria-label="Close">✕</button></div>' +
      '<div class="lbx-stage" id="lbx-stage"><button type="button" class="lbx-prev" id="lbx-p" aria-label="Previous page">‹</button><img id="lbx-img" alt=""><button type="button" class="lbx-next" id="lbx-nx" aria-label="Next page">›</button></div>' +
      '<div class="lbx-hint">' + both('Tap the page to zoom · swipe for the next page', 'పేజీ మీద నొక్కితే పెద్దదవుతుంది · పక్క పేజీకి స్వైప్ చేయండి') + '</div>';
    document.body.appendChild(box);
    var list = [], cur = 0, last = null, $ = function (id) { return document.getElementById(id); };
    function show(i) {
      cur = (i + list.length) % list.length; var im = list[cur], big = $('lbx-img');
      box.classList.remove('zoom'); big.src = im.currentSrc || im.src; big.alt = im.alt;
      var hd = new Image(); hd.onload = function () { if (list[cur] === im) big.src = hd.src; }; hd.src = im.getAttribute('data-full');
      var cap = im.closest('figure').querySelector('figcaption'); $('lbx-cap').textContent = cap ? cap.textContent : '';
      $('lbx-n').textContent = (cur + 1) + ' / ' + list.length;
    }
    function open(im) { list = imgs(); last = im; box.hidden = false; document.body.classList.add('lbx-open'); show(list.indexOf(im)); $('lbx-x').focus(); }
    function close() { box.hidden = true; document.body.classList.remove('lbx-open'); box.classList.remove('zoom'); if (last) last.focus(); }
    document.addEventListener('click', function (e) { var im = e.target.closest && e.target.closest('.gal img[data-full]'); if (im) { e.preventDefault(); open(im); } });
    document.addEventListener('keydown', function (e) {
      var im = e.target.closest && e.target.closest('.gal img[data-full]');
      if (im && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(im); return; }
      if (box.hidden) return;
      if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') show(cur + 1); else if (e.key === 'ArrowLeft') show(cur - 1);
    });
    $('lbx-x').onclick = close; $('lbx-p').onclick = function () { show(cur - 1); }; $('lbx-nx').onclick = function () { show(cur + 1); };
    $('lbx-img').onclick = function () { box.classList.toggle('zoom'); };
    $('lbx-stage').addEventListener('click', function (e) { if (e.target === this && !box.classList.contains('zoom')) close(); });
    var sx = 0, sy = 0, multi = false;
    $('lbx-stage').addEventListener('touchstart', function (e) { multi = e.touches.length > 1; sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    $('lbx-stage').addEventListener('touchend', function (e) {
      if (multi || box.classList.contains('zoom') || window.visualViewport && window.visualViewport.scale > 1.05) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(cur + (dx < 0 ? 1 : -1));
    }, { passive: true });
  })();
})();
