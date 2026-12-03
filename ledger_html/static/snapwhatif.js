"use strict";
// The "What if" tab, only in a shared snapshot file (server.py adds it there). It tries pretend expenses against the one pay period
// the snapshot was saved on. Nothing is stored: reload the file and it starts clean.
(() => {
  const o = window.__SNAP.get["/api/overview?period=" + window.__SNAP.cur], sec = $("wi"); if (!o || !sec) return;
  const KINDS = {once: "One-time expense", every: "Every-paycheck expense", income: "Money coming in"};
  const items = [], skipped = new Set();
  const bills = o.lines.filter(l => l.type === "Scheduled").map(l => ({name: l.item, amt: l.actual ?? l.planned, paid: l.state === "paid"}));
  // budgets: the snapshot holds each one back in full; here you can say what it will really end up at, under or over
  const budgets = o.lines.filter(l => l.type === "Budget").map(l => ({name: l.item, plan: l.planned, spent: l.actual || 0, final: null}));
  sec.innerHTML = `<div class="wihead"><h2>What if</h2><p>Try things out for this pay period. Nothing is saved, and your ledger doesn't change.</p></div>
    <div class="wigrid">
      <div class="wicol">
        <div class="card"><h2 class="lab">Add something</h2>
          <form id="wiform"><select id="wikind" aria-label="Type">${Object.entries(KINDS).map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select>
            <input type="text" id="winame" placeholder="What is it?" aria-label="Name" maxlength="40"><input type="number" id="wiamt" placeholder="Amount" aria-label="Amount" step="0.01" min="0.01" inputmode="decimal">
            <button class="b pri">Add</button></form>
          <p class="wierr" id="wierr" role="alert"></p><div id="wilist"></div></div>
        <div class="card"><h2 class="lab">Budgets: under or over</h2><p class="hint">Type what a budget will end up at for this paycheck. Leave it blank to count it as planned.</p><div id="wibud">${budgets.length ? budgets.map((b, i) =>
          `<div class="wirow wibr"><span>${esc(b.name)} <em>budget ${money(b.plan)} · spent ${money(b.spent)} so far</em></span><b id="wibd${i}"></b><input type="number" data-b="${i}" min="0" step="0.01" inputmode="decimal" placeholder="${b.plan.toFixed(2)}" aria-label="Final amount for ${esc(b.name)}"></div>`).join("") : `<p class="hint">No budgets in this pay period.</p>`}</div></div>
        <div class="card"><h2 class="lab">Skip a planned bill</h2><p class="hint">Untick a bill to see this paycheck without it.</p><div id="wibills">${bills.length ? bills.map((b, i) =>
          `<label class="wirow"><input type="checkbox" data-i="${i}" checked><span>${esc(b.name)}${b.paid ? " <em>already paid</em>" : ""}</span><b>${money(b.amt)}</b></label>`).join("") : `<p class="hint">No bills in this pay period.</p>`}</div></div>
      </div>
      <div class="wicol"><div class="card wiout" aria-live="polite" id="wiout"></div></div>
    </div>`;
  function draw() {
    const sum = k => items.filter(x => x.kind === k).reduce((a, x) => a + x.amt, 0);
    const once = sum("once"), every = sum("every"), inc = sum("income"), saved = [...skipped].reduce((a, i) => a + bills[i].amt, 0);
    // a budget with a final amount: the difference from what was held back moves Safe to spend, and nothing more of it is held
    let under = 0, over = 0, released = 0;
    budgets.forEach((b, i) => { const d = b.final == null ? 0 : b.plan - b.final;
      if (d > 0) under += d; else over -= d;
      if (b.final != null) released += Math.max(b.plan - b.spent, 0);
      $("wibd" + i).innerHTML = b.final == null || Math.abs(d) < .005 ? "" : `<span class="${d > 0 ? "good" : "bad"}">${money(Math.abs(d))} ${d > 0 ? "under" : "over"}</span>`
        + (b.final < b.spent - .005 ? ` <em>less than already spent</em>` : ""); });
    const change = inc + saved + under - over - once - every, safe = o.safe + change, left = safe + Math.max(o.held - released, 0);
    const line = (n, v, sign) => v > 0 ? `<div class="wiline"><span>${n}</span><b class="${sign > 0 ? "good" : "bad"}">${sign > 0 ? "+" : "−"}${money(v)}</b></div>` : "";
    $("wiout").innerHTML = `<div class="lab">Safe to spend with these changes</div><div class="wibig ${safe < 0 ? "bad" : "good"}">${money(safe)}</div>
      <div class="wisub">${Math.abs(change) < .005 ? "Same as today's plan" : `${change > 0 ? "▲" : "▼"} ${money(Math.abs(change))} from ${money(o.safe)}`}</div>
      <div class="wiline"><span>Safe to spend in the snapshot</span><b>${money(o.safe)}</b></div>
      ${line("Money coming in", inc, 1)}${line("Skipped bills", saved, 1)}${line("Under budget", under, 1)}${line("Over budget", over, -1)}${line("One-time expenses", once, -1)}${line("Every-paycheck expenses", every, -1)}
      <div class="wiline tot"><span>Left this period <u class="hp" title="Also counts budget money not spent yet, so it is higher than Safe to spend.">ⓘ</u></span><b>${money(left)}</b></div>
      ${every > 0 ? `<p class="hint">The every-paycheck items would add up to about ${money(every * (o.mode === "monthly" ? 12 : 26))} a year.</p>` : ""}
      ${safe < 0 ? `<p class="wierr">This would put the paycheck ${money(-safe)} short.</p>` : ""}`;
    $("wilist").innerHTML = items.map((x, i) => `<div class="wirow"><span>${esc(x.name)} <em>${KINDS[x.kind]}</em></span><b class="${x.kind === "income" ? "good" : ""}">${x.kind === "income" ? "+" : "−"}${money(x.amt)}</b><button type="button" class="wix" data-x="${i}" aria-label="Remove ${esc(x.name)}">×</button></div>`).join("")
      + (items.length ? `<button type="button" class="lnk" id="wiclear">Clear all</button>` : "");
    $("wilist").querySelectorAll("[data-x]").forEach(b => b.onclick = () => { items.splice(+b.dataset.x, 1); draw(); });
    if ($("wiclear")) $("wiclear").onclick = () => { items.length = 0; draw(); };
  }
  $("wiform").onsubmit = e => { e.preventDefault(); const amt = Math.round(+$("wiamt").value * 100) / 100, kind = $("wikind").value;
    if (!(amt > 0)) { $("wierr").textContent = "Type an amount first."; $("wiamt").focus(); return; }
    $("wierr").textContent = ""; items.push({kind, amt, name: $("winame").value.trim() || KINDS[kind]}); $("winame").value = $("wiamt").value = ""; $("winame").focus(); draw(); };
  $("wibud").oninput = e => { const b = budgets[+e.target.dataset.b]; if (!b) return; const v = e.target.value.trim(); b.final = v === "" || !(+v >= 0) ? null : Math.round(+v * 100) / 100; draw(); };
  $("wibills").onchange = e => { const i = +e.target.dataset.i; e.target.checked ? skipped.delete(i) : skipped.add(i); draw(); };
  // the app's own tab handler only knows its own tabs, so show and hide this one alongside it
  // What if is tied to one paycheck, so on this tab the header's period drop-down gives way to that paycheck's dates as plain text
  const when = Object.assign(document.createElement("span"), {className: "snaptag hide", textContent: o.label});
  $("period").after(when);
  $("tabs").addEventListener("click", e => { const b = e.target.closest("button[data-t]"); if (!b) return; const on = b.dataset.t === "wi";
    sec.classList.toggle("hide", !on); $("period").classList.toggle("hide", on); when.classList.toggle("hide", !on); });
  draw();
  if (location.hash === "#wi") setTimeout(() => $("tabs").querySelector('[data-t="wi"]').click(), 300);
})();
