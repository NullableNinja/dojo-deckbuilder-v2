// Recommended result page: one short K.O. beat, then ONE settled result sheet with one primary action.
// Sheets (Incident Report, payroll, comic, Sensei's Review) open only when the player asks. Nothing is timed after the
// K.O. beat, nothing auto-opens over the result, and under reduced motion the beat is skipped entirely.
(function () {
  const $ = (id) => document.getElementById(id);
  const q = new URLSearchParams(location.search);
  const root = document.documentElement;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const strip = (html) => html.replace(/<[^>]+>/g, "");

  const key = VARIANTS[q.get("v")] ? q.get("v") : "win";
  const v = VARIANTS[key];
  const F = (slug) => FIGHTERS[slug];
  const you = F(v.you), them = F(v.them);
  const winner = v.won ? v.you : v.them, loser = v.won ? v.them : v.you;
  const reduce = q.get("rm") === "1" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fromPopup = q.get("from") === "popup";
  root.dataset.motion = reduce ? "reduce" : "full";
  if (q.get("chrome") === "0") root.dataset.chrome = "0";

  const art = (slug, pose) => (F(slug).noSprites || pose === "portrait" ? `art/${slug}-portrait.webp` : `art/${slug}-${pose}.webp`);
  const faces = (slug) => (F(slug).facesLeft ? ' data-faces="left"' : "");
  const ICON = {
    comic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16"/><path d="M12 4v16M3 12h9"/></svg>',
    sensei: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg>',
    replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9z"/></svg>',
  };
  const TILE = {
    comic: { label: "K.O. Comic", sub: "4 panels", open: "comic" },
    sensei: { label: "Sensei's Review", sub: v.won ? "2 notes" : "3 notes", open: "sensei" },
    replay: { label: "Watch it back", sub: "Instant Replay", open: "replay" },
  };

  // ---------- The placeholder Fighter face (stands in for the shape-language face from decision 253) ----------
  function fighterFace(slug) {
    const f = F(slug);
    const name = f.name;
    return `<div class="fface" role="img" aria-label="${esc(`${name}. Fighter card. ${f.hp} HP, ${f.atk} Attack, ${f.def} Defense, ${f.spd} Speed. ${f.belt}.`)}">
      <div class="ff-spine" aria-hidden="true"><span>Fighter</span></div>
      <div class="ff-main" aria-hidden="true">
        <div class="ff-head"><div class="ff-badge"><b>${f.hp}</b><span>HP</span></div><div class="ff-name"><strong>${esc(name)}</strong><span>${esc(f.belt)}</span></div></div>
        <div class="ff-art"><img src="${art(slug, "portrait")}" alt=""${faces(slug)}></div>
        <p class="ff-power">${esc(f.power)}</p>
        <div class="ff-rail"><div><b>${f.atk}</b><span>Attack</span></div><div><b>${f.def}</b><span>Defense</span></div><div><b>${f.spd}</b><span>Speed</span></div></div>
      </div>
    </div>`;
  }
  function stamp(s) {
    const long = s.mid.length > 7 ? ' data-long="1"' : "";
    return `<div class="stamp" data-shape="${s.shape}" data-tone="${s.tone}"${long} aria-hidden="true"><span>${esc(s.top)}</span><b>${esc(s.mid)}</b><span>${esc(s.bot)}</span></div>`;
  }

  // ---------- HP series from the damage log ----------
  function series(ir) {
    const startYou = v.carry ? v.carry.start : you.hp, startThem = them.hp;
    const a = [startYou], b = [startThem];
    for (let i = 0; i < ir.rounds; i++) { a.push(Math.max(0, a[i] - ir.them[i])); b.push(Math.max(0, b[i] - ir.you[i])); }
    return { you: a, them: b, max: Math.max(startYou, startThem) };
  }

  // ---------- Render the result ----------
  function renderResult() {
    $("rMode").innerHTML = `<b>${esc(v.mode)}</b> · ${esc(v.detail)}${v.auto ? "" : ""}`;
    $("rCase").textContent = `Case ${v.caseNo}`;
    $("verdict").textContent = v.h1;
    $("rStory").innerHTML = v.story;

    const host = $("cardHost");
    host.innerHTML = fighterFace(v.you) + (v.auto ? '<div class="tape-clip" aria-hidden="true"><span class="auto-tape">Auto played</span></div>' : "") + stamp(v.stamp);
    if (q.get("notes") === "1") host.dataset.notes = "1";

    const hpMax = you.hp;
    const pct = Math.round((v.hpLeft / hpMax) * 100);
    $("hpLeft").innerHTML = v.carry
      ? `<dt>HP carries to ${esc(v.carry.next)}</dt><dd>${v.hpLeft}<small> / ${hpMax}</small></dd><dd class="hp-bar" aria-hidden="true"><i style="width:${pct}%"></i></dd>`
      : `<dt>${v.won ? "Your HP left" : "Your HP"}</dt><dd>${v.hpLeft}<small> / ${hpMax}</small></dd><dd class="hp-bar" aria-hidden="true"><i style="width:${pct}%"></i></dd>`;
    const themNote = v.won ? `Down in round ${v.ir.rounds}` : `Left on ${v.themHp} HP`;
    $("vsLine").innerHTML = `<img src="${art(v.them, "portrait")}" alt=""${faces(v.them)}><span>vs <b>${esc(them.name)}</b>${esc(themNote)}</span>`;

    const qt = $("rQuote");
    if (v.tip) {
      qt.className = "r-quote is-tip";
      qt.innerHTML = `<img src="art/sensei-ducktape-portrait.webp" alt=""><div><blockquote>${esc(v.tip.text)}</blockquote><figcaption>${esc(v.tip.by)}</figcaption></div>`;
    } else {
      qt.className = "r-quote";
      qt.innerHTML = `<div><blockquote>“${esc(v.quote.text)}”</blockquote><figcaption>${esc(v.quote.by)}</figcaption></div>`;
    }

    $("folderText").innerHTML = v.decided;
    $("folderBtn").setAttribute("aria-label", `Incident Report. What decided it: ${strip(v.decided)} Open.`);

    renderReceipt();

    $("rTiles").innerHTML = v.tiles.map((t) => `<button type="button" class="tile" data-open="${TILE[t].open}">${ICON[t]}<span>${TILE[t].label}<small>${TILE[t].sub}</small></span></button>`).join("");

    const sec = v.secondary ? `<button type="button" class="btn btn-secondary" data-act="secondary">${esc(v.secondary)}</button>` : "";
    const arrow = v.primary === "Rematch" ? "" : ' <span aria-hidden="true">→</span>';
    $("dock").innerHTML = `${sec}<button type="button" class="btn btn-primary" id="primaryBtn" data-act="primary">${esc(v.primary)}${arrow}</button>`;
  }

  function meterHTML(L, promoted) {
    const was = (L.before / L.max) * 100;
    const now = promoted ? 100 : (L.after / L.max) * 100;
    const ticks = [25, 50, 75].map((t) => `<span class="tick" style="left:${t}%"></span>`).join("");
    const label = promoted ? `<span><b>${ICON.star}Promoted: Clearance Level ${L.to}</b></span><span>Level ${L.from} → ${L.to}</span>` : `<span><b>Clearance Level ${L.from}</b></span><span>${L.after} / ${L.max}</span>`;
    return `<span class="meter"><span class="meter-label${promoted ? " is-promoted" : ""}">${label}</span><span class="meter-bar" aria-hidden="true"><span class="was" style="width:${was}%"></span><span class="gain" style="left:${was}%;width:${now - was}%"></span>${ticks}</span></span>`;
  }

  function renderReceipt() {
    const p = v.pay, r = $("receiptBtn");
    if (p.orientation) {
      r.setAttribute("aria-label", "Filed: Certificate of Orientation. No payroll today. Payroll starts with your first real match. Open the details.");
      r.innerHTML = `<span class="rc-row"><span class="rc-label">Filed</span><span class="rc-paid" aria-hidden="true">Filed</span></span>
        <span class="rc-row"><span class="rc-merit" style="font-size:22px">Certificate of Orientation</span></span>
        <span class="rc-note">${esc(p.note)}</span>
        <span class="rc-chips"><span class="rc-more">Details ›</span></span>`;
      return;
    }
    const chips = p.chips.map((c) => `<span>${esc(c)}</span>`).join("");
    let lower;
    if (p.only > 0) {
      const t = (p.toward / p.merit) * 100;
      lower = `<span class="split"><span class="split-bar" aria-hidden="true"><span class="toward" style="width:${t}%"></span><span class="only" style="width:${100 - t}%"></span></span>
        <span class="split-key"><span><i class="k-toward"></i>${p.toward} toward your level</span><span><i class="k-only"></i>${p.only} Merit only</span></span></span>
        <span class="rc-note">${esc(p.timesheet)}</span>`;
    } else {
      lower = meterHTML(p.level, p.promoted);
    }
    const band = "";
    const spoken = `Payroll: plus ${p.merit} Merit. ${p.chips.join(", ")}. ${p.only ? `${p.toward} toward your level, ${p.only} Merit only.` : ""} ${p.promoted ? `Promoted to Clearance Level ${p.promoted.level}.` : ""} Open the payroll details.`;
    r.setAttribute("aria-label", spoken.replace(/\s+/g, " "));
    r.innerHTML = `<span class="rc-row"><span class="rc-label">Payroll</span><span class="rc-merit"><span class="count" data-to="${p.merit}" style="display:inline-block;min-width:${String(p.merit).length + 1}ch">+${p.merit}</span><small>Merit</small></span><span class="rc-paid" aria-hidden="true">Paid</span></span>
      <span class="rc-chips">${chips}<span class="rc-more">How it adds up ›</span></span>
      ${lower}`;
  }

  // ---------- The K.O. beat ----------
  let koTimer = null;
  function showKo() {
    const ko = $("ko");
    $("koWinner").src = art(winner, "victory");
    const lf = F(loser);
    $("koLoser").src = lf.noSprites ? art(loser, "portrait") : art(loser, "defeat");
    $("koLoser").dataset.tip = lf.noSprites ? "1" : "";
    $("koTape").textContent = `Round ${v.ir.rounds} · ${v.finisher.card} · ${v.finisher.zone} · ${v.finisher.dmg}`;
    ko.hidden = false;
    $("result").hidden = true;
    $("koSkip").focus();
    if (q.get("hold") !== "1") koTimer = setTimeout(toResult, 1400);
  }
  function toResult() {
    clearTimeout(koTimer);
    $("ko").hidden = true;
    const res = $("result");
    res.hidden = false;
    res.classList.remove("arrive"); void res.offsetWidth; res.classList.add("arrive");
    $("verdict").focus({ preventScroll: true });
    announce();
    countUp();
  }
  function announce() {
    const p = v.pay;
    const how = v.won ? `${F(winner).name} knocked out ${F(loser).name} in round ${v.ir.rounds}.` : `${F(winner).name} knocked you out in round ${v.ir.rounds}.`;
    const hp = v.carry ? `${v.hpLeft} of ${you.hp} HP carries on to ${v.carry.next}.` : v.won ? `${v.hpLeft} of ${you.hp} HP left.` : `You had him down to ${v.themHp} HP.`;
    const pay = p.orientation ? "Certificate of Orientation filed." : `Paid ${p.merit} Merit.${p.promoted ? ` Promoted to Clearance Level ${p.promoted.level}.` : ""}`;
    $("live").textContent = `${v.h1} ${how} ${hp} ${pay}`;
  }
  function countUp() {
    const el = document.querySelector(".count");
    if (!el || reduce) return;
    const to = +el.dataset.to, t0 = performance.now(), dur = 700;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = `+${Math.round(to * (1 - Math.pow(1 - k, 3)))}`; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  // ---------- Sheets ----------
  const sheet = $("sheet");
  let opener = null;
  function openSheet(kind, from) {
    if (kind === "replay") return toast("The Instant Replay opens here, as the bout reel. Closing it brings you back to this result.");
    const S = SHEETS[kind];
    opener = from || null;
    sheet.dataset.kind = kind;
    $("sheetEyebrow").textContent = S.eyebrow();
    $("sheetTitle").textContent = S.title;
    $("sheetBody").innerHTML = S.body();
    $("sheetBody").scrollTop = 0;
    $("sheetFoot").innerHTML = S.foot();
    if (q.get("tables") === "1") { $("sheetBody").classList.add("as-tables"); const c = $("asTables"); if (c) c.checked = true; } else $("sheetBody").classList.remove("as-tables");
    if (q.get("more") === "1") $("sheetBody").querySelectorAll("details").forEach((d) => (d.open = true));
    if (!sheet.open) sheet.showModal();
    $("sheetBack").focus();
  }
  sheet.addEventListener("close", () => { if (opener) opener.focus(); });
  $("sheetBack").addEventListener("click", () => sheet.close());
  sheet.addEventListener("change", (e) => { if (e.target.id === "asTables") $("sheetBody").classList.toggle("as-tables", e.target.checked); });

  function chartSVG(ir) {
    const s = series(ir);
    const W = 340, H = 190, L = 26, R = 66, T = 26, B = 22;
    const x = (i) => L + (i / ir.rounds) * (W - L - R);
    const y = (hp) => T + (1 - hp / s.max) * (H - T - B);
    const path = (arr) => arr.map((h, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(h).toFixed(1)}`).join(" ");
    const mid = Math.round(s.max / 2);
    let yy = y(s.you[ir.rounds]), yt = y(s.them[ir.rounds]);
    if (Math.abs(yy - yt) < 16) { if (yy <= yt) { yy -= 8; yt += 8; } else { yy += 8; yt -= 8; } }
    const tx = x(ir.turning), tabW = 98, tabX = Math.min(Math.max(tx - tabW / 2, L), W - R - tabW + 40);
    const step = ir.rounds > 8 ? 3 : 1;
    const xs = [`<text class="axis" x="${x(0)}" y="${H - 4}" text-anchor="middle">Start</text>`];
    for (let i = step; i <= ir.rounds; i += step) xs.push(`<text class="axis" x="${x(i)}" y="${H - 4}" text-anchor="middle">R${i}</text>`);
    const dotsY = s.you.map((h, i) => `<circle class="dot-you" cx="${x(i)}" cy="${y(h)}" r="2.8"/>`).join("");
    const dotsT = s.them.map((h, i) => `<rect class="dot-them" x="${x(i) - 2.6}" y="${y(h) - 2.6}" width="5.2" height="5.2"/>`).join("");
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="HP after each round. You finished on ${s.you[ir.rounds]}, ${them.name} on ${s.them[ir.rounds]}. Turning point: round ${ir.turning}.">
      ${[s.max, mid, 0].map((h) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(h)}" y2="${y(h)}"/><text class="axis" x="${L - 6}" y="${y(h) + 4}" text-anchor="end">${h}</text>`).join("")}
      <line class="tp-line" x1="${tx}" x2="${tx}" y1="${T - 4}" y2="${H - B}"/>
      <rect class="tp-tab" x="${tabX}" y="2" width="${tabW}" height="18" rx="2"/><text class="tp-txt" x="${tabX + tabW / 2}" y="15" text-anchor="middle">TURNING POINT</text>
      <path class="them" d="${path(s.them)}"/><path class="you" d="${path(s.you)}"/>${dotsT}${dotsY}
      <text class="lbl-you" x="${W - R + 8}" y="${yy + 4}">You ${s.you[ir.rounds]}</text>
      <text class="lbl-them" x="${W - R + 8}" y="${yt + 4}">Them ${s.them[ir.rounds]}</text>
      ${xs.join("")}
    </svg>`;
  }
  function hpTable(ir) {
    const s = series(ir);
    return `<table class="num chart-table"><thead><tr><th>Round</th><th>You</th><th>${esc(them.name)}</th></tr></thead><tbody>${s.you.map((h, i) => `<tr><td>${i ? `R${i}${i === ir.turning ? " · turning point" : ""}` : "Start"}</td><td>${h}</td><td>${s.them[i]}</td></tr>`).join("")}</tbody></table>`;
  }
  function tapeHTML(rows) {
    const vis = rows.map(([lab, a, b]) => {
      const m = Math.max(a, b, 1);
      return `<div class="tape-row" role="group" aria-label="${esc(lab)}: you ${a}, them ${b}"><b class="${a >= b ? "lead" : ""}" aria-hidden="true">${a}</b><span class="tr tr-you" aria-hidden="true"><i style="width:${(a / m) * 100}%"></i></span><span class="lab" aria-hidden="true">${esc(lab)}</span><span class="tr tr-them" aria-hidden="true"><i style="width:${(b / m) * 100}%"></i></span><b class="${b >= a ? "lead" : ""}" aria-hidden="true">${b}</b></div>`;
    }).join("");
    const tbl = `<table class="num chart-table"><thead><tr><th></th><th>You</th><th>Them</th></tr></thead><tbody>${rows.map(([l, a, b]) => `<tr><td>${esc(l)}</td><td>${a}</td><td>${b}</td></tr>`).join("")}</tbody></table>`;
    return `<div class="chart-visual"><div class="tape-head" aria-hidden="true"><span>You</span><span>${esc(them.name)}</span></div><div class="tape">${vis}</div></div>${tbl}`;
  }
  function barsHTML(rows, unit) {
    const m = Math.max(...rows.map((r) => r[1]), 1);
    return `<div class="bars chart-visual">${rows.map(([l, n]) => `<div class="bar-row"><span>${esc(l)}</span><span class="bt" aria-hidden="true"><i style="width:${(n / m) * 100}%"></i></span><b>${n}</b></div>`).join("")}</div>
      <table class="num chart-table"><thead><tr><th></th><th>${unit}</th></tr></thead><tbody>${rows.map(([l, n]) => `<tr><td>${esc(l)}</td><td>${n}</td></tr>`).join("")}</tbody></table>`;
  }
  function senseiNotes(list) {
    return `<ul class="notes">${list.map((n) => `<li class="${n.good ? "good" : ""}"><span class="ic" aria-hidden="true">${n.good ? "✓" : "!"}</span><span><span class="sr-only">${n.good ? "Well done: " : "To work on: "}</span>${esc(n.text)}</span></li>`).join("")}</ul>`;
  }

  const SHEETS = {
    ir: {
      eyebrow: () => `Form IR-7 · Case ${v.caseNo} · ${v.ir.rounds} rounds`,
      title: "Incident Report",
      body: () => {
        const ir = v.ir;
        const bc = ir.best;
        const sensei = ir.sensei ? senseiNotes(ir.sensei.slice(0, 3)) : `<p class="rc-note">${v.auto ? "Auto played every turn, so Sensei has nothing to say about your play this time." : "Orientation Day has no review. Sensei starts reviewing with your first real match."}</p>`;
        const banter = v.quote || { text: "I was over here the whole time. Probably.", by: them.name };
        return `<section><h3 class="sec-h">What decided it</h3><p class="lede">${v.decided} ${v.won ? "" : ""}</p></section>
          <section><h3 class="sec-h">Turning points</h3><ol class="tp">${ir.rows.map((r) => `<li class="${r.key ? "key" : ""}"><span class="r">R${r.r}</span><span>${r.key ? '<span class="k">Turning point</span>' : ""}${esc(r.text)}</span><span class="d">${esc(r.delta)}</span></li>`).join("")}</ol></section>
          <section class="chart"><div class="sec-h"><h3 style="font:inherit">HP after each round</h3><label class="switch"><input type="checkbox" id="asTables"> Numbers as tables</label></div>
            <div class="chart-visual">${chartSVG(ir)}<div class="legend"><span><i></i>You · ${esc(you.name)}</span><span class="l-them"><i></i>Them · ${esc(them.name)}</span></div></div>${hpTable(ir)}</section>
          <section><h3 class="sec-h">Best card</h3><div class="best"><div class="aface" role="img" aria-label="${esc(bc.name)}. Attack, ${bc.power} Power, ${bc.zone}."><div class="sp" aria-hidden="true"><span>Attack</span></div><div class="bd" aria-hidden="true"><div><div class="burst">${bc.power}</div><div class="w">Power · ${esc(bc.zone)}</div></div><div class="n">${esc(bc.name)}</div></div></div><div><h3>${esc(bc.name)}</h3><p>${esc(bc.note)}</p></div></div></section>
          <section><h3 class="sec-h">Tale of the tape</h3>${tapeHTML(ir.tape)}</section>
          <section class="more"><h3 class="sec-h">More numbers</h3>
            <details><summary>Where the hits landed</summary><div class="inner">${tapeHTML(ir.zones)}</div></details>
            <details><summary>Damage by round</summary><div class="inner">${barsHTML(ir.you.map((d, i) => [`Round ${i + 1}`, d]), "You dealt")}</div></details>
            <details><summary>Your damage by card</summary><div class="inner">${barsHTML(ir.byCard, "Damage")}</div></details>
          </section>
          <section><h3 class="sec-h">Sensei's Review</h3>${sensei}</section>
          <section><h3 class="sec-h">On the record</h3><p class="on-record">“${esc(banter.text)}”<cite>${esc(banter.by)}</cite></p></section>`;
      },
      foot: () => `<button type="button" class="btn btn-secondary" data-act="copy">Copy link</button><button type="button" class="btn btn-primary" data-open="replay">Watch the replay <span aria-hidden="true">▶</span></button>`,
    },
    pay: {
      eyebrow: () => (v.pay.orientation ? "Form OR-1" : `Department payroll · Form PF-1 · Case ${v.caseNo}`),
      title: v.pay.orientation ? "No payroll this time" : "How it adds up",
      body: () => {
        const p = v.pay;
        if (p.orientation) return `<p class="lede">Payroll needs at least 3 rounds, and Orientation Day is a short guided match. Your first real match pays Merit and tickets.</p>
          <div class="box"><h3>Filed today</h3><ul><li>Certificate of Orientation, on your ID card</li><li>Quick Duel, Story Mode and the Card Library are open</li></ul></div>`;
        const lines = p.lines.map(([a, b]) => `<li><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join("");
        const split = p.only ? `<div class="split"><div class="split-bar" aria-hidden="true"><span class="toward" style="width:${(p.toward / p.merit) * 100}%"></span><span class="only" style="width:${(p.only / p.merit) * 100}%"></span></div><div class="split-key"><span><i class="k-toward"></i>${p.toward} toward your level</span><span><i class="k-only"></i>${p.only} Merit only</span></div></div>` : "";
        const promo = p.promoted ? `<div class="box"><div class="promoted">${ICON.star}Promoted: Clearance Level ${p.promoted.level}</div><p>Now open: ${p.promoted.opened.map(esc).join(" and ")}. They wait for you in Cards; nothing here takes you away from this match.</p><p>+1 Booster Ticket · +1 Foil Sheet for the new level.</p></div>` : "";
        return `<p class="slip-big">+${p.merit}<small> Merit</small></p>
          <ul class="slip-lines">${lines}${p.timesheet ? `<li><span>${esc(p.timesheet)}</span><b></b></li>` : ""}</ul>
          <div class="box"><h3>What counts toward your level</h3>${split}<p>${esc(p.split)}</p>${p.only ? "" : meterHTML(p.level, p.promoted)}</div>
          ${promo}
          ${p.milestone ? `<div class="box"><h3>Milestone</h3><p>${esc(p.milestone)}</p></div>` : ""}
          ${p.stamps ? `<div class="box"><h3>Card stamps</h3><p>${esc(p.stamps)}</p></div>` : ""}
          <div class="box"><h3>Rewards</h3><p>${p.chips.map(esc).join(" · ") || "None this time"}</p></div>`;
      },
      foot: () => `<button type="button" class="btn btn-primary" data-act="close" style="flex:1">Done</button>`,
    },
    comic: {
      eyebrow: () => `Paper-Fu · Knockout edition · Round ${v.ir.rounds}`,
      title: "K.O. Comic",
      body: () => {
        const w = F(winner), l = F(loser);
        const lArt = l.noSprites ? art(loser, "portrait") : art(loser, "defeat");
        return `<div class="comic">
          <div class="panel p1"><span class="cap">${esc(w.name)} and ${esc(l.name)} square up. Round ${v.ir.rounds}.</span><img src="${art(winner, "victory")}" alt="" style="left:30%;height:62%"><img src="${l.noSprites ? art(loser, "portrait") : art(loser, "victory")}" alt="" style="left:72%;height:58%;transform:scaleX(-1)"></div>
          <div class="panel"><span class="cap">${esc(v.finisher.card)} · ${esc(v.finisher.zone)}</span><img src="${art(winner, "victory")}" alt=""></div>
          <div class="panel"><span class="sfx">THWACK!</span><span class="dmg">−${v.finisher.dmg}</span></div>
          <div class="panel p4"><span class="closed">Case closed</span><img src="${lArt}" alt="" style="height:60%"><span class="cap" style="align-self:end">${esc(w.name)} wins.</span></div>
        </div>
        <p class="sr-only">${esc(`${w.name} and ${l.name} square up in round ${v.ir.rounds}. ${v.finisher.card}, ${v.finisher.zone}, for ${v.finisher.dmg}. Case closed: ${w.name} wins.`)}</p>`;
      },
      foot: () => `<button type="button" class="btn btn-primary" data-act="close" style="flex:1">Done</button>`,
    },
    sensei: {
      eyebrow: () => "Sensei's Review",
      title: v.won ? "Two things to file away" : "Three things to file away",
      body: () => `<div class="sensei-head"><img src="art/sensei-ducktape-portrait.webp" alt=""><p>Sensei read every turn you played by hand. One thing went well; the rest is homework.</p></div>${senseiNotes(v.ir.sensei || [])}`,
      foot: () => `<button type="button" class="btn btn-primary" data-act="close" style="flex:1">Done</button>`,
    },
  };

  // ---------- Toast and actions ----------
  let toastT = null;
  function toast(text) { const t = $("toast"); t.textContent = text; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3200); }
  document.addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]");
    if (o) return openSheet(o.dataset.open, o.closest("dialog") ? opener : o);
    const a = e.target.closest("[data-act]");
    if (!a) return;
    if (a.dataset.act === "close") return sheet.close();
    if (a.dataset.act === "copy") return toast("Replay link copied.");
    if (a.dataset.act === "primary") return toast(`Prototype: “${v.primary}” goes here.`);
    if (a.dataset.act === "secondary") return toast(`Prototype: “${v.secondary}” goes here.`);
  });
  $("koStage").addEventListener("click", toResult);
  $("koSkip").addEventListener("click", toResult);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("ko").hidden) toResult(); });

  // ---------- Study controls ----------
  const go = (patch) => { const n = new URLSearchParams(location.search); Object.entries(patch).forEach(([k, val]) => (val === null ? n.delete(k) : n.set(k, val))); location.search = n.toString(); };
  $("vSel").innerHTML = Object.entries(VARIANTS).map(([k, x]) => `<option value="${k}"${k === key ? " selected" : ""}>${esc(x.label)}</option>`).join("");
  $("tSel").value = root.dataset.theme;
  $("rmChk").checked = reduce;
  $("popChk").checked = fromPopup;
  $("notesChk").checked = q.get("notes") === "1";
  $("vSel").onchange = (e) => go({ v: e.target.value, beat: null, sheet: null });
  $("tSel").onchange = (e) => { root.dataset.theme = e.target.value; const n = new URLSearchParams(location.search); n.set("theme", e.target.value); history.replaceState(null, "", "?" + n); };
  $("rmChk").onchange = (e) => go({ rm: e.target.checked ? "1" : null });
  $("popChk").onchange = (e) => go({ from: e.target.checked ? "popup" : null });
  $("notesChk").onchange = (e) => go({ notes: e.target.checked ? "1" : null });
  $("restart").onclick = () => go({ beat: "ko", rm: null, from: null });
  $("studyToggle").onclick = () => { const p = $("studyPanel"); p.hidden = !p.hidden; $("studyToggle").setAttribute("aria-expanded", String(!p.hidden)); };

  // ---------- Start ----------
  renderResult();
  const beat = q.get("beat");
  if (beat === "ko" || (!beat && !reduce && !fromPopup && !q.get("sheet"))) showKo();
  else toResult();
  if (q.get("sheet")) openSheet(q.get("sheet"), document.querySelector(`[data-open="${q.get("sheet")}"]`));
  if (q.get("focus") === "primary") $("primaryBtn").focus();
  if (q.get("focus") === "folder") $("folderBtn").focus();
})();
