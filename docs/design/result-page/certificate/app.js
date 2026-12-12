/* The Certificate: a clickable static prototype. One document, folds that open in place, one pinned next step.
   No timers change what is on screen; the only motion is a stamp, a receipt sliding in and a count-up. */
(function () {
  const q = new URLSearchParams(location.search);
  const root = document.documentElement;
  const reduced = () => root.dataset.motion === "reduced";
  const key = SCENARIOS[q.get("s")] ? q.get("s") : "win";
  const S = SCENARIOS[key];
  const R = REPORTS[key];
  const you = FIGHTERS[S.you], them = FIGHTERS[S.them];
  const rounds = R.you.length - 1;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const icon = (id, cls = "") => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
  const plain = (html) => html.replace(/<[^>]+>/g, "");

  /* ---------- pieces ---------- */
  function fighterCard(f, opts = {}) {
    return `
      <div class="fcard" role="img" aria-label="${esc(f.name)}, ${f.hp} HP, ${f.atk} Attack, ${f.def} Defense, ${f.speed} Speed">
        <div class="fcard-edge"></div>
        <div class="fcard-paper">
          <div class="fcard-spine"><span>FIGHTER</span></div>
          <div class="fcard-head">
            <div class="fcard-badge"><b>${f.hp}</b><small>HP</small></div>
            <div><div class="fcard-name">${esc(f.name)}</div><span class="fcard-belt">${esc(f.belt)}</span></div>
          </div>
          <div class="fcard-art"><img src="${f.art}" alt=""></div>
          <div class="fcard-rail"><span><b>${f.atk}</b>ATK</span><span><b>${f.def}</b>DEF</span><span><b>${f.speed}</b>SPEED</span></div>
          <p class="fcard-power">${esc(f.power)}</p>
        </div>
      </div>
      ${opts.auto ? `<span class="auto-tape">Auto played</span>` : ""}
      <div class="ph-note"><span>New character face · placeholder</span></div>`;
  }

  function stamp(st) {
    return `
      <div class="stamp" data-tone="${st.tone}" aria-hidden="true">
        <svg viewBox="0 0 86 86">
          <defs>
            <path id="arc-top" d="M 15 43 A 28 28 0 0 1 71 43"/>
            <path id="arc-bot" d="M 12 43 A 31 31 0 0 0 74 43"/>
          </defs>
          <circle class="ring" cx="43" cy="43" r="41"/>
          <circle class="ring-in" cx="43" cy="43" r="35"/>
          <text><textPath href="#arc-top" startOffset="50%" text-anchor="middle">${st.top}</textPath></text>
          <text class="core" x="43" y="49" text-anchor="middle">${st.core}</text>
          <text><textPath href="#arc-bot" startOffset="50%" text-anchor="middle">${st.bottom}</textPath></text>
        </svg>
      </div>`;
  }

  function facts() {
    const F = S.facts;
    if (S.outcome === "loss") {
      return `
        <div class="fact"><dt>His HP left</dt><dd>${F.theirLeft}<small> / ${them.hp}</small></dd>
          <span class="hp-bar" aria-hidden="true"><i style="width:${(F.theirLeft / them.hp) * 100}%"></i></span></div>
        <div class="fact"><dt>You dealt</dt><dd>${F.dealt}<small> damage</small></dd></div>
        ${vsChip(F.theirNote)}`;
    }
    return `
      <div class="fact"><dt>HP left</dt><dd>${F.hpLeft}<small> / ${you.hp}</small></dd>
        <span class="hp-bar" aria-hidden="true"><i style="width:${(F.hpLeft / you.hp) * 100}%"></i></span></div>
      <div class="fact big"><dt>Biggest round</dt><dd>${F.biggest.n}</dd><span class="sub">${esc(F.biggest.what)}</span></div>
      ${vsChip(F.theirNote)}`;
  }
  const vsChip = (note) => `
    <div class="vs-chip fact"><img src="${them.art}" alt=""><div><span class="who">vs ${esc(them.name)}</span><span class="how">${esc(note)}</span></div></div>`;

  function levelMeter(L, gainFrom) {
    const span = L.next - L.prev;
    const a = ((L.before - L.prev) / span) * 100, b = ((L.after - L.prev) / span) * 100;
    const ticks = [25, 50, 75].map((t) => `<i class="tick" style="left:${t}%"></i>`).join("");
    return `
      <div class="level">
        <div class="level-row"><b>Clearance Level ${L.n}</b><span>${(L.after - L.prev).toLocaleString()} / ${span.toLocaleString()} to Level ${L.nextN}</span></div>
        <div class="meter" role="img" aria-label="Level ${L.n}: ${L.after - L.prev} of ${span} toward Level ${L.nextN}, ${L.after - L.before} from this match">
          <i class="before" style="width:${a}%"></i>
          <i class="gain" style="left:${a}%;width:${Math.max(b - a, 1.2)}%"></i>${ticks}
        </div>
      </div>`;
  }

  function receipt() {
    const P = S.payroll;
    const lines = P.lines.map(([l, v, cls]) => `<li class="${cls || ""}"><span>${esc(l)}</span><span>${esc(v)}</span></li>`).join("");
    const split = P.split ? `
      <div class="split">
        <div class="split-bar" role="img" aria-label="${P.split.counted} Merit toward your level, ${P.split.only} Merit only">
          <i class="counted" style="width:${(P.split.counted / P.merit) * 100}%"></i><i class="only"></i></div>
        <div class="split-legend">
          <span><b>${P.split.counted}</b>toward your level</span>
          <span class="r"><b>${P.split.only}</b>Merit only</span>
        </div>
        <p class="split-why">${esc(P.split.why)}</p>
        ${P.nudge ? `<p class="nudge">${P.nudge}</p>` : ""}
      </div>` : `<p class="level-note"><strong>All ${P.merit} Merit counts toward your level.</strong> Playing yourself counts in full.</p>`;
    const promoted = P.promoted ? `
      <div class="promoted">
        <span class="medal" aria-hidden="true">LVL<br>${P.promoted.n}</span>
        <p><b>Promoted to Clearance Level ${P.promoted.n}</b>${esc(P.promoted.opened)}</p>
      </div>` : "";
    return `
      <section class="receipt-wrap" aria-labelledby="pay-h">
        <span class="staple" aria-hidden="true"></span>
        <div class="receipt">
          <div class="receipt-head"><h2 class="eyebrow" id="pay-h">Payroll · Form PF-1</h2><span class="paid" aria-hidden="true">PAID</span></div>
          <p class="total"><span class="merit" aria-hidden="true" data-to="${P.merit}">+${P.merit}</span><span class="unit" aria-hidden="true">Merit</span><span class="sr-only">Paid ${P.merit} Merit</span></p>
          ${P.chips.length ? `<ul class="chips">${P.chips.map(([k, t]) => `<li class="chip ${k}">${esc(t)}</li>`).join("")}</ul>` : ""}
          ${split}
          ${promoted}
          ${levelMeter(P.level)}
          <button type="button" class="lines-toggle" aria-expanded="false" aria-controls="pay-lines">How it adds up ${icon("i-chev")}</button>
          <ul class="lines" id="pay-lines" hidden>${lines}<li class="sum"><span>Paid</span><span>${P.merit} Merit</span></li></ul>
        </div>
      </section>`;
  }

  /* ---------- folds ---------- */
  const FOLD_META = {
    replay: { t: "Instant Replay", ico: "i-play", s: () => `Watch it back · ${rounds} rounds · about ${rounds * 8} s` },
    comic: { t: "K.O. Comic", ico: "i-comic", s: () => `4 panels · ${comic()[1].cap.split(" · ")[0].toLowerCase().replace(/^./, (c) => c.toUpperCase())}` },
    report: { t: "Incident Report", ico: "i-chart", s: () => `What decided it: ${plain(R.decided).replace(/^Round (\d+)\./, "round $1.").split(". ").slice(0, 2).join(". ")}` },
    review: { t: "Sensei's Review", ico: "i-sensei", s: () => { const n = REVIEWS[key].notes.length; return `${n} thing${n > 1 ? "s" : ""} to file away`; } },
  };
  const comic = () => COMICS[`${S.you}_${S.them}`];

  function foldShell(k) {
    const m = FOLD_META[k];
    return `
      <section class="fold" data-k="${k}" id="fold-${k}">
        <h2 style="margin:0">
          <button type="button" class="fold-head" aria-expanded="false" aria-controls="body-${k}" id="head-${k}">
            <span class="ico" aria-hidden="true">${icon(m.ico)}</span>
            <span><span class="t">${m.t}</span><span class="s">${esc(m.s())}</span></span>
            ${icon("i-chev", "chev")}
          </button>
        </h2>
        <div class="fold-body" id="body-${k}" role="region" aria-labelledby="head-${k}" hidden></div>
      </section>`;
  }

  const BODIES = {
    replay: () => `
      <div class="reel">
        <img src="${you.art}" alt="">
        <span class="vs" aria-hidden="true">VS</span>
        <img class="flip" src="${them.art}" alt="">
        <button type="button" class="play" data-go="replay" aria-label="Watch the replay">${icon("i-play")}</button>
      </div>
      <div class="reel-meta"><span>Plays like the Ladder's bout reel. 2× speed, skip to the end.</span>
        <button type="button" class="btn" data-go="copy">Copy replay link</button></div>`,
    comic: () => `<div class="comic">${comic().map((p, i) => `
        <figure class="panel${p.closed ? " closed" : ""}" style="margin:0">
          <img class="${p.flip ? "flip" : ""}" src="${p.img}" alt="">
          <figcaption class="cap">${esc(p.cap)}</figcaption>
          ${p.sfx ? `<span class="sfx" aria-hidden="true">${esc(p.sfx)}</span>` : ""}
        </figure>`).join("")}</div>`,
    review: () => { const V = REVIEWS[key]; return `
      <div class="review"><img src="art/sensei-ducktape.webp" alt="">
        <div><ol>${V.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ol><p class="praise">${esc(V.praise)}</p></div></div>`; },
    report: () => `
      <div class="decided"><p class="eyebrow">What decided it</p><p>${R.decided}</p></div>
      <div class="ir-grid">
        <div class="ir-block">
          <h3>HP after each round</h3>
          <ul class="legend"><li><i style="--c:var(--pf-chart-you)"></i>You</li><li><i class="dash" style="--c:var(--pf-chart-them)"></i>${esc(them.name)}</li></ul>
          <div class="chart" id="hp-chart"></div>
          <button type="button" class="table-toggle" aria-expanded="false" aria-controls="hp-table">Show as a table</button>
          <div id="hp-table" hidden>${hpTable()}</div>
        </div>
        <div class="ir-block">
          <h3>Tale of the tape</h3>
          <p class="cap">Each row compares the two of you. The longer bar did more.</p>
          ${tape()}
        </div>
        <div class="ir-block">
          <h3>Your damage by card</h3>
          ${cardsList()}
        </div>
        <div class="ir-block">
          <button type="button" class="more-toggle" aria-expanded="false" aria-controls="ir-more">More from the file ${icon("i-chev")}</button>
          <div id="ir-more" hidden>
            <h3 style="margin-top:8px">Damage by round</h3>${roundsTable()}
            <h3 style="margin-top:16px">Where the hits landed</h3>${zonesTable()}
          </div>
        </div>
      </div>
      <div class="ir-actions"><button type="button" class="btn" data-go="open-replay">${icon("i-play")}Watch the replay</button></div>`,
  };

  function tape() {
    const rows = R.tape.map(([what, a, b]) => {
      const max = Math.max(a, b) || 1;
      return `<li aria-label="${what}: you ${a}, ${them.name} ${b}">
        <span class="side you" aria-hidden="true"><span class="n"${a > b ? ' style="color:var(--pf-ink)"' : ' style="color:var(--pf-muted)"'}>${a}</span><span class="bar" style="--c:var(--pf-chart-you);width:calc((100% - 30px) * ${a / max})"></span></span>
        <span class="what" aria-hidden="true">${what}</span>
        <span class="side them" aria-hidden="true"><span class="bar" style="--c:var(--pf-chart-them);width:calc((100% - 30px) * ${b / max})"></span><span class="n"${b > a ? ' style="color:var(--pf-ink)"' : ' style="color:var(--pf-muted)"'}>${b}</span></span>
      </li>`;
    }).join("");
    return `<div class="tape-head" aria-hidden="true"><span>You</span><span></span><span>${esc(them.name.split(" ").pop())}</span></div><ul class="tape">${rows}</ul>`;
  }
  function cardsList() {
    const max = Math.max(...R.cards.map((c) => c[1]));
    return `<ul class="cards-list">${R.cards.map(([n, v]) => `<li><span>${esc(n)}</span><span class="b" style="width:${(v / max) * 100}%" aria-hidden="true"></span><span class="v">${v}</span></li>`).join("")}</ul>`;
  }
  const table = (head, rows) => `<table class="data"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join("")}</tr>`).join("")}</tbody></table>`;
  const hpTable = () => table(["Round", "You", "Them"], R.you.map((v, i) => [i ? `Round ${i}` : "Start", v, R.them[i]]));
  const roundsTable = () => table(["Round", "You dealt", "They dealt"], R.you.slice(1).map((v, i) => [`Round ${i + 1}`, R.them[i] - R.them[i + 1], R.you[i] - v]));
  const zonesTable = () => table(["Zone", "Your hits", "Their hits"], R.zones);

  /* HP chart: two lines, direct labels at the ends, turning point marked inside the plot. */
  function drawChart() {
    const box = document.getElementById("hp-chart");
    if (!box) return;
    const W = Math.max(280, box.clientWidth), H = 190;
    const m = { l: 30, r: 74, t: 30, b: 26 };
    const maxHp = Math.max(R.you[0], R.them[0]);
    const x = (i) => m.l + (i / rounds) * (W - m.l - m.r);
    const y = (v) => m.t + (1 - v / maxHp) * (H - m.t - m.b);
    const path = (arr) => arr.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
    const grid = [0, Math.round(maxHp / 2), maxHp].map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="lab" x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join("");
    const xt = R.you.map((_, i) => (rounds <= 6 || i % 2 === 0 || i === rounds) ? `<text class="lab" x="${x(i)}" y="${H - 6}" text-anchor="middle">${i ? i : "Start"}</text>` : "").join("");
    const dots = (arr, c, ring) => arr.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${c}" stroke="var(--pf-surface-raised)" stroke-width="2"/>`).join("");
    let ly = y(R.you[rounds]), ty = y(R.them[rounds]);
    if (Math.abs(ly - ty) < 16) { if (ly < ty) { ly -= 8; ty += 8; } else { ly += 8; ty -= 8; } }
    const tx = x(R.turn), label = "TURNING POINT", lw = 104;
    const lx = Math.min(Math.max(tx - lw / 2, m.l), W - m.r - lw + 40);
    const hits = R.you.map((_, i) => `<rect class="hit" data-i="${i}" x="${x(i) - (W - m.l - m.r) / rounds / 2}" y="${m.t}" width="${(W - m.l - m.r) / rounds}" height="${H - m.t - m.b}"/>`).join("");
    box.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="HP after each round. You end on ${R.you[rounds]}, ${them.name} on ${R.them[rounds]}. Turning point: round ${R.turn}.">
        <g class="grid axis">${grid}${xt}</g>
        <g class="tp"><line x1="${tx}" x2="${tx}" y1="${m.t - 6}" y2="${H - m.b}"/><rect x="${lx}" y="2" width="${lw}" height="20" rx="2"/><text x="${lx + lw / 2}" y="16" text-anchor="middle">${label}</text></g>
        <line class="hover-line" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" visibility="hidden"/>
        <path d="${path(R.them)}" fill="none" stroke="var(--pf-chart-them)" stroke-width="2.5" stroke-dasharray="6 4"/>
        <path d="${path(R.you)}" fill="none" stroke="var(--pf-chart-you)" stroke-width="2.5"/>
        ${dots(R.them, "var(--pf-chart-them)")}${dots(R.you, "var(--pf-chart-you)")}
        <text class="endlab" x="${x(rounds) + 9}" y="${ly + 4}">You ${R.you[rounds]}</text>
        <text class="endlab" x="${x(rounds) + 9}" y="${ty + 4}">${esc(them.name.split(" ").pop())} ${R.them[rounds]}</text>
        <g>${hits}</g>
      </svg><div class="tooltip" hidden></div>`;
    const tip = box.querySelector(".tooltip"), hl = box.querySelector(".hover-line");
    box.querySelectorAll(".hit").forEach((r) => {
      r.addEventListener("pointerenter", () => {
        const i = +r.dataset.i;
        hl.setAttribute("x1", x(i)); hl.setAttribute("x2", x(i)); hl.setAttribute("visibility", "visible");
        tip.hidden = false;
        tip.innerHTML = `<b>${i ? `Round ${i}` : "Start"}${i === R.turn ? " · turning point" : ""}</b><span class="sw" style="--c:var(--pf-chart-you)"></span>You ${R.you[i]} HP<br><span class="sw" style="--c:var(--pf-chart-them)"></span>${esc(them.name)} ${R.them[i]} HP`;
        const left = Math.min(x(i) + 10, W - 140);
        tip.style.left = `${left}px`; tip.style.top = `${m.t}px`;
      });
      r.addEventListener("pointerleave", () => { tip.hidden = true; hl.setAttribute("visibility", "hidden"); });
    });
  }

  /* ---------- page ---------- */
  function render() {
    const cert = document.getElementById("cert");
    const tipOrQuote = S.tip
      ? `<aside class="tip"><img src="art/sensei-ducktape.webp" alt=""><p><b>${esc(S.tip.who)}</b>${esc(S.tip.text)}</p></aside>`
      : S.quote ? `<blockquote class="quote"><p>“${esc(S.quote.text)}”</p><cite>${esc(S.quote.who)}</cite></blockquote>` : "";
    cert.innerHTML = `
      <header class="verdict right">
        <p class="eyebrow">${esc(S.eyebrow)} <span class="file-no">· ${esc(S.fileNo)}</span></p>
        <h1 id="verdict-title" tabindex="-1">${esc(S.headline)}</h1>
        <p class="story-line">${S.story}</p>
      </header>
      <div class="left">
        <div class="left-sticky hero">
          <div class="fcard-wrap">${fighterCard(you, { auto: S.auto })}${stamp(S.stamp)}</div>
          <dl class="facts">${facts()}</dl>
        </div>
      </div>
      <div class="right">${tipOrQuote}</div>
      <div class="right">${receipt()}</div>
      <section class="file right" aria-labelledby="file-h">
        <h2 class="eyebrow" id="file-h">In the file</h2>
        ${S.folds.map(foldShell).join("")}
      </section>
      <footer class="signoff right"><span>Filed by the Department of Questionably Regulated Martial Arts</span><span class="sig">A. D. Sensei</span></footer>
      <nav class="edge-index" aria-label="Sections of this certificate"><ul>${S.folds.map((k) => `<li data-k="${k}"><button type="button" data-tab="${k}" aria-expanded="false" aria-controls="body-${k}">${FOLD_META[k].t}</button></li>`).join("")}</ul></nav>`;

    const dock = document.getElementById("dock");
    dock.innerHTML = `
      ${S.secondary ? `<button type="button" class="btn btn-secondary" data-go="secondary">${esc(S.secondary)}</button>` : ""}
      <span class="primary-wrap"><button type="button" class="btn btn-primary" data-go="primary">${esc(S.primary)} <span aria-hidden="true">→</span></button></span>`;

    wire();
    document.getElementById("announce").textContent = `${S.headline} ${plain(S.story)} Paid ${S.payroll.merit} Merit.`;
    document.getElementById("verdict-title").focus({ preventScroll: true });
    countUp();
    const open = q.get("open");
    if (open && S.folds.includes(open)) setFold(open, true, true);
    if (q.get("lines") === "1") document.querySelector(".lines-toggle").click();
  }

  function countUp() {
    const el = document.querySelector(".merit");
    const to = +el.dataset.to;
    if (reduced() || q.get("still") === "1") return;
    const t0 = performance.now() + 550, dur = 700;
    el.textContent = "+0";
    const step = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / dur));
      el.textContent = `+${Math.round(to * (1 - Math.pow(1 - p, 3)))}`;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function setFold(k, open, scroll) {
    const head = document.getElementById(`head-${k}`), body = document.getElementById(`body-${k}`);
    if (!head) return;
    head.setAttribute("aria-expanded", String(open));
    document.querySelectorAll(`[data-tab="${k}"]`).forEach((b) => b.setAttribute("aria-expanded", String(open)));
    if (open && !body.dataset.ready) { body.innerHTML = BODIES[k](); body.dataset.ready = "1"; wireBody(body); }
    body.hidden = !open;
    if (open && k === "report") drawChart();
    if (open && scroll) {
      const y = document.getElementById(`fold-${k}`).getBoundingClientRect().top + scrollY - 12;
      scrollTo({ top: y, behavior: reduced() ? "auto" : "smooth" });
    }
  }

  function toggleBtn(btn) {
    const on = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", String(on));
    document.getElementById(btn.getAttribute("aria-controls")).hidden = !on;
    if (btn.classList.contains("table-toggle")) btn.textContent = on ? "Hide the table" : "Show as a table";
  }

  const GO = {
    primary: { "Rematch": "Starts a rematch: same fighters, same deck, same house rules.", "Back to the board": "Back to the Story board, with the next stop lit.", "Play a real match": "Opens Quick Duel with Sensei Ducktape picked (an unlocked mode, not the Daily Bout)." },
    secondary: { "Back to setup": "Back to Quick Duel setup to change fighter, deck or difficulty.", "Home": "Back to Home." },
  };
  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = `Prototype: ${msg}`; t.hidden = false;
    clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 2600);
  }

  function wireBody(body) {
    body.querySelectorAll(".table-toggle, .more-toggle").forEach((b) => b.addEventListener("click", () => toggleBtn(b)));
    body.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => act(b.dataset.go)));
  }
  function act(go) {
    if (go === "primary") return toast(GO.primary[S.primary]);
    if (go === "secondary") return toast(GO.secondary[S.secondary]);
    if (go === "replay") return toast("opens the bout-reel viewer over this page; closing it returns here.");
    if (go === "copy") return toast("replay link copied.");
    if (go === "open-replay") return setFold("replay", true, true);
  }

  function wire() {
    document.querySelectorAll(".fold-head").forEach((h) => h.addEventListener("click", () => {
      const k = h.closest(".fold").dataset.k;
      setFold(k, h.getAttribute("aria-expanded") !== "true", false);
    }));
    document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => {
      setFold(b.dataset.tab, true, true);
      document.getElementById(`head-${b.dataset.tab}`).focus({ preventScroll: true });
    }));
    document.querySelector(".lines-toggle").addEventListener("click", (e) => toggleBtn(e.currentTarget));
    document.querySelectorAll("#dock [data-go]").forEach((b) => b.addEventListener("click", () => act(b.dataset.go)));
  }

  let rt;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(drawChart, 120); });

  /* study bar */
  const sb = document.getElementById("study-btn"), sp = document.getElementById("study-panel");
  sb.addEventListener("click", () => { sp.hidden = !sp.hidden; sb.setAttribute("aria-expanded", String(!sp.hidden)); });
  const ps = document.getElementById("pick-s"), pt = document.getElementById("pick-theme"), pm = document.getElementById("pick-motion"), pn = document.getElementById("pick-notes");
  ps.value = key; pt.value = root.dataset.theme; pm.checked = reduced(); pn.checked = root.dataset.notes === "on";
  ps.addEventListener("change", () => { q.set("s", ps.value); q.delete("open"); location.search = q.toString(); });
  pt.addEventListener("change", () => { root.dataset.theme = pt.value; q.set("theme", pt.value); history.replaceState(null, "", `?${q}`); });
  pm.addEventListener("change", () => { if (pm.checked) root.dataset.motion = "reduced"; else delete root.dataset.motion; });
  pn.addEventListener("change", () => { if (pn.checked) root.dataset.notes = "on"; else delete root.dataset.notes; });

  render();
})();
