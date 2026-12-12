// The Dossier prototype. Query: ?s=win|loss|auto|story|orientation|ladder &theme=light|dark &open=report|payroll|table
// &notes=1 (study annotations) &bare=1 (hide the study bar, for screenshots).
(function () {
  const q = new URLSearchParams(location.search);
  const STATES = { win: "Win", loss: "Loss", auto: "Auto win", story: "Story bout", orientation: "Orientation", ladder: "Ladder bout" };
  const key = STATES[q.get("s")] ? q.get("s") : "win";
  const d = window.DOSSIER[key];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // theme: query, else the device setting
  const theme = q.get("theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.dataset.theme = theme;
  if (q.get("bare")) document.body.classList.add("bare");
  if (q.get("notes")) document.body.classList.add("notes");
  document.body.dataset.outcome = d.outcome;
  document.body.dataset.state = key;

  // ---------- study bar ----------
  const nav = $("study-states");
  for (const [k, label] of Object.entries(STATES)) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.setAttribute("aria-pressed", String(k === key));
    b.onclick = () => { q.set("s", k); q.delete("open"); location.search = q; };
    nav.append(b);
  }
  $("study-theme").onclick = () => { q.set("theme", theme === "dark" ? "light" : "dark"); location.search = q; };
  $("study-notes").onclick = () => document.body.classList.toggle("notes");

  // ---------- top line ----------
  $("ds-mode").textContent = d.mode;
  $("ds-detail").textContent = d.modeDetail;
  $("ds-case").textContent = "Case " + d.report.code.split(" · ")[1];

  // ---------- the player's card (placeholder for the new Fighter face) ----------
  const y = d.you;
  const stamp = {
    won: { kind: "won", big: "WON", small: "CERTIFIED" },
    lost: { kind: "lost", big: "K.O.", small: "FILED" },
  }[d.outcome];
  if (key === "orientation") Object.assign(stamp, { kind: "oriented", big: "ORIENTED", small: "DAY ONE" });
  if (key === "ladder") Object.assign(stamp, { kind: "cleared", big: "CLEARED", small: "STOP 3" });
  $("ds-card").innerHTML = `
    <article class="fcard" aria-label="${esc(y.name)}, your fighter. ${y.hp} HP, ${y.atk} Attack, ${y.def} Defense, ${y.speed} Speed. ${esc(y.belt)}, level ${y.level}.">
      <div class="fcard-head" aria-hidden="true">
        <span class="fcard-badge">${y.hp}<small>HP</small></span>
        <p class="fcard-name">${esc(y.name)}<span class="fcard-belt">${esc(y.belt)} · Lv ${y.level}</span></p>
      </div>
      <div class="fcard-art" aria-hidden="true"><img src="${y.art}" alt=""></div>
      <div class="fcard-rail" aria-hidden="true">
        <span>${y.atk}<small>ATTACK</small></span><span>${y.def}<small>DEFENSE</small></span><span>${y.speed}<small>SPEED</small></span>
      </div>
      <span class="fcard-ph" aria-hidden="true">New Fighter face here</span>
    </article>
    <span class="stamp" data-kind="${stamp.kind}" aria-hidden="true"><span><b>${stamp.big}</b><small>${stamp.small}</small></span></span>
    ${d.by === "auto" ? '<span class="auto-tape" aria-hidden="true">Auto played</span>' : ""}`;

  // ---------- verdict ----------
  const rounds = d.report.hp.you.length - 1;
  $("ds-h1").textContent = d.headline;
  $("ds-sub").textContent = d.sub;
  $("ds-vs").innerHTML = `<img src="${d.them.art}" alt=""><span>vs <b>${esc(d.them.name)}</b></span>${d.outcome === "won" ? '<span class="ko">K.O.</span>' : ""}`;
  $("ds-banter-text").textContent = d.banter.text;
  $("ds-banter-by").textContent = d.banter.by;

  // ---------- 2x2 numbers ----------
  $("ds-numbers").innerHTML = d.numbers.map((n) => `
    <div class="num"><dt>${esc(n.label)}</dt><dd class="v">${esc(n.value)}${n.unit ? `<small>${esc(n.unit)}</small>` : ""}</dd>${n.note ? `<dd class="n">${esc(n.note)}</dd>` : ""}</div>`).join("");

  // ---------- payroll slip ----------
  const p = d.pay;
  let slip = `<span class="slip-row"><span class="slip-label">Payroll</span><span class="slip-merit"><span id="merit-count">+${p.merit}</span> <small>Merit</small></span>`;
  slip += p.extras.map((x) => `<span class="chip">${esc(x)}</span>`).join("");
  slip += `<span class="slip-more">Details ›</span></span>`;
  if (p.split) {
    const tot = p.split.level + p.split.only;
    slip += `<span class="split" style="--a:${Math.max(p.split.level / tot, .06)}fr;--b:${p.split.only / tot}fr" aria-hidden="true"><i class="to-level"></i><i class="merit-only"></i></span>
      <span class="split-key"><span><i class="to-level" style="background:var(--pf-brass)"></i><b>${p.split.level}</b> toward your level</span><span><i style="border:1px solid var(--pf-line-strong);background:repeating-linear-gradient(135deg,var(--pf-line-strong) 0 2px,transparent 2px 5px)"></i><b>${p.split.only}</b> Merit only</span></span>
      <span class="meter-cap"><span>${esc(p.split.timesheet)}</span></span>`;
  } else if (p.levelUp) {
    slip += `<span class="levelup">${esc(p.levelUp.name)} reached · see what's new</span>`;
  } else {
    const L = p.level, before = Math.max(L.now - L.gained, 0);
    slip += `<span class="meter" aria-hidden="true"><i style="width:${(L.now / L.next) * 100}%" class="gain"></i><i style="width:${(before / L.next) * 100}%"></i></span>
      <span class="meter-cap"><span><b>${esc(L.name)}</b> · +${L.gained} toward your level</span><span>${L.now} / ${L.next}</span></span>`;
  }
  const slipEl = $("ds-slip");
  slipEl.innerHTML = slip;
  slipEl.setAttribute("aria-label", `Payroll: plus ${p.merit} Merit${p.extras.length ? ", " + p.extras.join(", ") : ""}${p.split ? `. ${p.split.level} toward your level, ${p.split.only} Merit only` : ""}${p.levelUp ? `. ${p.levelUp.name} reached` : ""}. Open the payroll details.`);

  // count-up: motion only, and it never moves the layout (tabular figures, final width reserved)
  if (!reduced && !q.get("open")) {
    const el = $("merit-count"); const t0 = performance.now(); const dur = 900;
    el.style.minWidth = el.offsetWidth + "px"; el.style.display = "inline-block";
    const tick = (t) => { const k = Math.min((t - t0) / dur, 1); el.textContent = "+" + Math.round(p.merit * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }

  // ---------- Incident Report folder ----------
  $("ds-folder-kicker").textContent = d.teaserIsSensei ? "Sensei's Review" : "What decided it";
  $("ds-teaser").textContent = d.teaser;
  $("ds-folder").setAttribute("aria-label", `Open the Incident Report. ${d.teaser}`);

  // ---------- dock: exactly one primary ----------
  $("ds-dock").innerHTML = `<button type="button" class="btn btn-primary" data-toast="Prototype: ${esc(d.primary.label)}. ${esc(d.primary.hint || "")}">${esc(d.primary.label)}${d.primary.arrow ? ' <span class="arrow" aria-hidden="true">→</span>' : ""}</button>` +
    d.secondary.map((s) => `<button type="button" class="btn btn-ghost" data-toast="Prototype: ${esc(s.label)}.">${esc(s.label)}</button>`).join("");

  // ---------- Incident Report sheet ----------
  const r = d.report;
  $("ir-code").textContent = "· " + r.code;
  $("ir-decided").textContent = r.decided;
  $("ir-turns").innerHTML = r.turning.map((t) => `
    <li class="turn${t.key ? " key" : ""}"><span class="r" aria-label="Round ${t.round}">R${t.round}</span>
      <span class="t">${t.key ? '<span class="tag">Turning point</span>' : ""}${esc(t.text)}</span><span class="d">${esc(t.delta)}</span></li>`).join("");
  drawChart(r.hp, d.them.name);
  $("ir-legend").innerHTML = `<span><svg width="26" height="8" aria-hidden="true"><line x1="1" y1="4" x2="25" y2="4" stroke="var(--pf-chart-you)" stroke-width="3" stroke-linecap="round"/></svg>You · ${esc(y.name)}</span>
    <span><svg width="26" height="8" aria-hidden="true"><line x1="1" y1="4" x2="25" y2="4" stroke="var(--pf-chart-them)" stroke-width="3" stroke-dasharray="6 4"/></svg>Them · ${esc(d.them.name)}</span>`;
  $("ir-table").innerHTML = `<table><caption class="sr-only">HP after each round</caption><thead><tr><th scope="col">Round</th><th scope="col">You</th><th scope="col">Them</th></tr></thead><tbody>${r.hp.you.map((v, i) => `<tr><th scope="row">${i === 0 ? "Start" : i}${i === r.hp.turn ? " · turning point" : ""}</th><td>${v}</td><td>${r.hp.them[i]}</td></tr>`).join("")}</tbody></table>`;
  const tt = $("ir-table-toggle");
  tt.onclick = () => { const open = tt.getAttribute("aria-expanded") !== "true"; tt.setAttribute("aria-expanded", String(open)); $("ir-table").hidden = !open; tt.textContent = open ? "Hide the table" : "Show as a table"; };

  const b = r.best;
  $("ir-best").innerHTML = `
    <div class="acard" role="img" aria-label="${esc(b.name)}: Attack, ${b.power} ${b.word}, ${b.zone}">
      <span class="acard-spine" aria-hidden="true">ATTACK</span>
      <span class="acard-body" aria-hidden="true">
        <span class="acard-badge"><svg viewBox="0 0 40 42"><path class="burst-edge" d="${burst(20, 21, 20, 13.5, 12)}"/><path class="burst" d="${burst(20, 21, 17.6, 11.6, 12)}"/></svg><b>${b.power}</b></span>
        <span class="acard-word">${b.word}<br>${b.zone}</span>
        <span class="acard-name">${esc(b.name)}</span>
      </span>
    </div>
    <div><p class="best-name">${esc(b.name)}</p><p class="best-line">${esc(b.line)}</p></div>`;

  $("ir-tape").innerHTML = `<div class="tape-head" aria-hidden="true"><span>You</span><span></span><span></span><span></span><span>Them</span></div>` +
    r.tape.map(([label, a, c]) => {
      const m = Math.max(a, c, 1);
      return `<div class="tape-row" role="group" aria-label="${esc(label)}: you ${a}, them ${c}">
        <span class="val" aria-hidden="true">${a}</span><span class="bar you" aria-hidden="true"><i style="width:${(a / m) * 100}%"></i></span>
        <span class="lbl" aria-hidden="true">${esc(label)}</span>
        <span class="bar them" aria-hidden="true"><i style="width:${(c / m) * 100}%"></i></span><span class="val them" aria-hidden="true">${c}</span></div>`;
    }).join("") + `<p class="tape-note">Each row is scaled to its own bigger number, so 0 shows as no bar.</p>`;

  if (r.sensei.length) {
    $("ir-sensei").innerHTML = r.sensei.map((s) => `<li class="${s.kind}"><span class="ic" aria-hidden="true">${s.kind === "praise" ? "✓" : "!"}</span><span><span class="sr-only">${s.kind === "praise" ? "Well done: " : "Note: "}</span>${esc(s.text)}</span></li>`).join("");
  } else {
    $("ir-sensei-sec").innerHTML = `<h3>Sensei's Review</h3><p class="sensei-none">Auto played every turn, so there is nothing of yours to review. Sensei reviews the matches you play yourself.</p>`;
  }
  // "On the record": the banter is always filed here too (on short phones the dossier hides it)
  const rec = document.createElement("section");
  rec.className = "ir-sec";
  rec.innerHTML = `<h3>On the record</h3><figure class="banter" style="display:block"><blockquote>${esc(d.banter.text)}</blockquote><figcaption>${esc(d.banter.by)}</figcaption></figure>`;
  document.querySelector("#report .sheet-scroll").append(rec);

  // ---------- payroll sheet ----------
  $("pf-h").textContent = `+${p.merit} Merit${p.extras.length ? " · " + p.extras.join(" · ") : ""}`;
  let pf = `<ul class="pf-lines">${p.lines.map(([l, v]) => `<li><span>${esc(l)}</span><b>${v > 0 ? "+" : "−"}${Math.abs(v)}</b></li>`).join("")}<li class="total"><span>Merit</span><b>+${p.merit}</b></li></ul>`;
  if (p.split) {
    pf += `<div class="pf-box"><h3>Where it goes</h3>
      <span class="split" style="--a:${Math.max(p.split.level / (p.split.level + p.split.only), .06)}fr;--b:${p.split.only / (p.split.level + p.split.only)}fr" aria-hidden="true"><i class="to-level"></i><i class="merit-only"></i></span>
      <p><b>${p.split.level} toward your level.</b> <b>${p.split.only} Merit only:</b> you can spend it in the Supply Cabinet, but it does not move your Clearance Level. Play a match yourself and all of it counts.</p>
      <p>${esc(p.split.timesheet)}. Auto pay stops for the day at 750.</p></div>`;
  } else {
    pf += `<div class="pf-box"><h3>Clearance Level</h3><p>All ${p.merit} Merit counts toward your level. Playing yourself counts in full.</p></div>`;
  }
  if (p.levelUp) {
    pf += `<div class="pf-box"><h3>${esc(p.levelUp.name)} reached</h3><p>Now open to you (they wait until you leave this result):</p><ul>${p.levelUp.unlocks.map((u) => `<li>${esc(u)}</li>`).join("")}</ul><p><b>${esc(p.levelUp.bonus)}</b></p></div>`;
  }
  $("pf-body").innerHTML = pf;

  // ---------- dialogs ----------
  const open = (id) => { const dlg = $(id); if (!dlg.open) dlg.showModal(); };
  $("ds-folder").onclick = () => open("report");
  slipEl.onclick = () => open("payroll");
  document.querySelectorAll("[data-open]").forEach((el) => (el.onclick = () => open(el.dataset.open)));
  document.querySelectorAll("dialog").forEach((dlg) => {
    dlg.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) dlg.close(); else if (e.target === dlg) dlg.close(); });
  });

  // ---------- toast ----------
  let tt2;
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-toast]"); if (!t) return;
    const el = $("toast"); el.textContent = t.dataset.toast; el.classList.add("show");
    clearTimeout(tt2); tt2 = setTimeout(() => el.classList.remove("show"), 2600);
  });

  // ---------- first focus: the verdict, so a screen reader hears it first ----------
  if (q.get("open") === "report" || q.get("open") === "table") { open("report"); if (q.get("open") === "table") tt.click(); }
  else if (q.get("open") === "payroll") open("payroll");
  else $("ds-h1").focus({ preventScroll: true });

  // ---------- helpers ----------
  function burst(cx, cy, ro, ri, n) {
    let s = "";
    for (let i = 0; i < n * 2; i++) {
      const a = (Math.PI * i) / n - Math.PI / 2, rr = i % 2 ? ri : ro;
      s += (i ? "L" : "M") + (cx + rr * Math.cos(a)).toFixed(1) + " " + (cy + rr * Math.sin(a)).toFixed(1);
    }
    return s + "Z";
  }

  function drawChart(hp, themName) {
    const W = 340, H = 170, L = 28, R = 64, T = 22, B = 26;
    const n = hp.you.length - 1, max = Math.max(...hp.you, ...hp.them);
    const x = (i) => L + ((W - L - R) * i) / n, yv = (v) => T + (H - T - B) * (1 - v / max);
    const path = (arr) => arr.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${yv(v).toFixed(1)}`).join("");
    const ticks = [0, Math.round(max / 2), max];
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="HP after each round. You end on ${hp.you[n]}, they end on ${hp.them[n]}. Turning point in round ${hp.turn}.">`;
    s += ticks.map((t) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${yv(t)}" y2="${yv(t)}"/><text class="axis-t" x="${L - 6}" y="${yv(t) + 4}" text-anchor="end">${t}</text>`).join("");
    for (let i = 0; i <= n; i++) if (n <= 8 || i === n || (i % 2 === 0 && i < n - 1)) s += `<text class="axis-t" x="${x(i)}" y="${H - 6}" text-anchor="middle">${i === 0 ? "Start" : "R" + i}</text>`;
    const tx = x(hp.turn), anchorEnd = tx > (W - R) * 0.62;
    s += `<line class="tp-line" x1="${tx}" x2="${tx}" y1="${T - 6}" y2="${H - B}"/><text class="tp-t" x="${anchorEnd ? tx - 5 : tx + 5}" y="${T - 9}" text-anchor="${anchorEnd ? "end" : "start"}">Turning point</text>`;
    s += `<path d="${path(hp.them)}" class="s-them" fill="none" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    s += `<path d="${path(hp.you)}" class="s-you" fill="none" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    s += `<circle class="dot-them" cx="${x(n)}" cy="${yv(hp.them[n])}" r="5"/><circle class="dot-you" cx="${x(n)}" cy="${yv(hp.you[n])}" r="5"/>`;
    // end labels, nudged apart when the two ends sit close
    let ya = yv(hp.you[n]) + 4, yb = yv(hp.them[n]) + 4;
    if (Math.abs(ya - yb) < 16) { const mid = (ya + yb) / 2; if (hp.you[n] >= hp.them[n]) { ya = mid - 8; yb = mid + 8; } else { ya = mid + 8; yb = mid - 8; } }
    s += `<text class="end-t" x="${x(n) + 10}" y="${ya}">You ${hp.you[n]}</text><text class="end-t" x="${x(n) + 10}" y="${yb}">Them ${hp.them[n]}</text>`;
    s += `<line class="hover-line" id="hv" x1="0" x2="0" y1="${T}" y2="${H - B}" visibility="hidden"/>`;
    s += `<rect id="hit" x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent"/></svg><div class="tip" id="tip" hidden></div>`;
    const box = $("ir-chart"); box.innerHTML = s;
    const svg = box.querySelector("svg"), tip = $("tip"), hv = $("hv");
    const move = (e) => {
      const pt = svg.getBoundingClientRect(), k = W / pt.width;
      const i = Math.max(0, Math.min(n, Math.round(((e.clientX - pt.left) * k - L) / ((W - L - R) / n))));
      hv.setAttribute("x1", x(i)); hv.setAttribute("x2", x(i)); hv.setAttribute("visibility", "visible");
      tip.hidden = false; tip.textContent = `${i === 0 ? "Start" : "Round " + i}: you ${hp.you[i]}, them ${hp.them[i]}`;
      tip.style.left = (x(i) / k) + "px"; tip.style.top = (Math.min(yv(hp.you[i]), yv(hp.them[i])) / k) + "px";
    };
    svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerleave", () => { tip.hidden = true; hv.setAttribute("visibility", "hidden"); });
  }
})();
