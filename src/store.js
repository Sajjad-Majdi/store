"use strict";
(() => {
const D = document, H = D.documentElement, W = window;
const $ = (s, r = D) => r.querySelector(s), $$ = (s, r = D) => [...r.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion:reduce)");
const EASE = "cubic-bezier(.2,.8,.2,1)";
const move = (el, frames, ms = 340, opt = {}) => el.animate(calm.matches ? [{opacity: .4}, {opacity: 1}] : frames, {duration: calm.matches ? 120 : ms, easing: EASE, ...opt});
// An animation that is never drawn (hidden tab) must not block what follows it.
const done = a => Promise.race([a.finished.catch(() => {}), new Promise(ok => setTimeout(ok, a.effect.getComputedTiming().endTime + 80))]);
const store = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch { return null; } };
const digits = s => H.lang === "fa" ? String(s).replace(/\d/g, c => String.fromCharCode(1776 + +c)) : String(s);

function paint(t) {
  H.classList.add("snap"); H.dataset.theme = t; D.body.offsetWidth; H.classList.remove("snap");
}

/* ---------- stars ---------- */
const disk = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };
const obj = v => v && typeof v === "object" && !Array.isArray(v) ? v : {};
const text = k => (JSON.parse($("#str").textContent))[k];
const fill = (k, n) => text(k).replace("{n}", digits(n));
let rates = {}, live = false;                 // live = the Worker answered in this visit
const mine = obj(disk("votes")), want = {}, busy = new Set(), trouble = {};
if (mine.nimkat) { mine["better-adobe-connect"] ??= mine.nimkat; delete mine.nimkat; disk("votes", mine); }    // the old id of this app
const own = obj((() => { try { return JSON.parse(store("own")); } catch { return null; } })());   // fresh answers to own votes; the list is up to a minute old
const good = r => Array.isArray(r) && Number.isInteger(r[0]) && Number.isInteger(r[1]) && r[0] > 0 && r[1] >= r[0] && r[1] <= 5 * r[0];
for (const id in mine) if (![1, 2, 3, 4, 5].includes(mine[id])) delete mine[id];
const loads = id => { const n = rates[id]?.[2]; return Number.isInteger(n) && n > 0 ? n : 0; };
// 1240 is written 1.2K, in Persian ۱٫۲ هزار: never more than there were
const short = n => { if (n < 1000) return digits(n); const m = n >= 1e6, v = Math.floor(n / (m ? 1e5 : 100)) / 10, fa = H.lang === "fa"; return digits(v >= 100 ? Math.floor(v) : v).replace(".", fa ? "٫" : ".") + (fa ? (m ? " میلیون" : " هزار") : m ? "M" : "K"); };
const loaded = n => n === 1 ? text("loads_one") : fill("loads_many", short(n));
const mean = r => { const s = (r[1] / r[0]).toFixed(1); return H.lang === "fa" ? digits(s).replace(".", "٫") : s; };
// The order stands still during a visit: it uses the ratings known when the first shelf was drawn. A few votes count little (5 votes of 3.5 are added).
let rank = disk("rates"), drawn = false;
const weight = id => { const r = rank?.[id]; return good(r) ? (r[1] + 17.5) / (r[0] + 5) : 3.5; };
function device() {
  let d = disk("device");
  if (!/^[0-9a-f]{32}$/.test(d)) { d = device.d ||= [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join(""); disk("device", d); }
  return d;
}
function stickers() {
  if (live) for (const c of $$(".card")) {
    const r = rates[c.dataset.id], s = $(".sticker", c), on = good(r), was = s.hidden;
    if (on) { $("b", s).textContent = mean(r); $(".rated", c).textContent = fill("rated", mean(r)); }
    s.hidden = !on;
    const n = loads(c.dataset.id), l = $(".loads", c) || D.createElement("i"), hid = l.hidden;    // a page from the browser's memory can be older than this script
    if (n && l.className) { $("b", l).textContent = short(n); $(".sr", l).textContent = loaded(n); }
    l.hidden = !n;
    if (n && hid) move(l, [{opacity: 0, transform: "translateY(5px)"}, {opacity: 1, transform: "none"}], 320);
    if (on && was) move(s, [{transform: "scale(0) rotate(-60deg)"}, {transform: "none"}], 420);
  }
}
function loadsNow(quiet) {
  const l = $(".edition .loads"), n = live && loads(D.body.dataset.id); if (!l || !n) return;
  const was = l.hidden; l.textContent = loaded(n); l.hidden = false;
  if (was && !quiet) move(l, [{opacity: 0, transform: "translateY(7px)"}, {opacity: 1, transform: "none"}], 320);
}
function starsNow(quiet) {
  loadsNow(quiet);
  const box = $(".rate"); if (!box || !live) return;
  const id = D.body.dataset.id, r = rates[id], v = want[id] ?? mine[id] ?? 0, bad = trouble[id];
  const draw = () => {
    box.hidden = false;
    $$("label", box).forEach((l, i) => { l.classList.toggle("on", i < v); $("input", l).checked = i + 1 === v; });
    const avg = $(".avg", box), b = $("b", avg), m = good(r) ? mean(r) : "", old = b.textContent;
    avg.hidden = !m; b.textContent = m;
    $(".count", avg).textContent = m && (r[0] === 1 ? text("votes_one") : fill("votes_many", r[0]));
    $(".rated", avg).textContent = m && fill("rated", m);
    if (!quiet && m && m !== old) move(b, [{opacity: 0, transform: "translateY(9px)"}, {opacity: 1, transform: "none"}], 300);
    const line = $(".mineline", box), t = $(".t", line), u = $(".undo", line);
    const word = bad ? text(bad) : v ? text("your_rate").replace("{n}", v === 1 ? text("star_one") : fill("star_many", v)) : "";
    line.hidden = !word; line.classList.toggle("bad", !!bad); u.hidden = bad === "rate_limit";
    u.textContent = text(bad ? "retry" : "undo");
    if (t.textContent !== word) { t.textContent = word; if (!quiet && word) move(line, [{opacity: 0, transform: "translateY(-8px)"}, {opacity: 1, transform: "none"}], 300); }
  };
  if (quiet) return draw();
  const was = box.hidden;
  shift(draw, box);
  if (was) move(box, [{opacity: 0, transform: "translateY(14px)"}, {opacity: 1, transform: "none"}]);
}
async function vote(id, v) {
  want[id] = v; delete trouble[id];
  starsNow();
  if (busy.has(id)) return;                   // the running request sends the newest wish after its answer
  busy.add(id);
  try {
    let sent;
    do {
      sent = want[id];
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 12000);
      let r;
      try { r = await fetch(W.API + "/rate", {method: "POST", keepalive: true, signal: stop.signal, headers: {"content-type": "text/plain"}, body: JSON.stringify({app: id, stars: sent, device: device()})}); } finally { clearTimeout(timer); }
      if (!r.ok) throw r.status;
      const {rating} = await r.json();
      if (!Array.isArray(rating)) throw 0;
      rating[2] = loads(id); rates[id] = rating; own[id] = {t: Date.now(), r: rating}; store("own", JSON.stringify(own));
      if (sent) mine[id] = sent; else delete mine[id];
      const kept = obj(disk("votes"));        // another tab may have added votes since this one opened
      if (sent) kept[id] = sent; else delete kept[id];
      disk("votes", kept); disk("rates", rates);
    } while (want[id] !== sent);
    delete want[id];
  } catch (e) {
    trouble[id] = e === 429 ? "rate_limit" : "rate_fail";
    if (e === 429) delete want[id];
  }
  busy.delete(id);
  if (D.body.dataset.id === id) starsNow(); else stickers();
}

/* ---------- search ---------- */
const norm = s => s.toLowerCase().normalize("NFKC")
  .replace(/[\u064b-\u065f\u0670\u0640]/g, "").replace(/[يىئ]/g, "ی").replace(/ك/g, "ک").replace(/[أإآٱ]/g, "ا").replace(/ؤ/g, "و").replace(/[ةۀ]/g, "ه")
  .replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632)
  .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const STOP = new Set("و از به با در را که برای یک the a an for of to and app apps برنامه اپ".split(" "));
function dist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 9;
  let p2 = [], p = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
    }
    p2 = p; p = c;
  }
  return p[b.length];
}
const WEIGHT = {n: 10, w: 7, l: 4, a: 2};
let index = [];
function readIndex() {
  const el = $("#index");
  index = el ? JSON.parse(el.textContent).map(a => {
    const f = {};
    for (const k in WEIGHT) f[k] = [...new Set(a[k].flatMap(s => norm(s).split(" ")))];
    return {id: a.id, f, flat: [...a.n, ...a.w].map(s => norm(s).replace(/ /g, ""))};
  }) : [];
}
function hit(t, w, fuzzy) {
  if (w === t) return 1;
  if (w.startsWith(t)) return .85;
  if (t.length > 2 && w.includes(t)) return .6;
  const max = !fuzzy || t.length < 4 ? 0 : t.length < 7 ? 1 : 2;
  if (!max) return 0;
  const d = Math.min(dist(t, w, max), dist(t, w.slice(0, t.length), max), dist(t, w.slice(0, t.length + 1), max));
  return d <= max ? .55 - d * .12 : 0;
}
function search(q) {
  const full = norm(q);
  let ts = full.split(" ").filter(Boolean);
  ts = ts.filter(t => !STOP.has(t));
  if (!ts.length) return new Map(index.map(a => [a.id, 1]));
  const flat = full.replace(/ /g, ""), out = new Map();
  for (const a of index) {
    let sum = 0, all = true;
    for (const t of ts) {
      let best = 0;
      for (const k in WEIGHT) for (const w of a.f[k]) best = Math.max(best, hit(t, w, k !== "a") * WEIGHT[k]);
      if (!best) { all = false; break; }
      sum += best;
    }
    let s = all && ts.length ? sum / ts.length : 0;
    if (flat.length > 2) a.flat.forEach((w, i) => { s = Math.max(s, hit(flat, w, true) * (i < 2 ? 10 : 7)); });
    if (s) out.set(a.id, s);
  }
  const top = Math.max(0, ...out.values());
  for (const [k, v] of out) if (v < top * .3) out.delete(k);
  return out;
}

/* ---------- list ---------- */
const sortAsked = () => new URLSearchParams(location.search).get("sort") === "new" ? "new" : "";
const sortTail = () => list.sort ? "?sort=new" : "";
const fresh = () => ({q: "", sys: "all", g: "", y: 0, sort: sortAsked()});
let list = fresh();
const keep = () => store("list", JSON.stringify(list));
const seen = el => { const r = el.getBoundingClientRect(); return r.bottom > -80 && r.top < innerHeight + 80; };
function ghost(el, r) {
  const c = el.cloneNode(true), u = getComputedStyle(el), host = D.createElement("div");
  c.removeAttribute("data-id"); c.removeAttribute("id"); c.inert = true;
  c.style.cssText += `;position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;z-index:1;pointer-events:none;list-style:none;--h:${u.getPropertyValue("--h")}`;
  c.classList.add("ghost");
  host.className = el.closest(".shelf").className; host.setAttribute("aria-hidden", "true"); host.style.cssText = "position:absolute;width:0;height:0"; host.append(c);
  $("main").append(host);
  done(move(c, [{opacity: 1, transform: "none"}, {opacity: 0, transform: "scale(.92)"}], 200, {fill: "forwards"})).then(() => host.remove());
}
function apply(quiet) {
  const shelves = $(".shelves"); if (!shelves) return;
  const cards = $$(".card", shelves), secs = $$(".shelf", shelves), empty = $(".empty");
  const items = [...cards, ...$$(".sign", shelves)], old = new Map();
  if (!quiet) for (const el of items) if (el.offsetParent && seen(el)) old.set(el, (el.matches(".card") ? el.firstElementChild : el).getBoundingClientRect());
  const found = list.q.trim() ? search(list.q) : null;
  const ok = c => (list.sys === "all" || c.dataset.s === list.sys) && (!list.g || c.dataset.g === list.g) && (!found || found.has(c.dataset.id));
  if (!quiet) for (const c of cards) if (!ok(c) && old.has(c)) ghost(c, c.getBoundingClientRect());
  const score = c => found?.get(c.dataset.id) || 0, place = c => +c.style.getPropertyValue("--n");
  const lead = H.dataset.lead, one = !!list.sort && list.sys === "all";
  const cmp = (a, b) => (list.sort ? b.dataset.d.localeCompare(a.dataset.d) : 0) || score(b) - score(a) || (b.dataset.s === lead) - (a.dataset.s === lead) || (list.sort ? 0 : weight(b.dataset.id) - weight(a.dataset.id) || (rank?.[b.dataset.id]?.[2] || 0) - (rank?.[a.dataset.id]?.[2] || 0)) || place(a) - place(b);
  let n = 0;
  const best = new Map();
  for (const s of secs) {
    const row = $(".row", s), own = cards.filter(c => one ? !s.dataset.sys : s.dataset.sys === c.dataset.s).sort(cmp);
    let top = -1;
    for (const c of own) { c.hidden = !ok(c); if (!c.hidden) { top = Math.max(top, score(c)); n++; } }
    if (own.some((c, i) => row.children[i] !== c)) row.append(...own);
    s.hidden = top < 0;
    best.set(s, top);
  }
  const order = [...secs].sort((a, b) => best.get(b) - best.get(a) || (b.dataset.sys === lead) - (a.dataset.sys === lead));
  if (order.some((s, i) => s !== secs[i])) shelves.append(...order);
  shelves.classList.add("sorted"); shelves.classList.toggle("bydate", !!list.sort);
  for (const [el, r] of old) if (el.matches(".sign") && !el.offsetParent) ghost(el, r);
  const was = empty.hidden; empty.hidden = n > 0;
  if (was && !empty.hidden && !quiet) move(empty, [{opacity: 0, transform: "translateY(20px)"}, {opacity: 1, transform: "none"}]);
  if (!quiet) {
    const T = JSON.parse($("#str").textContent);
    $("[role=status]").textContent = !n ? T.none : n === 1 ? T.count_one : T.count_many.replace("{n}", digits(n));
    const todo = [];
    for (const el of items) {
      if (!el.offsetParent) continue;
      const target = el.matches(".card") ? el.firstElementChild : el;
      for (const a of target.getAnimations()) a.cancel();
      const a = old.get(el), b = target.getBoundingClientRect();
      if (b.bottom < -80 || b.top > innerHeight + 80) continue;
      todo.push([target, a && a.left - b.left, a && a.top - b.top]);
    }
    for (const [t, x, y] of todo) {
      if (x === undefined) move(t, [{opacity: 0, transform: "scale(.92)"}, {opacity: 1, transform: "none"}], 320);
      else if (Math.abs(x) + Math.abs(y) > 1) move(t, [{transform: `translate(${x}px,${y}px)`}, {transform: "none"}], 440);
    }
  }
  $$("[data-sys-btn]").forEach((b, i) => { const on = b.dataset.sysBtn === list.sys; b.setAttribute("aria-pressed", on); if (on) $(".seg").style.setProperty("--k", i); });
  $$("[data-group-btn]").forEach(b => b.setAttribute("aria-pressed", b.dataset.groupBtn === list.g));
  $("[data-sort]").setAttribute("aria-pressed", !!list.sort);
  $(".field").classList.toggle("full", !!$("#q").value);
  $(".clear").tabIndex = $("#q").value ? 0 : -1;
  const l = $("[data-lang]"); l.href = l.getAttribute("href").split("?")[0] + sortTail();
  if (location.pathname === here && location.search !== sortTail()) history.replaceState(history.state, "", location.pathname + sortTail());
  keep();
}
function setQuery(v) { const q = $("#q"); q.value = v; aim(q); list.q = v; apply(); }
function aim(q) {
  const m = q.value.match(/\p{L}/u);
  q.dir = m ? (/[\u0590-\u08ff]/.test(m[0]) ? "rtl" : "ltr") : H.dir;
}
function startList() {
  readIndex(); stickers(); drawn = true;
  const q = $("#q"); q.value = list.q; aim(q); apply(true);
  q.addEventListener("input", () => {
    aim(q); list.q = q.value; apply();
    const top = $(".seg").getBoundingClientRect().top;
    if (top < 0) scrollTo({top: Math.max(0, scrollY + top - 80), behavior: calm.matches ? "auto" : "smooth"});
  });
  q.addEventListener("keydown", e => {
    if (e.isComposing) return;
    if (e.key === "Enter" && q.value.trim()) { e.preventDefault(); list.q = q.value; apply(); const m = search(q.value), c = $$(".shelves .card:not([hidden])").sort((a, b) => m.get(b.dataset.id) - m.get(a.dataset.id))[0]; if (c) { q.blur(); $("a", c).click(); } }
    if (e.key === "Escape") { e.preventDefault(); if (q.value) setQuery(""); else q.blur(); }
  });
}

/* ---------- app page ---------- */
function shift(change, own) {
  const els = $$("[data-f]"), a = els.map(e => e.getBoundingClientRect().top);
  change();
  const b = els.map(e => e.getBoundingClientRect().top);
  els.forEach((e, i) => { const d = a[i] - b[i]; if (Math.abs(d) > 1 && e !== own) move(e, [{transform: `translateY(${d}px)`}, {transform: "none"}], 360); });
}
function setHelp(d, open) {
  if (open === (d.open && !d.classList.contains("closing"))) return;
  const ol = $("ol", d);
  if (open) {
    d.classList.remove("closing");
    shift(() => { d.open = true; }, d);
    $$("li", ol).forEach((li, i) => move(li, [{opacity: 0, transform: "translateY(-10px)"}, {opacity: 1, transform: "none"}], 320, {delay: calm.matches ? 0 : 60 * i, fill: "backwards"}));
  } else {
    d.classList.add("closing");
    done(ol.animate([{opacity: 1}, {opacity: 0}], {duration: 130})).then(() => { if (d.classList.contains("closing")) shift(() => { d.open = false; d.classList.remove("closing"); }, d); });
  }
}
const haveAsked = search => { const v = new URLSearchParams(search).get("have") || ""; return /^\d{1,6}(\.\d{1,6}){0,4}$/.test(v) ? v : ""; };
function older(a, b) {
  a = a.split(".").map(Number); b = b.split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) < (b[i] || 0);
  return false;
}
function startHave() {
  const v = haveAsked(location.search), box = $(".have"); if (!v || !box) return;
  const old = older(v, box.dataset.v);
  D.body.classList.add(old ? "older" : "latest");
  $(".mine", box).textContent = digits(v);
  $(old ? ".is-latest" : ".is-older", box).remove();
  if (old) $(".get .a").textContent = box.dataset.update;
  box.hidden = false;
  const l = $("[data-lang]"); l.href = l.getAttribute("href") + "?have=" + v;
}
function startApp() {
  startHave(); starsNow(true);
  $$(".strip img").forEach(im => { if (!im.complete) im.addEventListener("load", () => im.classList.add("ld"), {once: true}); });
  const strip = $(".strip"); if (!strip) return;
  const nav = $(".nav"), [p, n] = $$("button", nav);
  const look = () => {
    const max = strip.scrollWidth - strip.clientWidth, x = Math.abs(strip.scrollLeft);
    nav.hidden = max < 8; p.disabled = x < 4; n.disabled = x > max - 4;
  };
  strip.addEventListener("scroll", look, {passive: true}); look();
  new ResizeObserver(look).observe(strip);
}
let gt;
function got(a) {
  a.classList.add("done");
  const s = $("[data-said]"); s.textContent = ""; setTimeout(() => { s.textContent = $(".roll .b", a).textContent; }, 60);
  setHelp($(".help"), true);
  clearTimeout(gt); gt = setTimeout(() => a.classList.remove("done"), 7000);
}

/* ---------- enlarged picture ---------- */
const where = (v, li, how = "instant") => $("ul", v).scrollTo({left: li.offsetLeft, behavior: calm.matches ? "instant" : how});
const at = v => { const u = $("ul", v); return Math.round(Math.abs(u.scrollLeft) / u.clientWidth); };
function fly(im, thumb, back) {
  const a = thumb.getBoundingClientRect(), b = im.getBoundingClientRect();
  if (!b.width) return null;
  const f = [{transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})`}, {transform: "none"}];
  return move(im, back ? f.reverse() : f, back ? 280 : 420, back ? {fill: "forwards"} : {});
}
function openView(a) {
  const v = $(".view"), u = $("ul", v), all = $$(".strip a"), i = all.indexOf(a);
  u.replaceChildren(...all.map(x => { const li = D.createElement("li"), im = $("img", x).cloneNode(); im.loading = "eager"; im.classList.remove("ld"); li.append(im); return li; }));
  v.classList.remove("closing"); v.showModal();
  where(v, u.children[i]);
  const marks = () => { const k = at(v); $(".p", v).disabled = k === 0; $(".n", v).disabled = k === all.length - 1; };
  u.onscroll = marks; marks();
  fly($("img", u.children[i]), $("img", a));
  history.pushState({...history.state, view: 1}, "");
}
function closeView() {
  const v = $(".view"); if (!v?.open || v.classList.contains("closing")) return;
  const i = at(v), a = $$(".strip a")[i];
  a.scrollIntoView({block: "nearest", inline: "center", behavior: "instant"});
  v.classList.add("closing");
  const end = () => { v.close(); v.classList.remove("closing"); a.focus({preventScroll: true}); };
  const an = fly($("img", $("ul", v).children[i]), $("img", a), true);
  an ? done(an).then(end) : end();
}
const stepView = d => { const v = $(".view"), li = $("ul", v).children[at(v) + d]; if (li) where(v, li, "smooth"); };

/* ---------- pages ---------- */
const cache = new Map();
let here = location.pathname, trip = 0;
const get = path => {
  if (!cache.has(path)) cache.set(path, fetch(path).then(r => { if (!r.ok) throw r.status; return r.text(); }).catch(e => { cache.delete(path); throw e; }));
  return cache.get(path);
};
const tagged = [];
function tagUp(stage, name) {
  if (stage) { stage.style.viewTransitionName = "app-box"; tagged.push(stage); }
  if (name) { name.style.viewTransitionName = "app-name"; name.style.display = "inline-block"; tagged.push(name); }
}
const untag = () => { for (const e of tagged.splice(0)) { e.style.viewTransitionName = ""; e.style.display = ""; } };
const cardOf = id => id && $(`.card[data-id="${CSS.escape(id)}"]:not([hidden])`);
const tagCard = c => c && tagUp($(".stage", c), $("strong bdi", c));
const tagApp = () => tagUp($(".stage.big"), $(".nm"));

async function go(url, {push = true, y = 0, focus = false} = {}) {
  const u = new URL(url, location.href), my = ++trip;
  let doc;
  try { doc = new DOMParser().parseFromString(await get(u.pathname), "text/html"); if (!$("main", doc)) throw 0; }
  catch { location.href = u.href; return; }
  if (my !== trip) return;
  const leaving = D.body.dataset.id, coming = doc.body.dataset.id, wasHome = D.body.classList.contains("home");
  if (!push && !coming) list.sort = sortAsked();
  untag();
  if (wasHome) tagCard(cardOf(coming)); else tagApp();
  const swap = () => {
    if (my !== trip) return;
    if (push) {
      note();
      const have = haveAsked(u.search);
      history.pushState({y, home: wasHome && !!coming}, "", u.pathname + (coming ? have && "?have=" + have : sortTail()));
    }
    here = u.pathname;
    untag();
    H.classList.remove("first");
    H.lang = doc.documentElement.lang; H.dir = doc.documentElement.dir; D.title = doc.title;
    for (const s of ["link[rel=canonical]", "meta[name=description]"]) { const o = $(s), n = $(s, doc); if (o && n) o.replaceWith(n); }
    D.body.className = doc.body.className;
    coming ? D.body.dataset.id = coming : delete D.body.dataset.id;
    D.body.replaceChildren(...doc.body.childNodes);
    start();
    const card = coming ? null : cardOf(leaving);
    if (coming) tagApp(); else tagCard(card);
    scrollTo({top: y, behavior: "instant"});
    const m = $("main"); m.tabIndex = -1;
    if (focus) $("#q")?.focus({preventScroll: true});
    else (card ? $("a", card) : m).focus({preventScroll: true});
  };
  if (D.startViewTransition) {
    const vt = D.startViewTransition(swap);
    vt.ready.catch(() => {}); vt.finished.finally(() => { if (my === trip) untag(); });
  } else {
    await done(move($("main"), [{opacity: 1}, {opacity: 0}], 120));
    swap(); untag();
    move($("main"), [{opacity: 0, transform: "translateY(16px)"}, {opacity: 1, transform: "none"}]);
  }
}
function note() {
  if (location.pathname !== here) return;
  const y = Math.round(scrollY);
  if (D.body.classList.contains("home")) { list.y = y; keep(); }
  if (history.state?.y !== y) history.replaceState({...history.state, y}, "");
}
function goHome(a, focus) {
  if (history.state?.home && !focus) history.back();
  else go(a.href, {y: focus ? 0 : list.y, focus});
}
const start = () => {
  for (const a of $$("a[href]")) a.href = a.href;
  $(".shelves") ? startList() : startApp();
};

/* ---------- events ---------- */
async function copy(b) {
  const t = $(".t", b), word = t.dataset.w ||= t.textContent; let ok = true;
  try { await navigator.clipboard.writeText(b.dataset.copy); } catch {
    const r = D.createRange(), s = getSelection(); r.selectNodeContents(b.previousElementSibling); s.removeAllRanges(); s.addRange(r); ok = D.execCommand("copy"); s.removeAllRanges();
  }
  const say = w => { t.textContent = w; move(t, [{opacity: 0, transform: "translateY(9px)"}, {opacity: 1, transform: "none"}], 260); };
  say(ok ? b.dataset.ok : b.dataset.no); $("[data-said]").textContent = t.textContent;
  clearTimeout(b.t); b.t = setTimeout(() => say(word), 2200);
}
D.addEventListener("click", e => {
  const el = s => e.target.closest(s);
  let x;
  if (el(".view")) {
    if (x = el("[data-go]")) stepView(+x.dataset.go); else if (!el(".closing")) history.back();
    return;
  }
  if (x = el("[data-copy]")) return copy(x);
  if (x = el("[data-theme-btn]")) {
    const t = H.dataset.theme === "dark" ? "light" : "dark", set = () => paint(t);
    try { localStorage.setItem("theme", t); } catch {}
    if (D.startViewTransition) { H.classList.add("lights"); const vt = D.startViewTransition(set); vt.ready.catch(() => {}); vt.finished.finally(() => H.classList.remove("lights")); } else { set(); move(D.body, [{opacity: .4}, {opacity: 1}], 300); }
    return;
  }
  if (x = el("[data-sys-btn]")) { list.sys = x.dataset.sysBtn; return apply(); }
  if (el("[data-sort]")) { list.sort = list.sort ? "" : "new"; return apply(); }
  if (x = el("[data-group-btn]")) { list.g = list.g === x.dataset.groupBtn ? "" : x.dataset.groupBtn; apply(); x.scrollIntoView({block: "nearest", inline: "center", behavior: calm.matches ? "auto" : "smooth"}); return; }
  if (el("[data-reset]")) { const only = list.sys === "all" && !list.g; list.sys = "all"; list.g = ""; setQuery(only || !search(list.q).size ? "" : list.q); $("#q").focus({preventScroll: true}); return; }
  if (el(".clear")) { setQuery(""); $("#q").focus({preventScroll: true}); return; }
  if (el(".help summary")) { e.preventDefault(); const d = el(".help"); return setHelp(d, !d.open || d.classList.contains("closing")); }
  if (x = el("[data-get]")) return got(x);
  if (el("[data-unrate]")) { const id = D.body.dataset.id, again = trouble[id]; ($(".rate input:checked") || $(".rate input")).focus({preventScroll: true}); return vote(id, again ? want[id] : 0); }
  if (x = el("[data-step]")) { const s = $(".strip"); s.scrollBy({left: s.clientWidth * .7 * x.dataset.step * (H.dir === "rtl" ? -1 : 1), behavior: calm.matches ? "auto" : "smooth"}); return; }
  x = el("a[href]");
  if (!x || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || x.hasAttribute("download") || x.origin !== location.origin) return;
  if (x.matches("[data-shot]")) { if (typeof HTMLDialogElement === "function") { e.preventDefault(); openView(x); } return; }
  e.preventDefault();
  if (x.matches("[data-home]")) return goHome(x);
  if (x.matches("[data-lang]")) try { localStorage.setItem("lang", x.lang); } catch {}
  go(x.href, x.matches("[data-lang]") ? {y: Math.round(scrollY)} : {});
});
for (const type of ["pointerover", "touchstart", "focusin"]) D.addEventListener(type, e => {
  const a = e.target.closest?.("a[href]");
  if (a && a.origin === location.origin && !a.matches("[data-shot],[download]") && !navigator.connection?.saveData) get(a.pathname).catch(() => {});
}, {passive: true});
D.addEventListener("keydown", e => {
  if ($(".view")?.open) {
    const d = H.dir === "rtl" ? -1 : 1;
    if (e.key === "ArrowRight") { e.preventDefault(); stepView(d); }
    if (e.key === "ArrowLeft") { e.preventDefault(); stepView(-d); }
    if (e.key === "Escape") { e.preventDefault(); if (!$(".view.closing")) history.back(); }
    return;
  }
  const typing = e.target.matches?.("input,textarea");
  if ((e.key === "/" || e.code === "Slash") && !typing && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey || (e.ctrlKey || e.metaKey) && e.code === "KeyK") {
    e.preventDefault();
    const q = $("#q");
    if (q) { q.focus(); q.select(); } else goHome($("[data-home]"), true);
  }
});
D.addEventListener("change", e => { if (e.target.name === "stars") vote(D.body.dataset.id, +e.target.value); });
D.addEventListener("cancel", e => { if (e.target.matches?.(".view")) { e.preventDefault(); if (!e.target.classList.contains("closing")) history.back(); } }, true);
W.addEventListener("popstate", e => {
  if (location.pathname === here) { trip++; closeView(); return; }
  go(location.href, {push: false, y: e.state?.y || 0});
});
let st;
W.addEventListener("scroll", () => { clearTimeout(st); st = setTimeout(note, 160); }, {passive: true});
W.addEventListener("pagehide", note);
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", e => {
  let t; try { t = localStorage.getItem("theme"); } catch {}
  if (!t) paint(e.matches ? "dark" : "light");
});

/* ---------- begin ---------- */
history.scrollRestoration = "manual";
const again = history.state;
if (again) { try { const s = JSON.parse(store("list")); if (s) list = {...fresh(), ...s, ...($(".shelves") && {sort: sortAsked()})}; } catch {} }
else history.replaceState({y: 0}, "");
H.classList.add("ready");
if (again?.y) H.classList.remove("first", "wait");
start();
if (again?.y) scrollTo({top: again.y, behavior: "instant"});
setTimeout(() => H.classList.remove("first"), 2600);
W.rated?.then(all => {
  if (obj(all) !== all) return H.classList.remove("wait");
  rates = all; live = true;
  // The Worker may hold its list for a minute and the browser for one more.
  for (const id in own) if (Date.now() - own[id]?.t < 13e4) rates[id] = [own[id].r[0], own[id].r[1], loads(id)]; else delete own[id];
  disk("rates", rates);
  const wait = H.classList.contains("wait");
  if (!drawn || wait) rank = {...rates};
  if (wait) { apply(true); H.classList.remove("wait"); }
  stickers(); starsNow();
});
})();
