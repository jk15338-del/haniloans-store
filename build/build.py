import json, os, html
from urllib.parse import quote
from data import load, CATS, AUD

ROOT = "/home/claude/haniloans-store"
SITE = "https://store.haniloans.in/"
WA = "https://wa.me/918328024726?text="
B = load()
BY = {b["n"]: b for b in B}
PDF = "assets/books/HANI-Book01-Loan-Basics-Telugu.pdf"
PDF_EN = "assets/books/HANI-Book01-Loan-Basics-English.pdf"
# Paid books that are released. Until online payment (Razorpay) is live they are sold over WhatsApp:
# the full PDF is NOT on this public site, only the cover and a few sample pages.
REL = {
    2: {"pages": 35, "chapters": 7,
        "pv": [("p01", "Cover", "కవర్"), ("p04", "Contents", "విషయ సూచిక"), ("p10", "Score ranges", "స్కోర్ రేంజ్‌లు"),
               ("p13", "What shapes your score", "స్కోర్ ఎలా తయారవుతుంది"), ("p18", "Reading the report", "రిపోర్ట్ ఎలా చదవాలి"), ("p30", "10 golden rules", "10 బంగారు సూత్రాలు")],
        "ch": [("01", "CIBIL స్కోర్ అంటే ఏమిటి?", "What is a credit score"), ("02", "స్కోర్ రేంజ్ — మీ నంబర్ అర్థం", "Score ranges explained"),
               ("03", "స్కోర్ ఎలా తయారవుతుంది?", "What shapes your score"), ("04", "క్రెడిట్ రిపోర్ట్ ఎలా చదవాలి", "Reading your credit report"),
               ("05", "ఉచితంగా, సురక్షితంగా చెక్ చేయడం", "Check it free and safely"), ("06", "బ్యాంక్ మీ స్కోర్‌ని ఎలా చూస్తుంది", "How lenders use it"),
               ("07", "మీ హక్కులు & అపోహలు", "Your rights and myths")],
        "plus": ("Plus: 10 golden rules, a score tracker page, a Telugu–English glossary and official sources.",
                 "అదనంగా: 10 బంగారు సూత్రాలు, స్కోర్ ట్రాకర్ పేజీ, తెలుగు–English పదకోశం, అధికారిక సోర్సెస్."),
        "inc": ("Charts, examples, score tracker", "చార్ట్‌లు, ఉదాహరణలు, స్కోర్ ట్రాకర్")},
}
def mb(path): return f'{os.path.getsize(os.path.join(ROOT, path)) / 1048576:.1f} MB'

def both(en, te, tag="span"):
    return f'<{tag} class="t" lang="en">{en}</{tag}><{tag} class="t" lang="te">{te}</{tag}>'
e = html.escape

CI = {
 "customer": '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7"/><path d="M17 4l1.5 1.5L21 3"/>',
 "types": '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
 "docs": '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
 "dsa": '<path d="M3 12l4-4 5 3 5-3 4 4"/><path d="M7 8v6l5 4 5-4V8"/>',
 "bank": '<path d="M3 9l9-5 9 5"/><path d="M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>',
 "so": '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
 "adv": '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
}
def fname(b): return f'{b["slug"]}.html'

def cov(b, eager=False):
    if b["n"] in REL:
        lz = "" if eager else ' loading="lazy"'
        return f'<div class="cov img"><img src="assets/preview/book{b["nn"]}-cover.jpg" alt="Cover: {e(b["title"])}" width="600" height="849"{lz}></div>'
    if b["ready"]:
        lz = "" if eager else ' loading="lazy"'
        return (f'<div class="cov img"><img class="t" lang="te" src="assets/preview/book01-cover.jpg" alt="Cover (Telugu edition): {e(b["title"])}" width="600" height="849"{lz}>'
                f'<img class="t" lang="en" src="assets/preview/book01-en-cover.jpg" alt="Cover (English edition): {e(b["title"])}" width="600" height="850"{lz}></div>')
    return (f'<div class="cov" style="--c:{b["col"]}" role="img" aria-label="Cover: {e(b["title"])}"><span class="ser">HANI Guide Series</span>'
            f'<span class="no">{b["nn"]}</span><span class="ti">{e(b["title"])}</span><span class="ca">{b["cat_te"]}</span></div>')

def price_txt(b):
    return both("Free", "ఉచితం") if b["price"] == 0 else f'₹{b["price"]}'

def status(b):
    return f'<span class="pill now">{both("Available", "అందుబాటులో ఉంది")}</span>' if b["ready"] else f'<span class="pill soon">{both("Coming soon", "త్వరలో")}</span>'

LANGS = '<div class="langs">తెలుగు · English</div>'
LANG_TE = '<div class="langs">తెలుగు</div>'
def card(b):
    return (f'<a class="bk" href="{fname(b)}" data-id="{b["n"]}" data-cat="{b["cat"]}" data-aud="{" ".join(b["aud"])}" data-free="{1 if b["price"] == 0 else 0}" data-ready="{1 if b["ready"] else 0}" '
            f'data-q="{e((b["title"] + " " + b["en"] + " " + b["te"] + " " + b["cat_en"] + " " + b["cat_te"]).lower())}">'
            f'{cov(b)}<b>{e(b["title"])}</b>{(LANGS if b["n"] == 1 else LANG_TE) if b["ready"] else ""}<div class="meta"><span class="pr{" free" if b["price"] == 0 else ""}">{price_txt(b)}</span>{status(b)}</div></a>')

def shell(fn, title_en, title_te, desc, body, script="", ld=None, h1=None, crumb=None, og_img="https://haniloans.in/og-image.jpg", robots="index,follow", extra_js=""):
    canon = SITE + ("" if fn == "index.html" else fn)
    hero = ""
    if h1:
        cr = f'<div class="crumb"><a href="index.html">{both("All books", "అన్ని బుక్స్")}</a> › {crumb}</div>' if crumb else ""
        hero = f'<section class="hero"><div class="wrap">{cr}<h1>{h1[0]}</h1><p>{h1[1]}</p></div></section>'
    lds = "".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>' for x in (ld or []))
    doc = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title_en)}</title><meta name="t-en" content="{e(title_en)}"><meta name="t-te" content="{e(title_te)}">
<meta name="description" content="{e(desc)}"><link rel="canonical" href="{canon}"><meta name="robots" content="{robots}">
<meta property="og:title" content="{e(title_en)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{canon}"><meta property="og:type" content="website"><meta property="og:image" content="{og_img}">
<meta name="theme-color" content="#0B2A5B"><link rel="icon" href="assets/favicon.png"><link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600..700&family=Hind+Guntur:wght@400;500;600;700&family=Noto+Sans+Telugu:wght@400;600;700&family=Noto+Serif+Telugu:wght@600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/style.css">{lds}
</head><body>
<header id="top"></header>
{hero}<main>{body}</main>
<footer id="foot"></footer>
<script src="assets/config.js"></script>
<script src="assets/store.js"></script>
<script src="assets/account.js"></script>
{extra_js}{f"<script>{script}</script>" if script else ""}
</body></html>"""
    open(os.path.join(ROOT, fn), "w").write(doc)

def faq_html(items):
    out = "".join(f'<details class="t" lang="en"><summary>{q}</summary><p>{a}</p></details><details class="t" lang="te"><summary>{qt}</summary><p>{at}</p></details>' for q, a, qt, at in items)
    return f'<section class="wrap sec faq"><h2>{both("Frequently asked questions", "తరచుగా అడిగే ప్రశ్నలు")}</h2>{out}</section>'

ORG = {"@type": "Organization", "name": "HANI Consultancy Services", "url": "https://haniloans.in/"}

# ============================ CATALOGUE ============================
b1 = BY[1]
ready_n = sum(1 for b in B if b["ready"])
from collections import Counter as _C
_cc = _C(b["cat"] for b in B)
chips = f'<button class="chip on" type="button" data-c="all">{both("All", "అన్నీ")}<span class="n">{len(B)}</span></button>' + "".join(
    f'<button class="chip" type="button" data-c="{c[0]}">{both(c[1], c[2])}<span class="n">{_cc[c[0]]}</span></button>' for c in CATS.values())
aud_opts = f'<option value="all" data-en="Everyone" data-te="అందరూ">Everyone</option>' + "".join(
    f'<option value="{a[0]}" data-en="{a[1]}" data-te="{a[2]}">{a[1]}</option>' for a in AUD.values())
cat_body = f'''
<section class="home-hero"><div class="wrap">
 <div>
  <h1>{both("Loan guides in Telugu, from people who arrange loans every day", "రోజూ లోన్లు చేయించే వాళ్ళు రాసిన తెలుగు లోన్ గైడ్‌లు")}</h1>
  <p class="lede">{both("Plain-language e-books on EMI, CIBIL, documents, charges and your rights — for borrowers, DSAs, sales officers, bank managers and advisors.", "EMI, CIBIL, డాక్యుమెంట్లు, చార్జీలు, మీ హక్కులు — కస్టమర్లు, DSA లు, సేల్స్ ఆఫీసర్లు, బ్యాంక్ మేనేజర్లు, అడ్వైజర్ల కోసం సులభమైన తెలుగు ఈ-బుక్స్.")}</p>
  <form class="hsearch" id="hsearch" role="search"><input id="hq" type="search" aria-label="Search books" placeholder="CIBIL, home loan, DSA…"><button type="submit">{both("Search", "వెతకండి")}</button></form>
  <p class="trust">{both("From <b>HANI Consultancy Services</b>, Bobbili — over 5 years of arranging loans, 1000+ customers.", "<b>HANI Consultancy Services</b>, బొబ్బిలి — 5 ఏళ్లకు పైగా అనుభవం, 1000+ కస్టమర్లకు లోన్లు.")}</p>
 </div>
 <div class="hbook">
  <div class="bcov">{cov(b1, True)}<span class="ribbon">{both("FREE", "ఉచితం")}</span></div>
  <div>
   <p class="k">{both("Book 01 · free to read", "బుక్ 01 · ఉచితం")}</p>
   <h2>{both("Loan Basics", "లోన్ బేసిక్స్")}</h2>
   <p>{both("45 pages on loans, EMI, CIBIL, documents and charges. In Telugu and English.", "లోన్, EMI, CIBIL, డాక్యుమెంట్లు, చార్జీలు — 45 పేజీలు. తెలుగు, ఇంగ్లీష్ రెండిట్లో.")}</p>
   <div class="gbtn"><a class="btn btn-gold" href="{PDF}" download>{both("Telugu PDF", "తెలుగు PDF")}</a><a class="btn btn-gold" href="{PDF_EN}" download>English PDF</a><a class="btn btn-ghost" href="{fname(b1)}">{both("See inside", "లోపల చూడండి")}</a></div>
  </div>
 </div>
</div></section>
<section class="wrap sec" id="books">
 <div class="shelf-head"><div><h2>{both("The HANI Guide Series", "HANI గైడ్ సిరీస్")}</h2>
 <p>{both(f"{len(B)} guides planned. {ready_n} {'is' if ready_n == 1 else 'are'} ready now and the rest come out one by one — open any book and tap “Notify me”.", f"{len(B)} గైడ్‌లు ప్లాన్ చేశాం. ఇప్పుడు {ready_n} సిద్ధంగా {'ఉంది' if ready_n == 1 else 'ఉన్నాయి'}, మిగతావి ఒక్కొక్కటిగా వస్తాయి — ఏ బుక్ అయినా ఓపెన్ చేసి “నాకు తెలియజేయండి” నొక్కండి.")}</p></div></div>
 <div class="filters">
  <div class="tabs" id="cats" role="group" aria-label="Categories">{chips}</div>
  <div class="ftools"><input class="search" id="q" type="search" placeholder="Search books" aria-label="Search books">
   <select class="sel" id="aud" aria-label="Who is it for">{aud_opts}</select>
   <button class="tgl" type="button" id="free" aria-pressed="false">{both("Free only", "ఉచితవి మాత్రమే")}</button>
   <div class="count" id="count" aria-live="polite"></div></div>
 </div>
 <div class="bgrid" id="grid">{"".join(card(b) for b in B)}</div>
 <p id="none" style="display:none;color:#5B6576">{both("No books match. Try another word or clear the filters.", "ఏ బుక్ సరిపోలలేదు. వేరే పదం ప్రయత్నించండి లేదా ఫిల్టర్లు తీసేయండి.")}</p>
</section>
<section class="wrap sec"><div class="promise">
 <div><h3>{both("Written for Telugu readers", "తెలుగు పాఠకుల కోసం")}</h3><p>{both("Simple Telugu, real rupee examples, and the English terms banks actually use.", "సులభమైన తెలుగు, నిజమైన రూపాయి ఉదాహరణలు, బ్యాంకులు వాడే ఇంగ్లీష్ పదాలతో.")}</p></div>
 <div><h3>{both("Checked against official rules", "అధికారిక నియమాలతో సరిచూసినవి")}</h3><p>{both("Facts are checked against RBI and government sources, with a sources page in every book.", "విషయాలు RBI, ప్రభుత్వ వెబ్‌సైట్లతో సరిచూస్తాం; ప్రతి బుక్‌లో సోర్సెస్ పేజీ ఉంటుంది.")}</p></div>
 <div><h3>{both("Charts and worksheets", "చార్ట్‌లు, వర్క్‌షీట్లు")}</h3><p>{both("Step diagrams, checklists and fill-in worksheets you can use at the bank.", "స్టెప్ డయాగ్రామ్‌లు, చెక్‌లిస్ట్‌లు, బ్యాంకులో వాడుకునే వర్క్‌షీట్లు.")}</p></div>
</div></section>
{faq_html([
 ("Are the books in Telugu?", "Yes. All books are written in simple Telugu, with the English banking terms you will hear at the bank. Book 01 also has an English edition, and more English editions will follow.", "బుక్స్ తెలుగులో ఉంటాయా?", "అవును. అన్ని బుక్స్ సులభమైన తెలుగులో, బ్యాంకులో వినే ఇంగ్లీష్ పదాలతో ఉంటాయి. బుక్ 01 ఇంగ్లీష్‌లో కూడా ఉంది; మిగతా బుక్స్ ఇంగ్లీష్ ఎడిషన్లు తర్వాత వస్తాయి."),
 ("How can I buy a paid book?", "Paid books are not on sale yet. Online payment and instant email delivery will open soon. Tap “Notify me on WhatsApp” on any book and we will tell you when it is released.", "పెయిడ్ బుక్ ఎలా కొనాలి?", "పెయిడ్ బుక్స్ ఇంకా అమ్మకానికి లేవు. ఆన్‌లైన్ పేమెంట్, వెంటనే ఈమెయిల్ డెలివరీ త్వరలో మొదలవుతాయి. ఏ బుక్ మీదైనా “WhatsApp లో తెలియజేయండి” నొక్కండి — విడుదలైనప్పుడు చెబుతాం."),
 ("Can I share the free book?", "Yes — share the link to this page with anyone who is planning a loan.", "ఉచిత బుక్ ఇతరులకు షేర్ చేయవచ్చా?", "చేయవచ్చు — లోన్ తీసుకోవాలనుకునే ఎవరికైనా ఈ పేజీ లింక్ పంపండి."),
 ("Do the prices change?", "Prices shown on coming-soon books are planned launch prices and may change. The price you pay is the one shown at checkout.", "ధరలు మారతాయా?", "త్వరలో వచ్చే బుక్స్ మీద ఉన్నవి ప్లాన్ చేసిన ధరలు, మారవచ్చు. చెక్అవుట్‌లో చూపించే ధరే మీరు కట్టేది."),
])}'''

cat_js = r'''(function(){var q=document.getElementById('q'),aud=document.getElementById('aud'),fr=document.getElementById('free'),cats=document.getElementById('cats'),cnt=document.getElementById('count'),none=document.getElementById('none'),cards=[].slice.call(document.querySelectorAll('#grid .bk')),cat='all',free=false,H=HANI;
function run(){var s=(q.value||'').trim().toLowerCase(),a=aud.value,n=0;cards.forEach(function(c){var ok=(cat==='all'||c.dataset.cat===cat)&&(a==='all'||(' '+c.dataset.aud+' ').indexOf(' '+a+' ')>=0)&&(!free||c.dataset.free==='1')&&(!s||c.dataset.q.indexOf(s)>=0);c.style.display=ok?'':'none';if(ok)n++});
cnt.textContent=H.L('Showing '+n+' of '+cards.length+' books','మొత్తం '+cards.length+' లో '+n+' బుక్స్');none.style.display=n?'none':''}
function lang(){q.placeholder=H.L('Search books','బుక్స్ వెతకండి');var hq=document.getElementById('hq');if(hq)hq.placeholder=H.L('CIBIL, home loan, DSA…','CIBIL, హోమ్ లోన్, DSA…');[].forEach.call(aud.options,function(o){o.textContent=H.lang()==='te'?o.dataset.te:o.dataset.en});run()}
q.addEventListener('input',run);aud.addEventListener('change',run);fr.addEventListener('click',function(){free=!free;fr.classList.toggle('on',free);fr.setAttribute('aria-pressed',free);run()});
var hs=document.getElementById('hsearch');if(hs)hs.addEventListener('submit',function(e){e.preventDefault();q.value=document.getElementById('hq').value;run();document.getElementById('books').scrollIntoView({behavior:'smooth'})});
cats.addEventListener('click',function(ev){var b=ev.target.closest('.chip');if(!b)return;cat=b.dataset.c;[].forEach.call(cats.children,function(x){x.classList.toggle('on',x===b)});run()});
document.addEventListener('hani:lang',lang);lang();})();'''

shell("index.html", "HANI Guide Series – Telugu Loan E-books for Borrowers, DSAs & Bankers | HANI Loans",
      "HANI గైడ్ సిరీస్ – తెలుగు లోన్ ఈ-బుక్స్ | HANI Loans",
      "Practical Telugu e-books on loans: CIBIL, EMI, home loans, documents, DSA business, credit appraisal and more. Book 01 Loan Basics is free to download.",
      cat_body, cat_js,
      ld=[{"@context": "https://schema.org", "@type": "CollectionPage", "name": "HANI Guide Series", "url": SITE, "inLanguage": "te", "publisher": ORG}])

# ============================ BOOK PAGES ============================
CH = [('01', 'లోన్ అంటే ఏమిటి?', 'What is a Loan'), ('02', 'లోన్ రకాలు — ఏది ఎప్పుడు?', 'Types of Loans'), ('03', 'వడ్డీ ఎలా లెక్కిస్తారు?', 'How Interest Works'), ('04', 'EMI పూర్తి అర్థం', 'Understanding EMI'), ('05', 'బ్యాంక్ మీకు ఎంత ఇస్తుంది?', 'Loan Eligibility'), ('06', 'CIBIL స్కోర్ బేసిక్స్', 'Credit Score Basics'), ('07', 'డాక్యుమెంట్లు — పూర్తి చెక్‌లిస్ట్', 'Documents'), ('08', 'లోన్ ప్రాసెస్ స్టెప్ బై స్టెప్', 'The Loan Journey'), ('09', 'చార్జీలు, KFS & APR', 'Charges, KFS & APR'), ('10', 'మీ హక్కులు & మోసాల నుంచి రక్షణ', 'Your Rights & Safety')]
PV_EN = [("p01", "Cover"), ("p07", "Chapter 1: What is a loan?"), ("p13", "Flat rate vs reducing balance"), ("p17", "EMI explained"), ("p34", "KFS & APR"), ("p39", "10 golden rules")]
PV = [("p01", "Cover", "కవర్"), ("p04", "Contents", "విషయ సూచిక"), ("p13", "How interest works", "వడ్డీ ఎలా పనిచేస్తుంది"), ("p17", "EMI explained", "EMI వివరణ"), ("p24", "CIBIL score basics", "CIBIL స్కోర్ బేసిక్స్"), ("p39", "10 golden rules", "10 బంగారు సూత్రాలు")]

for b in B:
    fn = fname(b)
    url = SITE + fn
    aud_chips = "".join(f'<span>{both(en, te)}</span>' for en, te in zip(b["aud_en"], b["aud_te"]))
    share = "https://wa.me/?text=" + quote(f'{b["title"]} – HANI Guide Series (Telugu): {url}')
    if b["n"] in REL:
        R = REL[b["n"]]
        order = quote(f'Hi HANI Loans, I want to buy Book {b["nn"]} "{b["title"]}" (Telugu PDF, ₹{b["price"]}).\nName: \nTown: ')
        buy = (f'<div class="gbtn"><a class="btn btn-gold" href="{WA}{order}" target="_blank" rel="noopener">{both(f"Buy on WhatsApp · ₹{b['price']}", f"WhatsApp లో కొనండి · ₹{b['price']}")}</a>'
               f'<a class="btn btn-wa" href="{share}" target="_blank" rel="noopener">{both("Share on WhatsApp", "WhatsApp లో షేర్")}</a></div>'
               f'<ol class="howbuy" style="font-size:14px;color:#33405A;margin:12px 0 0;padding-left:20px;line-height:1.6">'
               f'<li>{both("Tap the button and send the WhatsApp message.", "పై బటన్ నొక్కి WhatsApp మెసేజ్ పంపండి.")}</li>'
               f'<li>{both("We reply with UPI payment details.", "మేము UPI పేమెంట్ వివరాలు పంపుతాం.")}</li>'
               f'<li>{both("Once the payment reaches us, we send the PDF to your WhatsApp.", "పేమెంట్ మాకు అందాక PDF ని మీ WhatsApp కి పంపుతాం.")}</li></ol>'
               f'<p style="font-size:13.5px;color:#5B6576;margin:10px 0 0">{both("Pay only after chatting with our official number +91 83280 24726. See our <a href=\"https://haniloans.in/refund.html\">refund & delivery policy</a>.", "మా అధికారిక నంబర్ +91 83280 24726 తో మాట్లాడిన తర్వాతే పేమెంట్ చేయండి. మా <a href=\"https://haniloans.in/refund.html\">రీఫండ్ & డెలివరీ పాలసీ</a> చూడండి.")}</p>')
        specs = [(("Language", "భాష"), ("Telugu", "తెలుగు")), (("Pages", "పేజీలు"), (f'{R["pages"]} · A4 PDF', f'{R["pages"]} · A4 PDF')),
                 (("Chapters", "అధ్యాయాలు"), (str(R["chapters"]), str(R["chapters"]))), (("Includes", "ఇందులో"), R["inc"]),
                 (("Updated", "అప్‌డేట్"), ("Dec 2026", "డిసెంబర్ 2026")), (("Useful for", "ఎవరికి"), (", ".join(b["aud_en"]), ", ".join(b["aud_te"])))]
        bprice = (f'<div class="bprice"><span class="amt">₹{b["price"]}</span>'
                  f'<span class="pnote">{both("One-time payment<br>PDF sent on WhatsApp", "ఒకేసారి చెల్లింపు<br>PDF WhatsApp లో వస్తుంది")}</span></div>')
        extra = (f'<section class="wrap sec"><h2>{both("Look inside", "లోపల చూడండి")}</h2>'
                 f'<div class="gal" tabindex="0" aria-label="Sample pages">' +
                 "".join(f'<figure><img src="assets/preview/book{b["nn"]}-{p}.jpg" data-full="assets/preview/book{b["nn"]}-{p}-hd.jpg" alt="Sample page: {en}" width="827" height="1170" loading="lazy" tabindex="0" role="button"><figcaption>{both(en, te)}</figcaption></figure>' for p, en, te in R["pv"]) +
                 f'</div><p style="color:#5B6576;font-size:14px;margin-top:8px">{both("Tap a page to open it full screen. The book is in Telugu.", "పేజీ మీద నొక్కితే ఫుల్ స్క్రీన్‌లో ఓపెన్ అవుతుంది. బుక్ తెలుగులో ఉంది.")}</p></section>'
                 f'<section class="wrap sec"><h2>{both("What you will learn", "మీరు ఏం నేర్చుకుంటారు")}</h2><div class="chap">' +
                 "".join(f'<div><b>{n}</b><span>{both(en, te)}</span></div>' for n, te, en in R["ch"]) +
                 f'</div><p style="color:#5B6576;font-size:14px">{both(*R["plus"])}</p></section>')
        rv_text = quote(f'Review – Book {b["nn"]}: {b["title"]}\nRating (1 to 5): \nWhat helped you most: \nYour name & town: ')
        rev_action = (f'<p style="margin:0 0 6px">{both("Have you read this book? Your honest review helps other readers.", "ఈ బుక్ చదివారా? మీ నిజాయితీ రివ్యూ ఇతరులకు ఉపయోగపడుతుంది.")}</p>'
                      f'<a class="btn btn-wa" href="{WA}{rv_text}" target="_blank" rel="noopener">{both("Send your review on WhatsApp", "WhatsApp లో రివ్యూ పంపండి")}</a>')
    elif b["ready"]:
        buy = (f'<div class="gbtn"><a class="btn btn-gold" href="{PDF}" download>{both("Telugu PDF", "తెలుగు PDF")}<small class="sz">{mb(PDF)}</small></a>'
               f'<a class="btn btn-navy" href="{PDF_EN}" download>English PDF<small class="sz">{mb(PDF_EN)}</small></a></div>'
               f'<div class="gbtn" style="margin-top:10px"><a class="btn btn-wa" href="{share}" target="_blank" rel="noopener">{both("Share on WhatsApp", "WhatsApp లో షేర్")}</a></div>'
               f'<p style="font-size:13.5px;color:#5B6576;margin:10px 0 0">{both("Same book in two languages — download either or both. Opens on any phone with a PDF reader.", "ఒకే బుక్ రెండు భాషల్లో — ఏదైనా లేదా రెండూ డౌన్‌లోడ్ చేసుకోండి. PDF రీడర్ ఉన్న ఏ ఫోన్‌లోనైనా ఓపెన్ అవుతుంది.")}</p>')
        specs = [(("Language", "భాష"), ("Telugu + English", "తెలుగు + English")), (("Pages", "పేజీలు"), ("45 · A4 PDF", "45 · A4 PDF")),
                 (("Chapters", "అధ్యాయాలు"), ("10", "10")), (("Includes", "ఇందులో"), ("Charts & worksheets", "చార్ట్‌లు, వర్క్‌షీట్లు")),
                 (("Updated", "అప్‌డేట్"), ("Dec 2026", "డిసెంబర్ 2026")), (("Useful for", "ఎవరికి"), (", ".join(b["aud_en"]), ", ".join(b["aud_te"])))]
        bprice = (f'<div class="bprice free"><span class="amt">{both("FREE", "ఉచితం")}</span>'
                  f'<span class="pnote">{both("Telugu + English PDF<br>No sign-up needed", "తెలుగు + English PDF<br>సైన్-అప్ అవసరం లేదు")}</span></div>')
        extra = (f'<section class="wrap sec"><h2>{both("Look inside — English edition", "లోపల చూడండి — తెలుగు ఎడిషన్")}</h2>'
                 f'<div class="gal t" lang="te" tabindex="0" aria-label="Sample pages (Telugu)">' +
                 "".join(f'<figure><img src="assets/preview/book01-{p}.jpg" data-full="assets/preview/book01-{p}-hd.jpg" alt="Sample page (Telugu): {en}" width="827" height="1170" loading="lazy" tabindex="0" role="button"><figcaption>{te}</figcaption></figure>' for p, en, te in PV) +
                 f'</div><div class="gal t" lang="en" tabindex="0" aria-label="Sample pages (English)">' +
                 "".join(f'<figure><img src="assets/preview/book01-en-{p}.jpg" data-full="assets/preview/book01-en-{p}-hd.jpg" alt="Sample page (English): {en}" width="827" height="1170" loading="lazy" tabindex="0" role="button"><figcaption>{en}</figcaption></figure>' for p, en in PV_EN) +
                 f'</div><p style="color:#5B6576;font-size:14px;margin-top:8px">{both("Tap a page to open it full screen. Switch the site language (top right) to see the Telugu pages.", "పేజీ మీద నొక్కితే ఫుల్ స్క్రీన్‌లో ఓపెన్ అవుతుంది. ఇంగ్లీష్ పేజీలు చూడటానికి పైన కుడివైపు భాష మార్చండి.")}</p></section><section class="wrap sec"><h2>{both("What you will learn", "మీరు ఏం నేర్చుకుంటారు")}</h2><div class="chap">' +
                 "".join(f'<div><b>{n}</b><span>{both(en, te)}</span></div>' for n, te, en in CH) +
                 f'</div><p style="color:#5B6576;font-size:14px">{both("Plus: 10 golden rules, a pre-loan checklist, a 42-term glossary and official sources.", "అదనంగా: 10 బంగారు సూత్రాలు, లోన్ ముందు చెక్‌లిస్ట్, 42 పదాల గ్లాసరీ, అధికారిక సోర్సెస్.")}</p></section>')
        rv_text = quote(f'Review – Book {b["nn"]}: {b["title"]}\nRating (1 to 5): \nWhat helped you most: \nYour name & town: ')
        rev_action = (f'<p style="margin:0 0 6px">{both("Have you read this book? Your honest review helps other readers.", "ఈ బుక్ చదివారా? మీ నిజాయితీ రివ్యూ ఇతరులకు ఉపయోగపడుతుంది.")}</p>'
                      f'<a class="btn btn-wa" href="{WA}{rv_text}" target="_blank" rel="noopener">{both("Send your review on WhatsApp", "WhatsApp లో రివ్యూ పంపండి")}</a>')
    else:
        nt = quote(f'Hi HANI Loans, please tell me when Book {b["nn"]} "{b["title"]}" is released.')
        pr = both("Free", "ఉచితం") if b["price"] == 0 else f'₹{b["price"]}'
        bprice = (f'<div class="bprice{" free" if b["price"] == 0 else ""}"><span class="amt">{pr}</span>'
                  f'<span class="pnote">{both("Planned price<br>may change at launch", "ప్లాన్ చేసిన ధర<br>విడుదల సమయంలో మారవచ్చు")}</span></div>')
        buy = (f'<div class="gbtn"><a class="btn btn-gold" href="{WA}{nt}" target="_blank" rel="noopener">{both("Notify me on WhatsApp", "WhatsApp లో నాకు తెలియజేయండి")}</a>'
               f'<a class="btn btn-out" href="{fname(b1)}">{both("Read Book 01 free", "బుక్ 01 ఉచితంగా చదవండి")}</a></div>')
        specs = [(("Language", "భాష"), ("Telugu", "తెలుగు")), (("Format", "ఫార్మాట్"), ("PDF e-book", "PDF ఈ-బుక్")),
                 (("Series", "సిరీస్"), (f'Book {b["nn"]} of 100', f'100 లో బుక్ {b["nn"]}')), (("Includes", "ఇందులో"), ("Charts, examples, checklists", "చార్ట్‌లు, ఉదాహరణలు, చెక్‌లిస్ట్‌లు")),
                 (("Status", "స్థితి"), ("Coming soon", "త్వరలో")), (("Useful for", "ఎవరికి"), (", ".join(b["aud_en"]), ", ".join(b["aud_te"])))]
        extra = ""
        rev_action = f'<p style="margin:0">{both("Reviews open once this book is released. Only readers who have the book can review it.", "బుక్ విడుదలయ్యాక రివ్యూలు మొదలవుతాయి. బుక్ ఉన్న పాఠకులు మాత్రమే రివ్యూ ఇవ్వగలరు.")}</p>'
    rel = [x for x in B if x["cat"] == b["cat"] and x["n"] != b["n"]]
    rel = sorted(rel, key=lambda x: abs(x["n"] - b["n"]))[:4]
    body = f'''
<section class="hero"><div class="wrap" style="padding-bottom:58px;padding-top:18px"><div class="crumb"><a href="index.html">{both("All books", "అన్ని బుక్స్")}</a> › {both(b["cat_en"], b["cat_te"])}</div></div></section>
<section class="wrap lift"><div class="card bhead">
 <div class="bcov">{cov(b, True)}{f'<span class="ribbon">{both("FREE", "ఉచితం")}</span>' if b["price"] == 0 else ""}</div>
 <div class="binfo">
  {status(b)}
  <h1 class="btitle">{e(b["title"])}</h1>
  <div class="bsub">{both(f'HANI Guide Series · Book {b["nn"]} · {b["cat_en"]}', f'HANI గైడ్ సిరీస్ · బుక్ {b["nn"]} · {b["cat_te"]}')}</div>
  <p class="bdesc">{both(e(b["en"]), b["te"])}</p>
  {bprice}
 </div>
 <div class="bmore">
  <dl class="spec">{"".join(f'<div><dt>{both(*k)}</dt><dd>{both(*v)}</dd></div>' for k, v in specs)}</dl>
  <div id="buybox" data-book="{b["n"]}">{buy}</div><div id="buy-msg" aria-live="polite"></div>
 </div>
</div></section>
{extra}
<section class="wrap sec" id="listen" hidden><h2>{both("Listen: audiobook", "వినండి: ఆడియోబుక్")}</h2><div class="card" id="listen-box"></div></section>
<section class="wrap sec" id="reviews"><h2>{both("Reader reviews", "పాఠకుల రివ్యూలు")}</h2><div class="card rev">
 <div id="rv-sum"><div class="big">–</div><div class="stars" aria-hidden="true">★★★★★</div><div style="color:#5B6576;font-size:14px">{both("No reviews yet", "ఇంకా రివ్యూలు లేవు")}</div></div>
 <div><div id="rv-action">{rev_action}</div><p style="font-size:13.5px;color:#5B6576;margin:12px 0 0">{both("We publish only genuine reviews from real readers — never paid or invented ones. Reviews may be edited only for length or personal details.", "నిజమైన పాఠకుల నిజమైన రివ్యూలు మాత్రమే చూపిస్తాం — డబ్బులిచ్చి రాయించినవి, కల్పించినవి ఎప్పుడూ కాదు. పొడవు లేదా వ్యక్తిగత వివరాల కోసం మాత్రమే సవరించవచ్చు.")}</p></div>
</div><div id="rv-list"></div></section>
<section class="wrap sec"><h2>{both("More in " + b["cat_en"], b["cat_te"] + " — మరిన్ని బుక్స్")}</h2><div class="bgrid">{"".join(card(x) for x in rel)}</div></section>
<section class="wrap sec"><div class="cta"><div>{both("<h3>Planning a loan? Talk to HANI Loans.</h3><p>Free eligibility check for home, LAP, business and personal loans. We never ask for an advance fee.</p>", "<h3>లోన్ ప్లాన్ చేస్తున్నారా? HANI Loans తో మాట్లాడండి.</h3><p>హోమ్, LAP, బిజినెస్, పర్సనల్ లోన్లకు ఉచిత అర్హత చెక్. ముందస్తు ఫీజు ఎప్పుడూ అడగము.</p>", "div")}</div>
<div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-gold" href="https://haniloans.in/#eligibility">{both("Check eligibility", "అర్హత చెక్ చేయండి")}</a><a class="btn btn-out" style="color:#fff;border-color:#fff" href="https://tools.haniloans.in/">{both("Free loan tools", "ఉచిత లోన్ టూల్స్")}</a></div></div></section>'''
    ld = {"@context": "https://schema.org", "@type": "Book", "name": b["title"], "url": url, "inLanguage": (["te", "en"] if b["ready"] else "te"), "bookFormat": "https://schema.org/EBook",
          "description": b["en"], "author": ORG, "publisher": ORG, "isPartOf": {"@type": "BookSeries", "name": "HANI Guide Series"}, "position": b["n"]}
    if b["n"] in REL:
        ld.update({"inLanguage": "te", "numberOfPages": REL[b["n"]]["pages"], "image": SITE + f'assets/preview/book{b["nn"]}-cover.jpg',
                   "offers": {"@type": "Offer", "price": str(b["price"]), "priceCurrency": "INR", "availability": "https://schema.org/InStock", "url": url}})
    elif b["ready"]:
        ld.update({"numberOfPages": 45, "image": SITE + "assets/preview/book01-cover.jpg",
                   "offers": {"@type": "Offer", "price": "0", "priceCurrency": "INR", "availability": "https://schema.org/InStock", "url": url}})
    crumb_ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "All books", "item": SITE}, {"@type": "ListItem", "position": 2, "name": b["title"], "item": url}]}
    desc = f'{b["en"]} Telugu e-book from the HANI Guide Series (Book {b["nn"]}).' + (" Free download in Telugu and English." if b["n"] == 1 else (f" Telugu PDF, ₹{b['price']}." if b["n"] in REL else ""))
    shell(fn, f'{b["title"]} – Telugu E-book (Book {b["nn"]}) | HANI Loans', f'{b["title"]} – తెలుగు ఈ-బుక్ (బుక్ {b["nn"]}) | HANI Loans', desc, body,
          ld=[ld, crumb_ld], og_img=(SITE + f'assets/preview/book{b["nn"]}-cover.jpg' if b["ready"] else "https://haniloans.in/og-image.jpg"))

# ============================ ACCOUNT / LIBRARY / ADMIN ============================
json.dump([{"n": b["n"], "nn": b["nn"], "title": b["title"], "slug": b["slug"], "col": b["col"], "cat_te": b["cat_te"], "ready": b["ready"],
            "pdf": PDF if (b["ready"] and b["price"] == 0) else None, "pdf_en": PDF_EN if (b["ready"] and b["price"] == 0) else None} for b in B], open(os.path.join(ROOT, "assets/books.json"), "w"), ensure_ascii=False)
shell("account.html", "Sign in | HANI Loans Books", "సైన్ ఇన్ | HANI Loans Books", "Sign in to your HANI Loans Books library.",
      f'<section class="wrap lift"><div class="card"><div class="acform" id="acct-root"><p>{both("Loading…", "లోడ్ అవుతోంది…")}</p></div>'
      f'<p style="font-size:13.5px;color:#5B6576;margin:18px 0 0">{both("No password needed — we e-mail you a one-time code. We use your e-mail only for your library, receipts and book updates. See our <a href=\"https://haniloans.in/privacy.html\">privacy policy</a>.", "పాస్‌వర్డ్ అవసరం లేదు — మీ ఈమెయిల్‌కి ఒకసారి వాడే కోడ్ పంపుతాం. మీ ఈమెయిల్‌ను మీ లైబ్రరీ, రసీదులు, బుక్ అప్‌డేట్ల కోసం మాత్రమే వాడతాం. మా <a href=\"https://haniloans.in/privacy.html\">ప్రైవసీ పాలసీ</a> చూడండి.")}</p></div></section>',
      h1=(both("Sign in", "సైన్ ఇన్"), both("Your books, receipts and reviews in one place.", "మీ బుక్స్, రసీదులు, రివ్యూలు ఒకే చోట.")), robots="noindex,follow")
shell("library.html", "My library | HANI Loans Books", "నా లైబ్రరీ | HANI Loans Books", "Your HANI Loans Books library.",
      f'<section class="wrap lift"><div class="card"><div id="lib-who" style="font-size:14px;color:#5B6576;margin-bottom:14px"></div><div id="lib-root"><div id="lib-list"><p>{both("Loading…", "లోడ్ అవుతోంది…")}</p></div><div id="lib-free"></div></div></div></section><section class="wrap sec" id="lib-wa"></section>'
      f'<section class="wrap sec"><h2>{both("My purchases", "నా కొనుగోళ్లు")}</h2><div id="lib-orders" class="scroll" style="max-height:none;border:0"></div>'
      f'<p style="font-size:13.5px;color:#5B6576">{both("Each download is stamped with your e-mail. Problems with a payment or a download? WhatsApp +91 83280 24726 with your order number.", "ప్రతి డౌన్‌లోడ్‌పై మీ ఈమెయిల్ ఉంటుంది. పేమెంట్ లేదా డౌన్‌లోడ్ సమస్య ఉంటే ఆర్డర్ నంబర్‌తో +91 83280 24726 కి WhatsApp చేయండి.")}</p></section>',
      h1=(both("My library", "నా లైబ్రరీ"), both("Download your books any time, on any device.", "మీ బుక్స్ ఎప్పుడైనా, ఏ ఫోన్‌లోనైనా డౌన్‌లోడ్ చేసుకోండి.")), robots="noindex,nofollow")
shell("admin.html", "Admin | HANI Loans Books", "అడ్మిన్ | HANI Loans Books", "HANI team page.",
      f'<section class="wrap lift"><div class="card" id="admin-root"><p>{both("Loading…", "లోడ్ అవుతోంది…")}</p></div></section>',
      h1=(both("HANI team page", "HANI టీమ్ పేజీ"), both("Orders, reviews and books.", "ఆర్డర్లు, రివ్యూలు, బుక్స్.")), robots="noindex,nofollow")

shell("listen.html", "Audiobook | HANI Loans Books", "ఆడియోబుక్ | HANI Loans Books", "Listen to HANI Guide Series audiobooks in Telugu.",
      f'<section class="wrap lift"><div id="listen-root"><div class="card"><p>{both("Loading…", "లోడ్ అవుతోంది…")}</p></div></div></section>',
      h1=(both("Audiobook", "ఆడియోబుక్"), both("Listen in Telugu — on the bus, at the shop, anywhere. Your place is remembered.", "తెలుగులో వినండి — బస్సులో, షాప్‌లో, ఎక్కడైనా. ఆపిన చోటు గుర్తుంటుంది.")), robots="noindex,follow",
      extra_js='<script src="assets/listen.js"></script>\n')

# ============================ 404 / sitemap / robots ============================
shell("404.html", "Page not found | HANI Loans Books", "పేజీ దొరకలేదు | HANI Loans Books", "Page not found.",
      f'<section class="wrap lift"><div class="card"><a class="btn btn-navy" href="index.html">{both("See all books", "అన్ని బుక్స్ చూడండి")}</a></div></section>',
      h1=(both("Page not found", "పేజీ దొరకలేదు"), both("The page you are looking for is not here.", "మీరు వెతుకుతున్న పేజీ ఇక్కడ లేదు.")))
urls = [""] + [fname(b) for b in B]
open(os.path.join(ROOT, "sitemap.xml"), "w").write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    "".join(f"  <url><loc>{SITE}{u}</loc><lastmod>2026-12-27</lastmod></url>\n" for u in urls) + "</urlset>\n")
open(os.path.join(ROOT, "robots.txt"), "w").write(f"User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /library.html\nSitemap: {SITE}sitemap.xml\n")
print("built", len(B), "books")
