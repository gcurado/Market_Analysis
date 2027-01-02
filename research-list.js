// The research list: pick a stock, see its five-year price with support and resistance. Data: charts/<ticker>.json (scripts/stock_charts.py).
(() => {
  const $ = s => document.getElementById("rl-" + s), root = document.getElementById("rl");
  const facts = JSON.parse($("data").textContent), body = root.querySelector("tbody"), rows = [...body.rows], cache = {};
  let cur = null, years = 5, chart = null;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pct = (v, d = 0) => { const a = Math.abs(v).toFixed(d); return (+a === 0 ? "" : v > 0 ? "+" : "\u2212") + a + "%"; };
  const date = (d, o = { day: "numeric", month: "short", year: "numeric" }) => new Date(d * 864e5).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
  const shown = () => [...body.rows].filter(r => !r.hidden);

  function filter() {
    const q = $("q").value.trim().toLowerCase(), s = $("s").value, m = $("m").value;
    rows.forEach(r => r.hidden = !((!s || r.dataset.s === s) && (!m || r.dataset.m === m) && (!q || r.cells[0].textContent.toLowerCase().includes(q))));
    const n = shown().length;
    $("n").textContent = n ? `${n} of ${rows.length} stocks` : "No stock on the list matches. The early list is further down this page.";
    steps();
  }
  function steps() {
    const v = shown(), i = v.findIndex(r => r.dataset.t === cur);
    $("prev").disabled = i <= 0; $("next").disabled = !v.length || i === v.length - 1;
  }
  function step(k) {
    const v = shown(), i = v.findIndex(r => r.dataset.t === cur), r = v[i < 0 ? 0 : i + k];
    if (r) { select(r.dataset.t); reveal(); }
  }
  function reveal() {                                              // keep the selected row in view: the list is as tall as the panel, which changes per stock
    const b = root.querySelector(".rl-scroll"), h = b.querySelector("thead").offsetHeight, r = rows.find(r => r.dataset.t === cur);
    if (r && !r.hidden) { if (r.offsetTop - h < b.scrollTop) b.scrollTop = r.offsetTop - h; else if (r.offsetTop + r.offsetHeight > b.scrollTop + b.clientHeight) b.scrollTop = r.offsetTop + r.offsetHeight - b.clientHeight; }
  }

  async function select(t, link = true) {
    const f = facts[t]; if (!f) return;
    cur = t; chart = null; $("card").style.minHeight = $("card").offsetHeight + "px";   // no jump while the chart loads
    rows.forEach(r => { const on = r.dataset.t === t; r.classList.toggle("on", on); r.querySelector(".rl-pick").setAttribute("aria-pressed", on); });
    steps();
    $("name").textContent = f.n;
    $("sub").textContent = [t, f.m, f.s, f.c === "GBp" ? "pence" : f.c].join(" \u00b7 ") + (f.e ? " \u00b7 early list" : "");
    $("do").innerHTML = f.b ? `${esc(f.b[0])} <span class="rl-t">(${esc(f.b[1])})</span>` : "";
    $("facts").innerHTML = Object.entries(f.f).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("");
    const src = f.u ? ` Source: <a href="${esc(f.u[1])}">${esc(f.u[0])}</a>.` : "";
    $("note").innerHTML = (f.e ? `<p class="rl-miss"><strong>Still missing:</strong> ${esc(f.e)}</p>` : "") + (f.o
      ? `<div class="rl-two"><div><h4 class="no-anchor">Further out</h4><p>${esc(f.o)}</p></div><div><h4 class="no-anchor">What to watch</h4><p>${esc(f.w)}</p></div></div><p class="rl-sub">Company targets and analyst forecasts, not facts. Collected 21 to 30 December 2026.${src}</p>`
      : `<p class="rl-sub" style="margin:0">No notes on the outlook for this stock yet.</p>`);
    more(null, `Loading\u2026`);
    $("chg").textContent = ""; $("lv").innerHTML = ""; $("plot").textContent = "Loading\u2026";
    if (link) { const u = new URL(location); u.searchParams.set("stock", t); history.replaceState(null, "", u); }
    try {
      if (!cache[t]) { const r = await fetch(`charts/${encodeURIComponent(t)}.json`); if (r.status === 404) cache[t] = "none"; else if (!r.ok) throw 0; else cache[t] = await r.json(); }
      if (cur !== t) return;
      if (cache[t] === "none") $("plot").textContent = "No chart yet: this name is new, and its price history comes with the next weekly update.";
      else { chart = cache[t]; draw(); }
      more(chart, "No charts yet for this name.");
      settle();
    } catch { if (cur === t) { $("plot").textContent = "The chart could not be loaded. Select the stock again to retry."; more(null, "The charts could not be loaded."); settle(); } }
  }

  function settle() { $("card").style.minHeight = ""; reveal(); }

  function draw() {
    if (!chart) return;
    const c = chart, end = c.d.at(-1), e = new Date(end * 864e5); e.setUTCFullYear(e.getUTCFullYear() - years);
    const from = Math.max(e / 864e5, c.d[0]), i0 = c.d.findIndex(d => d >= from), D = c.d.slice(i0), V = c.v.slice(i0);
    const all = years === 5 || c.d[0] >= e / 864e5, W = Math.max($("plot").clientWidth, 280), H = W < 480 ? 280 : 320;
    const L = 34, R = W < 480 ? 92 : 108, T = 10, B = 24;
    const lo0 = Math.min(...V), hi0 = Math.max(...V), room = (hi0 - lo0) * .35;                        // a level far outside the period would flatten the price
    const lv = c.levels.filter(l => l.v >= lo0 - room && l.v <= hi0 + room), a = Math.min(lo0, ...lv.map(l => l.v)), b = Math.max(hi0, ...lv.map(l => l.v)), pad = (b - a) * .05 || 1;
    const lo = Math.max(0, a - pad), hi = b + pad, x = d => L + (d - D[0]) / (end - D[0]) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
    const raw = (hi - lo) / 5, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].map(k => k * p).find(k => k >= raw);
    let s = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(facts[c.t].n)}: price from ${date(D[0])} to ${date(end)}, latest close 100"><g font-size="11" fill="currentColor">`;
    for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--soft)" stroke-width=".7"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" style="fill:var(--mute)">${+v.toFixed(1)}</text>`;
    const t0 = new Date(D[0] * 864e5), span = (end - D[0]) / 365, gap = span > 2.2 ? 12 : span > 1.1 ? 6 : 3;
    for (let m = new Date(Date.UTC(t0.getUTCFullYear(), 0, 1)); m / 864e5 <= end; m.setUTCMonth(m.getUTCMonth() + gap)) {
      const d = m / 864e5; if (d < D[0]) continue;
      s += `<line x1="${x(d)}" x2="${x(d)}" y1="${H - B}" y2="${H - B + 4}" stroke="var(--mute)"/><text x="${x(d)}" y="${H - 6}" text-anchor="middle" style="fill:var(--mute)">${gap === 12 ? m.getUTCFullYear() : date(d, { month: "short", year: "2-digit" })}</text>`;
    }
    s += `<line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" stroke="var(--mute)" stroke-width=".8"/>`;
    lv.forEach(l => { const col = l.side === "support" ? "var(--sup)" : "var(--res)";
      s += `<line x1="${L}" x2="${W - R}" y1="${y(l.v)}" y2="${y(l.v)}" stroke="${col}" stroke-width="${l.kind === "nearest" ? 1.6 : 1.1}" stroke-dasharray="${l.kind === "nearest" ? "6 4" : "2 4"}"/>`; });
    s += `<path d="M${D.map((d, i) => x(d).toFixed(1) + " " + y(V[i]).toFixed(1)).join("L")}" fill="none" stroke="var(--line)" stroke-width="1.8" stroke-linejoin="round"/>`;
    lv.forEach(l => { if (l.d >= D[0]) s += `<circle cx="${x(l.d)}" cy="${y(l.v)}" r="3.5" fill="var(--card)" stroke="${l.side === "support" ? "var(--sup)" : "var(--res)"}" stroke-width="1.6"/>`; });
    const lab = [{ v: 100, t: "Latest", col: "var(--line)" }, ...lv.map(l => ({ v: l.v, t: `${l.side === "support" ? "Support" : "Resist."} ${pct(l.v - 100)}`, col: l.side === "support" ? "var(--sup)" : "var(--res)" }))].sort((p, q) => q.v - p.v);
    lab.forEach(l => l.y = y(l.v));
    for (let k = 0; k < 60; k++) { for (let i = 1; i < lab.length; i++) { const g = 14 - (lab[i].y - lab[i - 1].y); if (g > 0) { lab[i].y += g / 2; lab[i - 1].y -= g / 2; } }
      if (lab[0].y < T + 4) lab[0].y = T + 4; if (lab.at(-1).y > H - B - 2) lab.at(-1).y = H - B - 2; }
    lab.forEach(l => s += `<path d="M${W - R + 2} ${y(l.v)}L${W - R + 12} ${l.y}" stroke="${l.col}" stroke-width="1.6" fill="none"/><text x="${W - R + 16}" y="${l.y + 4}">${l.t}</text>`);
    s += `<g id="rl-x" visibility="hidden"><line y1="${T}" y2="${H - B}" stroke="var(--mute)" stroke-width=".8"/><circle r="4" fill="var(--line)" stroke="var(--card)" stroke-width="2"/></g></g></svg><div id="rl-tip" hidden></div>`;
    $("plot").innerHTML = s;

    const cg = V.at(-1) / V[0] * 100 - 100;
    $("chg").innerHTML = `<strong>${pct(cg)}</strong> ${c.short && all ? "since " + date(D[0]) : `over ${years} year${years > 1 ? "s" : ""}`} <span class="rl-sub" style="display:inline">to ${date(end)}, without dividends</span>`;
    const none = side => c.levels.some(l => l.side === side) ? "" : `<li>No ${side}: ${side === "resistance" ? "the price is at or near its highest" : "the price is at or near its lowest"} of the period on file</li>`;
    $("lv").innerHTML = none("resistance") + c.levels.slice().sort((p, q) => q.v - p.v).map(l => `<li><i style="border-color:${l.side === "support" ? "var(--sup)" : "var(--res)"};border-top-style:${l.kind === "nearest" ? "dashed" : "dotted"}"></i>${l.kind === "nearest" ? "Nearest" : "Next"} ${l.side}: <strong>${Math.abs(l.v - 100).toFixed(1)}% ${l.v > 100 ? "above" : "below"}</strong> the latest close <span class="rl-t">(${date(l.d)})</span></li>`).join("") + none("support") + (c.note ? `<li class="rl-t">${esc(c.note)}</li>` : "");

    const svg = $("plot").firstChild, tip = $("tip"), g = $("x");
    svg.onpointermove = ev => {
      const r = svg.getBoundingClientRect(), d = D[0] + ((ev.clientX - r.left) * W / r.width - L) / (W - L - R) * (end - D[0]);
      let i = D.findIndex(k => k >= d); if (i < 0) i = D.length - 1; if (i && d - D[i - 1] < D[i] - d) i--;
      const X = x(D[i]); g.setAttribute("visibility", "visible"); g.firstChild.setAttribute("x1", X); g.firstChild.setAttribute("x2", X); g.lastChild.setAttribute("cx", X); g.lastChild.setAttribute("cy", y(V[i]));
      tip.hidden = false; tip.innerHTML = `<strong>${V[i].toFixed(1)}</strong> \u00b7 ${date(D[i])}${i < D.length - 1 ? `<br>${pct(1e4 / V[i] - 100)} since then` : ""}`;
      tip.style.left = Math.max(0, Math.min(X + 10 + tip.offsetWidth > W - R ? X - tip.offsetWidth - 10 : X + 10, W - tip.offsetWidth)) + "px";
    };
    svg.onpointerleave = () => { g.setAttribute("visibility", "hidden"); tip.hidden = true; };
  }

  // ---- the five charts below the list and the card, the same as scripts/security_charts.py; data: `more` in charts/<ticker>.json
  const yearsBack = (d, y) => { const e = new Date(d * 864e5); e.setUTCFullYear(e.getUTCFullYear() - y); return e / 864e5; };
  const ticks = (a, b, n) => { const raw = (b - a) / n, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].map(k => k * p).find(k => k >= raw), o = []; for (let v = Math.ceil(a / st) * st; v <= b; v += st) o.push(+v.toFixed(6)); return o; };

  // o: D days, S series [{v, col, dash, fill, name}], lines [{v, t}], marks (breaks), H height, base (line at that value), unit, tip(i)
  function plot(box, o) {
    const W = Math.max(box.clientWidth, 260), H = o.H, L = 38, R = o.R || 104, T = 12, B = 22, D = o.D, end = D.at(-1), clip = v => v != null;
    const all = [...o.S.flatMap(s => s.v.filter(clip)), ...(o.lines || []).map(l => l.v), ...(o.marks || []).flatMap(m => [m.p]), ...(o.base == null ? [] : [o.base])];
    const a = Math.min(...all), b = Math.max(...all), pad = (b - a) * .09 || 1, lo = a - pad, hi = b + pad;
    const x = d => L + (d - D[0]) / (end - D[0]) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B), u = o.unit || "";
    let s = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(o.label)}"><g font-size="11" fill="currentColor">`;
    for (const v of ticks(lo, hi, H < 150 ? 4 : 5)) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--soft)" stroke-width=".7"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" style="fill:var(--mute)">${String(v).replace("-", "\u2212")}${u}</text>`;
    const room = (W - L - R) / 48, months = (end - D[0]) / 30.4, gap = [1, 2, 3, 6, 12].find(g => months / g <= room) || 12, m = new Date(D[0] * 864e5);
    for (let q = new Date(Date.UTC(m.getUTCFullYear(), 0, 1)); q / 864e5 <= end; q.setUTCMonth(q.getUTCMonth() + gap)) { const d = q / 864e5; if (d >= D[0]) s += `<text x="${x(d)}" y="${H - 6}" text-anchor="middle" style="fill:var(--mute)">${date(d, { month: "short", year: "2-digit" })}</text>`; }
    s += `<line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" stroke="var(--mute)" stroke-width=".8"/>`;
    if (o.base != null) s += `<line x1="${L}" x2="${W - R}" y1="${y(o.base)}" y2="${y(o.base)}" stroke="var(--mute)" stroke-width="1"/>`;
    (o.lines || []).forEach(l => s += `<line x1="${L}" x2="${W - R}" y1="${y(l.v)}" y2="${y(l.v)}" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="6 4"/>`);
    o.S.forEach(q => { const k = q.v.map((v, i) => [v, i]).filter(p => clip(p[0])); if (!k.length) return;
      const path = "M" + k.map(([v, i]) => x(D[i]).toFixed(1) + " " + y(v).toFixed(1)).join("L");
      if (q.fill) s += `<path d="${path}L${x(D[k.at(-1)[1]]).toFixed(1)} ${y(0)}L${x(D[k[0][1]]).toFixed(1)} ${y(0)}Z" fill="${q.col}" opacity=".25"/>`;
      s += `<path d="${path}" fill="none" stroke="${q.col}" stroke-width="${q.fill ? 1.2 : 1.8}" stroke-linejoin="round"${q.dash ? ' stroke-dasharray="6 4"' : ""}/>`; });
    (o.marks || []).forEach(m => { const col = m.u ? "var(--up)" : "var(--down)", r = m.b ? 7 : 4.5, X = x(m.d), Y = y(m.p) + (m.u ? -12 : 12), k = m.u ? -1 : 1;
      s += `<line x1="${x(Math.max(m.f, D[0]))}" x2="${X}" y1="${y(m.l)}" y2="${y(m.l)}" stroke="var(--mute)" stroke-width=".9" opacity=".6"/><path d="M${X} ${Y + k * r}L${X - r} ${Y - k * r * .8}H${X + r}Z" fill="${m.r === "undone" ? "var(--card)" : col}" stroke="${col}" stroke-width="1.5"><title>Break ${m.u ? "up" : "down"}, ${date(m.d)}, ${m.r}</title></path>`; });
    const lab = [...o.S.filter(q => q.name).map(q => ({ v: q.v.findLast(clip), t: q.name, col: q.col })), ...(o.lines || []).map(l => ({ v: l.v, t: l.t, col: "var(--mute)" }))].filter(l => l.v != null).sort((p, q) => q.v - p.v);
    lab.forEach(l => l.y = y(l.v));
    for (let k = 0; k < 60; k++) for (let i = 1; i < lab.length; i++) { const g = 14 - (lab[i].y - lab[i - 1].y); if (g > 0) { lab[i].y += g / 2; lab[i - 1].y -= g / 2; } }
    lab.forEach(l => s += `<path d="M${W - R + 2} ${y(l.v)}L${W - R + 11} ${l.y}" stroke="${l.col}" stroke-width="1.6" fill="none"/><text x="${W - R + 15}" y="${l.y + 4}">${esc(l.t)}</text>`);
    box.innerHTML = s + `<line class="c" y1="${T}" y2="${H - B}" stroke="var(--mute)" stroke-width=".8" visibility="hidden"/></g></svg><div class="rm-tip" hidden></div>`;
    const svg = box.firstChild, tip = box.lastChild, c = svg.querySelector(".c");
    svg.onpointermove = ev => {
      const r = svg.getBoundingClientRect(), d = D[0] + ((ev.clientX - r.left) * W / r.width - L) / (W - L - R) * (end - D[0]);
      let i = D.findIndex(k => k >= d); if (i < 0) i = D.length - 1; const X = x(D[i]);
      c.setAttribute("x1", X); c.setAttribute("x2", X); c.setAttribute("visibility", "visible"); tip.hidden = false; tip.innerHTML = `${o.tip(i)} \u00b7 ${date(D[i])}`;
      tip.style.left = Math.max(0, Math.min(X + 10, W - tip.offsetWidth)) + "px";
    };
    svg.onpointerleave = () => { c.setAttribute("visibility", "hidden"); tip.hidden = true; };
  }

  let drawn = null;
  function more(c, msg) {
    const G = $("mgrid"), f = facts[cur], m = c && c.more; drawn = c;
    $("mname").textContent = f ? `More charts: ${f.n}` : "";
    if (!m) { $("msub").textContent = ""; G.innerHTML = `<p class="rm-none rm-full">${esc(msg)}</p>`; return; }
    const end = c.d.at(-1), D = c.d.slice(-m.avg.length), V = c.v.slice(-m.avg.length), cell = (t, full, n = 1, key = "") => { const d = document.createElement("div"); d.className = full ? "rm-full" : "";
      d.innerHTML = `<h4 class="no-anchor">${esc(t)}</h4>${'<div class="rm-p"></div>'.repeat(n)}${key ? `<p class="rm-key">${key}</p>` : ""}`; G.append(d); return d.querySelectorAll(".rm-p"); };
    $("msub").textContent = `Closes to ${date(end)}. Context only, not part of the score.`; G.innerHTML = "";
    const since = (d, want) => d > want + 10 ? `since ${date(d)}` : null;
    if (m.rel) {
      const vs = (from, title) => {
        let i = m.rel.d.findLastIndex(d => d <= from); if (i < 0) i = 0;
        const Q = m.rel.d.slice(i), s = m.rel.s.slice(i).map(v => v / m.rel.s[i] * 100), b = m.rel.b.slice(i).map(v => v / m.rel.b[i] * 100), t = since(Q[0], from) || title;
        const [p] = cell(`Against the S&P 500, ${t}`);
        plot(p, { D: Q, H: 240, R: 112, base: 100, label: `${f.n} ${pct(s.at(-1) - 100)}, S&P 500 ${pct(b.at(-1) - 100)}, ${t}`, tip: k => `${esc(c.t)} <strong>${pct(s[k] - 100)}</strong>, S&P 500 <strong>${pct(b[k] - 100)}</strong>`,
          S: [{ v: b, col: "var(--spx)", name: `S&P 500 ${pct(b.at(-1) - 100)}` }, { v: s, col: "var(--line)", name: `${c.t} ${pct(s.at(-1) - 100)}` }] });
      };
      vs(Date.UTC(new Date(end * 864e5).getUTCFullYear() - 1, 11, 31) / 864e5, "year to date"); vs(yearsBack(end, 2), "last 2 years");
    } else G.innerHTML = `<p class="rm-none rm-full">The comparison with the S&amp;P 500 for this new name follows with a later weekly update.</p>`;
    const gap = V.map((v, i) => m.avg[i] == null ? null : (v / m.avg[i] - 1) * 100), has = gap.some(g => g != null);
    const [p1, p2] = cell("Price against its 52-week average", true, has ? 2 : 1, has ? "Below: distance from the average." : "Fewer than 200 closes: no 52-week average yet.");
    plot(p1, { D, H: 250, label: `Price and 52-week average, latest close 100${has ? `, average ${m.avg.at(-1).toFixed(0)}` : ""}`, tip: k => `Price <strong>${V[k].toFixed(1)}</strong>${m.avg[k] == null ? "" : `, average <strong>${m.avg[k].toFixed(1)}</strong>`}`,
      S: [...(has ? [{ v: m.avg, col: "var(--mute)", dash: 1, name: `Average ${m.avg.at(-1).toFixed(0)}` }] : []), { v: V, col: "var(--line)", name: "Latest 100" }] });
    if (has) plot(p2, { D, H: 120, base: 0, unit: "%", label: `Distance from the average, now ${pct(gap.at(-1))}`, tip: k => gap[k] == null ? "No average yet" : `<strong>${pct(gap[k])}</strong> from the average`, S: [{ v: gap, col: "var(--line)", fill: 1, name: pct(gap.at(-1)) }] });
    const near = c.levels.filter(l => l.kind === "nearest").map(l => ({ v: l.v, t: `${l.side === "support" ? "Support" : "Resist."} ${pct(l.v - 100)}` }));
    for (const [y, w] of [[1, "last 52 weeks"], [2, "last 2 years"]]) {
      const from = yearsBack(end, y), i = Math.max(0, D.findIndex(d => d >= from)), Q = D.slice(i), v = V.slice(i), e = m.br[y], n = up => e.filter(k => k.u === up).length, un = e.filter(k => k.r === "undone").length;
      const [p] = cell(`Support, resistance and breaks, ${since(Q[0], from) || w}`, true, 1, `<span style="color:var(--up)">\u25b2</span> ${n(true)} up, <span style="color:var(--down)">\u25bc</span> ${n(false)} down, ${un} undone (hollow).${m.vol ? " Large mark: volume at least 1.5 times the average." : ""}${y === 2 ? " Larger swings only." : ""}`);
      plot(p, { D: Q, H: 270, lines: near, marks: e, label: `Price ${w}, latest close 100, ${n(true)} breaks up and ${n(false)} down, ${un} undone`, tip: k => `<strong>${v[k].toFixed(1)}</strong>`, S: [{ v, col: "var(--line)", name: "Latest 100" }] });
    }
  }
  let mw = 0; new ResizeObserver(() => { const n = $("mgrid").clientWidth; if (n !== mw) { mw = n; if (drawn) more(drawn); } }).observe($("mgrid"));

  const narrow = () => matchMedia("(max-width: 991px)").matches || root.classList.contains("wide");
  document.addEventListener("click", ev => {
    const p = ev.target.closest(".rl-pick"), r = ev.target.closest("#rl tbody tr"), t = p ? p.dataset.t : r && r.dataset.t;
    if (!t) return;
    select(t); if (!r || narrow()) $("card").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  });
  root.querySelectorAll("th button").forEach((b, i) => b.onclick = () => {
    const th = b.parentNode, text = isNaN(parseFloat(rows[0].cells[i].dataset.v)), old = th.getAttribute("aria-sort"), up = old ? old === "descending" : text;
    root.querySelectorAll("th").forEach(h => h.removeAttribute("aria-sort")); th.setAttribute("aria-sort", up ? "ascending" : "descending");
    const v = r => r.cells[i].dataset.v;
    rows.sort((p, q) => { const a = v(p), z = v(q); if (a === "" || z === "") return (a === "") - (z === ""); return (up ? 1 : -1) * (text ? a.localeCompare(z) : a - z); });
    body.append(...rows); steps();
  });
  $("q").oninput = $("s").onchange = $("m").onchange = filter;
  $("prev").onclick = () => step(-1); $("next").onclick = () => step(1);
  $("w").onclick = () => { $("w").setAttribute("aria-pressed", root.classList.toggle("wide")); draw(); };
  root.querySelectorAll("[data-y]").forEach(b => b.onclick = () => { years = +b.dataset.y; root.querySelectorAll("[data-y]").forEach(o => o.setAttribute("aria-pressed", o === b)); draw(); });
  let w = 0; new ResizeObserver(() => { const n = $("plot").clientWidth; if (n !== w) { w = n; draw(); } }).observe($("plot"));
  filter();
  const want = new URLSearchParams(location.search).get("stock");
  select(facts[want] ? want : rows[0].dataset.t, false);
})();
