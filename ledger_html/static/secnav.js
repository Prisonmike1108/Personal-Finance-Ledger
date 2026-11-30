"use strict";
// A left-hand list of sections on every tab (the Plan tab builds its own in plan.js): click one to jump to it, and the one
// you're reading is highlighted. Each tab lists its parts below; a part that isn't on the page right now is left out.
// Tabs redraw their contents from scratch, so a watcher puts the list back whenever a tab is redrawn.
const SECNAV = {
  ov: [{l: "Safe to spend", s: "#ov .hero"}, {l: "Bills this paycheck", s: "#ov .row.sec"}, {l: "Scheduled & budgets", s: "#btab", c: 1},
       {l: "Extras", s: "#extras", c: 1}, {l: "Income", s: "#inctab", c: 1}, {l: "Where the money went", s: "#went", c: 1}],
  fc: [{l: "Paycheck table", s: "#fcrow"}, {l: "What-if planner", s: "#f_whatif"}, {l: "One-time expenses", s: "#g_ot", c: 1}, {l: "Balances and debts", s: "#b_have", c: 1}],
  tx: [{l: "Filters", s: "#tx .ctrl"}, {l: "Summary", s: "#sum"}, {l: "Transactions", s: "#ttab", c: ".scroll"}],
  an: [{l: "Date range", s: "#an .anhead"}, {l: "Scheduled bills", s: "#an .anlist"}, {l: "Cards & movers", s: "#an_panels"}, {l: "Chart", s: "#an_main"}],
};
const SN_TOP = {ov: 215, fc: 140, tx: 140, an: 140, em: 140};  // how far below the top a section stops when you jump to it (clears the sticky bars)

function snItems(tab) {  // [{l, el}] for what's on the page now
  if (tab === "em") {
    return [...document.querySelectorAll("#em h3.emsec, #em .card:not(#em_set)>h2.lab")].map(el => ({l: el.textContent.replace(/ⓘ/g, "").trim(), el: el.closest(".card") && el.tagName === "H2" ? el.closest(".card") : el}));
  }
  return (SECNAV[tab] || []).map(i => { let el = document.querySelector(i.s); if (el && i.c) el = el.closest(i.c === 1 ? ".card" : i.c) || el; return {l: i.l, el}; }).filter(i => i.el);
}

function snBuild(tab) {
  const sec = $(tab); if (!sec || sec.classList.contains("hide") && false) return;
  let nav = sec.querySelector(":scope>.secnav");
  if (!nav) {
    nav = document.createElement("nav"); nav.className = "secnav"; nav.setAttribute("aria-label", "Sections");
    sec.insertBefore(nav, sec.firstChild); sec.classList.add("hasnav");
  }
  const items = snItems(tab), key = items.map(i => i.l).join("|");
  if (nav.dataset.key !== key) {  // only rebuild the links when the list changed, so a click isn't lost mid-redraw
    nav.dataset.key = key;
    nav.innerHTML = items.map((_, i) => `<a data-i="${i}" tabindex="0" role="link">${esc(items[i].l)}</a>`).join("");
  }
  nav._items = items;
  nav.querySelectorAll("a").forEach(a => {
    const go = () => { const it = nav._items[+a.dataset.i]; if (!it) return; it.el.style.scrollMarginTop = (SN_TOP[tab] || 140) + "px"; SNPIN = {tab, i: +a.dataset.i, y: null}; it.el.scrollIntoView({behavior: "smooth", block: "start"}); snActive(tab); setTimeout(() => { if (SNPIN) SNPIN.y = scrollY; }, 1000); };
    a.onclick = go; a.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
  });
  snActive(tab);
}

let SNPIN = null;  // the section you just clicked stays lit until you scroll away from where the jump landed (short pages can't scroll it up to the top)
function snActive(tab) {
  const nav = $(tab)?.querySelector(":scope>.secnav"); if (!nav || !nav._items) return;
  const line = (SN_TOP[tab] || 140) + 40; let cur = -1, best = -1e9;
  nav._items.forEach((it, i) => { if (!it.el.isConnected) return; const top = it.el.getBoundingClientRect().top; if (top <= line && top > best) { best = top; cur = i; } });
  if (cur < 0) cur = 0;
  if (SNPIN && SNPIN.tab === tab) { if (SNPIN.y == null || Math.abs(scrollY - SNPIN.y) < 40) cur = SNPIN.i; else SNPIN = null; }
  nav.querySelectorAll("a").forEach(a => a.classList.toggle("on", +a.dataset.i === cur));
}

["ov", "fc", "tx", "an", "em"].forEach(tab => {
  const sec = $(tab); if (!sec) return;
  let t = null; const later = () => { clearTimeout(t); t = setTimeout(() => snBuild(tab), 120); };
  new MutationObserver(later).observe(sec, {childList: true, subtree: true});
  later();
});
let snRaf = 0;
window.addEventListener("scroll", () => { if (snRaf) return; snRaf = requestAnimationFrame(() => { snRaf = 0; const t = document.querySelector("#tabs .on")?.dataset.t; if (t && t !== "pl") snActive(t); }); }, {passive: true});
$("tabs").addEventListener("click", () => setTimeout(() => ["ov", "fc", "tx", "an", "em"].forEach(snBuild), 450));
