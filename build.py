"""Builds the static site: data/apps.json + src/ -> site/.  Run: python build.py"""
import hashlib, html, json, re
from pathlib import Path

BASE = "https://sajjad-majdi.github.io/store/"
NAME = "Sajjad Store"
ROOT = Path(__file__).resolve().parent
SRC, OUT = ROOT / "src", ROOT / "site"

DATA = json.loads((ROOT / "data/apps.json").read_text("utf-8"))
STR = json.loads((SRC / "strings.json").read_text("utf-8"))
APPS = [a for a in DATA["apps"] if not a.get("hidden")]
WORKER = "https://sajjad-store.ource--ode.workers.dev"
STORE = WORKER + "/get/"
BY_ID = {a["id"]: a for a in APPS}
GROUPS = [g for g in DATA["groups"] if any(a["group"] == g["id"] for a in APPS)]
VER = hashlib.sha256((SRC / "store.css").read_bytes() + (SRC / "store.js").read_bytes()).hexdigest()[:8]
SYSTEMS = ("android", "windows")

FA = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")
MONTHS = "فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند".split()
EN_MONTHS = "January February March April May June July August September October November December".split()


def esc(s):
    return html.escape(str(s), quote=True)


def fa_digits(s):
    # Digits glued to Latin letters (MP4, x64, SHA-256) stay Latin.
    return re.sub(r"(?<![A-Za-z0-9])(?<![A-Za-z]-)\d+(?![A-Za-z0-9])", lambda m: m[0].translate(FA), s)


def loc(s, lang):
    return fa_digits(s) if lang == "fa" else s


def jalali(y, m, d):
    g = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
    y2 = y + 1 if m > 2 else y
    days = 355666 + 365 * y + (y2 + 3) // 4 - (y2 + 99) // 100 + (y2 + 399) // 400 + d + g[m - 1]
    jy = -1595 + 33 * (days // 12053)
    days %= 12053
    jy += 4 * (days // 1461)
    days %= 1461
    if days > 365:
        jy += (days - 1) // 365
        days = (days - 1) % 365
    if days < 186:
        return jy, 1 + days // 31, 1 + days % 31
    return jy, 7 + (days - 186) // 30, 1 + (days - 186) % 30


def date(iso, lang):
    y, m, d = map(int, iso.split("-"))
    if lang == "en":
        return f"{d} {EN_MONTHS[m - 1]} {y}"
    y, m, d = jalali(y, m, d)
    return f"{d} {MONTHS[m - 1]} {y}".translate(FA)


def size(n, lang):
    unit, v = ("mb", n / 1048576) if n >= 1048576 else ("kb", n / 1024)
    s = f"{v:.0f}" if v >= 10 or unit == "kb" else f"{v:.1f}"
    if lang == "fa":
        s = s.replace(".", "٫").translate(FA)
    return f"{s} {STR[unit][lang]}"


def shade(hexa, f):
    c = [int(hexa[i:i + 2], 16) for i in (1, 3, 5)]
    c = [round(x * (1 + f)) if f < 0 else round(x + (255 - x) * f) for x in c]
    return "#%02x%02x%02x" % tuple(c)


ICON = {
    "search": '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    "x": '<path d="m6 6 12 12M18 6 6 18"/>',
    "back": '<path d="M5 12h14M12 5l-7 7 7 7"/>',
    "prev": '<path d="m15 5-7 7 7 7"/>',
    "next": '<path d="m9 5 7 7-7 7"/>',
    "down": '<g class="arrow"><path d="M12 3v12M6.5 10 12 15.5 17.5 10"/></g><path d="M4 20h16"/>',
    "check": '<path class="tick" pathLength="1" d="m5 12.5 4.5 4.5L19 7.5"/>',
    "info": '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.2"/>',
    "clock": '<path d="M4 12a8 8 0 1 0 2.6-5.9L4 8.5M4 4v4.5h4.5M12 8v4.4l3 1.8"/>',
    "chev": '<path d="m6 9 6 6 6-6"/>',
    "code": '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>',
    "star": '<path d="m12 2.6 2.9 6 6.6.9-4.8 4.6 1.2 6.6-5.9-3.2-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z"/>',
    "theme": '<g class="sun"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></g><path class="moon" d="M20 14.2A8.3 8.3 0 0 1 9.8 4 8.3 8.3 0 1 0 20 14.2z"/>',
    "android": '<path d="M4 17a8 8 0 0 1 16 0zM7 6.2 8.8 9.6M17 6.2l-1.8 3.4M9 13.6v.1M15 13.6v.1"/>',
    "extension": '<path d="M9.5 4.5a2 2 0 0 1 4 0V6H17a1 1 0 0 1 1 1v3.500h1.500a2 2 0 0 1 0 4H18V18a1 1 0 0 1-1 1h-3.500v-1.500a2 2 0 0 0-4 0V19H6a1 1 0 0 1-1-1v-3.500h1.500a2 2 0 0 0 0-4H5V7a1 1 0 0 1 1-1h3.500z"/>',
    "windows": '<path d="M4 6.4 10.6 5.4v6H4zM13.4 5 20 4v7.4h-6.6zM4 12.9h6.6v6L4 17.9zM13.4 12.9H20V20l-6.6-1z"/>',
}


EMPTY = '<svg viewBox="0 0 160 120" aria-hidden="true"><path class="e1" d="M34 50h92v54a6 6 0 0 1-6 6H40a6 6 0 0 1-6-6z"/><path class="e2 lf" d="M34 50 14 34l44-8 22 24z"/><path class="e2 rf" d="m126 50 20-16-44-8-22 24z"/><path class="e3" d="M68 74h24"/></svg>'


def svg(name, cls=""):
    return f'<svg class="i {cls}" viewBox="0 0 24 24" aria-hidden="true">{ICON[name]}</svg>'


def bdi(s):
    return f"<bdi>{esc(s)}</bdi>"


def box(a, r, extra=""):
    c1, c2 = (a["colors"] + a["colors"])[:2]
    g = [g["id"] for g in DATA["groups"]].index(a["group"]) % 5
    chrome = "<i></i><i></i><i></i>" if a["platform"] == "windows" else "<i></i>"
    return (f'<span class="box {a["platform"]} p{g}" style="--c1:{c1};--c2:{c2};--c3:{shade(c1, -.42)};--c4:{shade(c1, .22)}">'
            f'<span class="side"></span><span class="front"><span class="chrome">{chrome}</span>'
            f'<img src="{r}{esc(a["icon"])}" alt="" width="96" height="96" decoding="async">{extra}</span></span>')


def to_english(r, path):
    """A Persian page sends a visitor on to the same page in English, unless they read Persian, are in Iran or Afghanistan, or chose Persian here."""
    js = r"""(function(n){var c,z;try{c=localStorage.getItem("lang")}catch(e){}if(!c){try{z=Intl.DateTimeFormat().resolvedOptions().timeZone}catch(e){}
c=/^(Asia\/(Tehran|Kabul)|Iran)$/.test(z)||(n.languages||[n.language]).some(function(l){return/^(fa|prs)/i.test(l)})||/bot|crawl|spider|preview|facebookexternal|whatsapp/i.test(n.userAgent)?"fa":"en"}
if(c==="en")location.replace("TO"+location.search+location.hash)})(navigator)"""
    return "<script>" + js.replace("TO", f"{r}en/{path}") + "</script>\n"


def moved(to):
    """The page of an old address."""
    return (f'<!DOCTYPE html>\n<html><head><meta charset="utf-8"><title>{NAME}</title><meta name="robots" content="noindex"><script>location.replace("../{to}/"+location.search+location.hash)</script>'
            f'<noscript><meta http-equiv="refresh" content="0;url=../{to}/"></noscript></head><body></body></html>\n')


def head(lang, r, title, desc, path, image):
    alt = {"fa": BASE + path, "en": BASE + "en/" + path}
    return f'''<!DOCTYPE html>
<html lang="{lang}" dir="{'rtl' if lang == 'fa' else 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
{to_english(r, path) if lang == "fa" else ""}<script>(function(d,n){{var t;try{{t=localStorage.getItem("theme")}}catch(e){{}}d.dataset.theme=t==="dark"||t==="light"?t:matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light";d.classList.add("js","first");var u=n.userAgent;d.dataset.own=/Android/i.test(u)?"android":/Windows/i.test(u)?"windows":"none";d.dataset.lead=/Android|iPhone|iPad|Mobile/i.test(u)||(/Mac/.test(u)&&n.maxTouchPoints>1)?"android":"windows";window.API=/\\.github\\.io$/.test(location.hostname)?"{WORKER}":"";window.rated=fetch(API+"/ratings").then(function(r){{return r.ok?r.json():null}}).catch(function(){{return null}});try{{if({"true" if not path else "false"}&&!localStorage.getItem("rates")){{d.classList.add("wait");setTimeout(function(){{d.classList.remove("wait")}},700)}}}}catch(e){{}}}})(document.documentElement,navigator)</script>
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#c5321f">
<link rel="canonical" href="{alt[lang]}">
<link rel="alternate" hreflang="fa" href="{alt['fa']}">
<link rel="alternate" hreflang="en" href="{alt['en']}">
<link rel="alternate" hreflang="x-default" href="{alt['fa']}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{NAME}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{alt[lang]}">
<meta property="og:image" content="{BASE}{esc(image)}">
<meta property="og:locale" content="{'fa_IR' if lang == 'fa' else 'en_US'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{r}favicon.svg" type="image/svg+xml">
<link rel="preload" href="{r}vazirmatn.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{r}store.css?v={VER}">
<script defer src="{r}store.js?v={VER}"></script>
</head>
'''


def awning(lang, r, home, other, is_home):
    t = lambda k: esc(STR[k][lang])
    letters = "".join(f'<i style="--n:{n}">{c if c != " " else ""}</i>' for n, c in enumerate(NAME))
    tag = "h1" if is_home else "a"
    attr = "" if is_home else f' href="{home}" data-home'
    back = "" if is_home else f'<a class="knob wide" href="{home}" data-home>{svg("back", "flip")}<span>{t("back")}</span></a>'
    ol = "en" if lang == "fa" else "fa"
    return f'''<header class="awning">
<div class="canopy">{back}<span class="gap"></span>
<a class="knob wide" href="{other}" lang="{ol}" hreflang="{ol}" data-lang><span>{t("lang")}</span></a>
<button class="knob" type="button" data-theme-btn aria-label="{t("theme")}" title="{t("theme")}">{svg("theme")}</button></div>
<{tag} class="valance"{attr} aria-label="{NAME}"><span class="fill l"></span><span class="letters" dir="ltr" aria-hidden="true">{letters}</span><span class="fill r"></span></{tag}>
</header>
'''


def card(a, lang, r, n):
    sticker = f'<span class="sticker" aria-hidden="true" hidden>{svg("star")}<b></b></span>'
    return (f'<li class="card" data-id="{a["id"]}" data-g="{a["group"]}" data-s="{a["platform"]}" data-d="{a["date"]}" style="--n:{n}"><a href="{a["id"]}/">'
            f'<span class="stage">{box(a, r, sticker)}</span><span class="label"><strong>{bdi(loc(a["name"][lang], lang))}</strong>'
            f'<span class="line">{esc(loc(a["line"][lang], lang))}</span><time class="when" datetime="{a["date"]}">{date(a["date"], lang)}</time>'
            f'<span class="tag">{svg(a.get("mark") or a["platform"], a.get("mark") or a["platform"])}<span>{esc(STR[a.get("mark") or a["platform"]][lang])}</span><b>{size(a["bytes"], lang)}</b><span class="loads" hidden>{svg("down")}<b aria-hidden="true"></b><span class="sr"></span></span></span><span class="sr rated"></span></span></a></li>')


def home_page(lang):
    r = "" if lang == "fa" else "../"
    t = lambda k: esc(STR[k][lang])
    # "Last updated" over both systems: store.js moves every card in here.
    secs = (f'<section class="shelf newest" aria-labelledby="h-new" hidden><h2 class="sign" id="h-new">{svg("clock")}<span>{t("sec_new")}</span></h2>'
            f'<ul class="row"></ul></section>\n')
    for s in SYSTEMS:
        apps = sorted((a for a in APPS if a["platform"] == s), key=lambda a: [g["id"] for g in DATA["groups"]].index(a["group"]))
        secs += (f'<section class="shelf {s}" data-sys="{s}" aria-labelledby="h-{s}"><h2 class="sign" id="h-{s}">{svg(s, s)}<span>{t("sec_" + s)}</span></h2>'
                 f'<ul class="row">{"".join(card(a, lang, r, n) for n, a in enumerate(apps))}</ul></section>\n')
    seg = "".join(f'<button type="button" aria-pressed="{"true" if v == "all" else "false"}" data-sys-btn="{v}">{svg(v, v) if v != "all" else ""}<span>{t(v)}</span></button>'
                  for v in ("all",) + SYSTEMS)
    chips = "".join(f'<button type="button" aria-pressed="false" data-group-btn="{g["id"]}">{esc(g["name"][lang])}</button>' for g in GROUPS)
    index = [{"id": a["id"], "n": [a["name"]["fa"], a["name"]["en"]], "w": a["words"] + [STR[a["platform"]]["fa"], a["platform"]],
              "l": [a["line"]["fa"], a["line"]["en"]] + [g["name"][x] for g in DATA["groups"] if g["id"] == a["group"] for x in ("fa", "en")],
              "a": a["about"]["fa"] + a["about"]["en"]} for a in APPS]
    ix = json.dumps(index, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    st = json.dumps({k: STR[k][lang] for k in ("count_one", "count_many", "none", "rated", "loads_one", "loads_many")}, ensure_ascii=False).replace("<", "\\u003c")
    return head(lang, r, f'{NAME} | {STR["home_desc"][lang]}', STR["home_desc"][lang], "", "og.jpg") + f'''<body class="home">
{awning(lang, r, "./", "en/" if lang == "fa" else "../", True)}<main>
<div class="counter">
<search class="find" role="search"><label class="field">{svg("search")}<input id="q" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" aria-label="{t("search")}"><span class="ph" aria-hidden="true">{t("search")}</span><kbd aria-hidden="true">/</kbd><button type="button" class="clear" aria-label="{t("clear")}" tabindex="-1">{svg("x")}</button></label></search>
<div class="seg" role="group" aria-label="{t("system")}"><span class="thumb"></span>{seg}</div>
<div class="chips" role="group" aria-label="{t("kind")}"><button type="button" class="sort" aria-pressed="false" data-sort>{svg("clock")}{t("sort_new")}</button><span class="bar"></span>{chips}</div>
</div>
<p class="sr" role="status" aria-live="polite"></p>
<div class="shelves">
{secs}</div>
<div class="empty" hidden>{EMPTY}<p>{t("none")}</p><button type="button" class="btn2" data-reset>{t("show_all")}</button></div>
</main>
<script type="application/json" id="index">{ix}</script>
<script type="application/json" id="str">{st}</script>
</body>
</html>
'''


def extension_steps(r, lang):
    """How an extension gets into the browser, with a small picture for each step."""
    word = lambda x, y, s, more="": f'<text x="{x}" y="{y}" {more}>{s}</text>'
    pic = [
        '<rect class="f" x="8" y="13" width="46" height="34" rx="6"/><path class="w" d="M31 13v20M27 17h8M27 23h8M27 29h8"/><path class="a" d="M70 30h30m-9-8 9 8-9 8"/><path class="g" d="M116 18a5 5 0 0 1 5-5h13l6 6h22a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5h-41a5 5 0 0 1-5-5z"/>',
        '',
        word(8, 36, "Developer mode") + '<rect class="g" x="138" y="19" width="42" height="23" rx="11.500"/><circle class="k" cx="168" cy="30.500" r="8"/>',
        '<rect class="g" x="8" y="13" width="146" height="34" rx="17"/>' + word(81, 35.500, "Load unpacked", 'class="on" text-anchor="middle"') + '<path class="p" d="m142 34 6 20 5-7 8-2z"/>',
        '']
    out = ""
    for n, text in enumerate(STR["help_extension"][lang]):
        show = f'<svg class="step" viewBox="0 0 190 60" aria-hidden="true">{pic[n]}</svg>' if pic[n] else ""
        if n == 1:
            show = (f'<span class="addr"><code dir="ltr">chrome://extensions</code><button type="button" class="btn2" data-copy="chrome://extensions" data-ok="{esc(STR["copied"][lang])}" data-no="{esc(STR["copyfail"][lang])}">'
                    f'<span class="t">{esc(STR["copy"][lang])}</span></button></span>')
        if n == 4:
            show = f'<img class="step" src="{r}shots/better-adobe-connect-chrome-add.webp" width="292" height="128" alt="" loading="lazy">'
        out += f'<li><span class="say">{esc(text)}{show}</span></li>'
    return out


def app_page(a, lang):
    r = "../" if lang == "fa" else "../../"
    home = "../"
    other = f'../en/{a["id"]}/' if lang == "fa" else f'../../{a["id"]}/'
    t = lambda k: esc(STR[k][lang])
    L = lambda s: esc(loc(s, lang))
    s, name = a["platform"], loc(a["name"][lang], lang)
    kind_of = a.get("mark") or s
    ver = a["version"].translate(FA) if lang == "fa" else a["version"]
    twin = BY_ID.get(a.get("twin") or "")
    twin_link = f'<a class="btn2" href="../{twin["id"]}/" data-f>{svg(twin.get("mark") or twin["platform"], twin.get("mark") or twin["platform"])}<span>{t("twin_" + (twin.get("mark") or twin["platform"]))}</span></a>' if twin else ""
    note = f'<p class="note" data-f>{svg("info")}<span>{L(a["note"][lang])}</span></p>' if a.get("note") else ""
    own = f'<p class="keep own" data-f>{svg("info")}<span>{L(a["own"][lang])}</span></p>\n' if a.get("own") else ""  # whose app it is not, right under the button
    keep = f'<p class="keep" data-f>{svg("check")}<span>{t("keep")}</span></p>\n' if a.get("upgrade") else ""
    steps = extension_steps(r, lang) if kind_of == "extension" else "".join(f"<li>{esc(x)}</li>" for x in STR["help_" + s][lang])
    shots = ""
    if a["shots"]:
        items = "".join(f'<li><a href="{r}{esc(p["src"])}" data-shot><img src="{r}{esc(p["src"])}" width="{p["w"]}" height="{p["h"]}" alt="{L(p["alt"][lang])}" loading="lazy" decoding="async"></a></li>' for p in a["shots"])
        kind = "tall" if a["shots"][0]["h"] > a["shots"][0]["w"] else "wide"
        shots = f'''<section class="shots {kind}" data-f aria-labelledby="h-shots"><div class="shothead"><h2 id="h-shots">{t("shots")}</h2><span class="nav" hidden><button type="button" class="round" data-step="-1" aria-label="{t("prev")}">{svg("prev", "flip")}</button><button type="button" class="round" data-step="1" aria-label="{t("next")}">{svg("next", "flip")}</button></span></div>
<ul class="strip" tabindex="0" aria-labelledby="h-shots">{items}</ul></section>'''
    stars = "".join(f'<label style="--i:{n}"><input type="radio" name="stars" value="{n}" class="sr">{svg("star", "bg")}{svg("star", "fg")}<span class="sr">{esc(STR["star_one"][lang] if n == 1 else loc(STR["star_many"][lang].replace("{n}", str(n)), lang))}</span></label>' for n in range(1, 6))
    rate = f'''<fieldset class="rate" data-f hidden><legend class="sr">{t("rate")}</legend>
<p class="ratehead"><span class="ask" aria-hidden="true">{t("rate")}</span><span class="avg" hidden>{svg("star")}<b></b><span class="count"></span><span class="sr rated"></span></span></p>
<div class="stars">{stars}</div>
<p class="mineline" hidden><span class="t" role="status"></span><button type="button" class="undo" data-unrate>{t("undo")}</button></p></fieldset>
'''
    st = json.dumps({k: STR[k][lang] for k in ("star_one", "star_many", "votes_one", "votes_many", "loads_one", "loads_many", "rated", "your_rate", "undo", "rate_fail", "rate_limit", "retry")}, ensure_ascii=False).replace("<", "\\u003c")
    about = "".join(f"<p>{L(x)}</p>" for x in a["about"][lang])
    news = "".join(f"<li>{L(x)}</li>" for x in a["news"][lang])
    news_html = f'<section class="news"><h2>{esc(STR["news"][lang].replace("{v}", ver))}</h2><ul>{news}</ul></section>' if news else ""
    links = (f'<a class="btn2" href="{esc(a["code"])}" rel="noopener">{svg("code")}<span>{t("code")}</span></a>' if a.get("code") else "")
    image = a["shots"][0]["src"] if a["shots"] else a["icon"]
    return head(lang, r, f'{name} | {NAME}', loc(a["line"][lang], lang), a["id"] + "/", image) + f'''<body class="app" data-id="{a["id"]}">
{awning(lang, r, home, other, False)}<main>
<article>
<div class="hero">
<div class="stage big">{box(a, r)}</div>
<div class="pitch"><h1><span class="nm">{bdi(name)}</span></h1>
<p class="lead">{L(a["line"][lang])}</p>
<p class="edition"><span>{t("version")} <bdi dir="ltr">{ver}</bdi></span><time datetime="{a["date"]}">{date(a["date"], lang)}</time><span class="loads" hidden></span></p>
{note}
<div class="have" data-f hidden data-v="{esc(a["version"])}" data-update="{t("update")}"><div class="is-older"><strong>{t("newer")}</strong><p class="vs"><span>{t("yours")} <b><bdi class="mine" dir="ltr"></bdi></b></span>{svg("next", "flip")}<span>{t("ours")} <b><bdi dir="ltr">{ver}</bdi></b></span></p></div><div class="is-latest"><strong>{svg("check")}{t("latest")}</strong></div></div>
<p class="only {s}" data-f>{svg(kind_of, kind_of)}<span>{t("only_" + kind_of)}</span></p>
<a class="get" data-f href="{esc(a["url"])}" download rel="noopener" data-get><span class="ico">{svg("down")}{svg("check")}</span><span class="roll"><span class="a">{t("dl_" + kind_of)}</span><span class="b" aria-hidden="true">{t("started")}</span></span><b>{size(a["bytes"], lang)}</b></a>
<span class="sr" role="status" aria-live="polite" data-said></span>
{own}{keep}{rate}{twin_link}<details class="help" data-f><summary>{t("help")}{svg("chev")}</summary><ol>{steps}</ol></details>
</div>
</div>
{shots}
<div class="under" data-f>
<div class="tell">{news_html}
<section class="about"><h2>{t("about")}</h2>{about}</section>
{f'<div class="links">{links}</div>' if links else ""}</div>
<aside class="receipt"><dl>
<div><dt>{t("size")}</dt><dd>{size(a["bytes"], lang)}</dd></div>
<div><dt>{t("needs")}</dt><dd>{L(a["needs"][lang])}</dd></div></dl>
</aside>
</div>
</article>
</main>
<dialog class="view" aria-label="{t("shots")}"><ul></ul><button type="button" class="round x" aria-label="{t("close")}">{svg("x")}</button><button type="button" class="round p" data-go="-1" aria-label="{t("prev")}">{svg("prev", "flip")}</button><button type="button" class="round n" data-go="1" aria-label="{t("next")}">{svg("next", "flip")}</button></dialog>
<script type="application/json" id="str">{st}</script>
</body>
</html>
'''


def lost_page():
    # Served from any depth on both hosts: the base is /store/ when the address has it, else /.
    t = lambda k: STR[k]
    letters = "".join(f'<i style="--n:{n}">{c if c != " " else ""}</i>' for n, c in enumerate(NAME))
    return f'''<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>{esc(t("lost")["fa"])} | {NAME}</title>
<script>(function(d){{var p=location.pathname,t;document.write('<base href="'+(/^\\/store(\\/|$)/.test(p)?"/store/":"/")+'"><link rel="icon" href="favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="store.css?v={VER}">');try{{t=localStorage.getItem("theme")}}catch(e){{}}d.dataset.theme=t==="dark"||t==="light"?t:matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light";d.classList.add("first");if(/^(\\/store)?\\/en(\\/|$)/.test(p)){{d.lang="en";d.dir="ltr";document.title="{esc(t("lost")["en"])} | {NAME}"}}}})(document.documentElement)</script>
</head>
<body class="lost">
<header class="awning"><div class="canopy"></div><a class="valance" href="./" aria-label="{NAME}"><span class="fill l"></span><span class="letters" dir="ltr" aria-hidden="true">{letters}</span><span class="fill r"></span></a></header>
<main><div class="empty">{EMPTY}<p class="fa">{esc(t("lost")["fa"])}</p><p class="en">{esc(t("lost")["en"])}</p><a class="btn2 fa" href="./">{esc(t("back")["fa"])}</a><a class="btn2 en" href="en/">{esc(t("back")["en"])}</a></div></main>
</body>
</html>
'''


def feed():
    apps = [{"id": k, "platform": a["platform"], "name": a["name"]["en"], "version": a["version"], "date": a["date"],
             "bytes": a["bytes"], "sha256": a["sha256"], "news": a["news"], "get": STORE + a["id"], "page": f'{BASE}{a["id"]}/'} for a in APPS for k in (a["id"], a.get("alias")) if k]    # the old id too: published apps ask with it
    return json.dumps({"store": 1, "apps": apps}, ensure_ascii=False, indent=1)


def main():
    want = {"404.html": lost_page().encode("utf-8"), "apps.json": feed().encode("utf-8")}
    for lang, pre in (("fa", ""), ("en", "en/")):
        want[pre + "index.html"] = home_page(lang).encode("utf-8")
        for a in APPS:
            want[f'{pre}{a["id"]}/index.html'] = app_page(a, lang).encode("utf-8")
            if a.get("alias"):
                want[f'{pre}{a["alias"]}/index.html'] = moved(a["id"]).encode("utf-8")
    for f in ("store.css", "store.js", "favicon.svg", "vazirmatn.woff2", "og.jpg"):
        if (SRC / f).exists():
            want[f] = (SRC / f).read_bytes()
    for a in APPS:
        for p in [a["icon"]] + [s["src"] for s in a["shots"]]:
            want[p] = (SRC / p).read_bytes()
    want["shots/better-adobe-connect-chrome-add.webp"] = (SRC / "shots/better-adobe-connect-chrome-add.webp").read_bytes()    # in the install help
    OUT.mkdir(exist_ok=True)
    for p in sorted(OUT.rglob("*"), reverse=True):
        if p.is_file() and p.relative_to(OUT).as_posix() not in want:
            p.unlink()
        elif p.is_dir() and not any(p.iterdir()):
            p.rmdir()
    for rel, body in want.items():
        p = OUT / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        if not p.exists() or p.read_bytes() != body:
            p.write_bytes(body)
    first = sum(len(want[k]) for k in ("index.html", "store.css", "store.js", "favicon.svg", "vazirmatn.woff2")) + sum(len(want[a["icon"]]) for a in APPS)
    print(f"{len(APPS)} apps, {len(want)} files, first page {first / 1024:.0f} KB uncompressed")


if __name__ == "__main__":
    main()
