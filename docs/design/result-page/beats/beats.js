// The Beats: a static, clickable study of the match result. Plain DOM, no framework.
// URL: ?v=win|loss|auto|story|ladder|orientation &theme=light|dark &rm=1 (reduced motion) &beat=ko|verdict|pay|summary
//      &sheet=ir|pay|comic|sensei|replay &open=1 (open every Incident Report section) &nums=1 (numbers as tables)
//      &hold=1 (no auto-advance, for screenshots) &chrome=0 (hide study controls)
(() => {
  const q = new URLSearchParams(location.search);
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const sysDark = matchMedia("(prefers-color-scheme: dark)").matches;
  const sysReduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const state = {
    v: VARIANTS[q.get("v")] ? q.get("v") : "win",
    theme: q.get("theme") || (sysDark ? "dark" : "light"),
    reduce: q.has("rm") ? q.get("rm") === "1" : sysReduce,
    hold: q.get("hold") === "1",
    beatIndex: 0, timer: 0, opener: null,
  };
  if (q.get("chrome") === "0") $("study").hidden = true;

  const V = () => VARIANTS[state.v];
  const F = (slug) => FIGHTERS[slug];
  const art = (slug, pose) => F(slug).noSprites || pose === "portrait" ? `art/${slug}-portrait.webp` : `art/${slug}-${pose}.webp`;

  /* ---------- The new character card (placeholder for the shape-language face, decision 253) ---------- */
  // Sized as it will be hosted: "shelf" (140-209 px) on phones, "read" (210+) on desktop. The face owns its own
  // light and dark, its badge, stats-with-words and stamp slot; the page never paints over it.
  function characterCard(slug, { stamp = null, hpNow = null } = {}) {
    const f = F(slug);
    const hp = hpNow === null ? `${f.hp}` : `${hpNow}/${f.hp}`;
    return `<article class="cc" aria-label="${esc(f.name)}, Fighter card. ${f.hp} HP, ${f.atk} Attack, ${f.def} Defense, ${f.spd} Speed.">
      <span class="cc-edge" aria-hidden="true"></span>
      <div class="cc-paper">
        <span class="cc-spine" aria-hidden="true"><span>Fighter</span></span>
        <span class="cc-badge" aria-hidden="true"><b>${f.hp}</b><small>HP</small></span>
        <header class="cc-head"><span class="cc-series">Core · Fighter</span><h3 class="cc-name">${esc(f.name)}</h3></header>
        <div class="cc-art"><img src="${art(slug, "portrait")}" alt="" ${f.facesLeft ? 'data-faces="left"' : ""}></div>
        <dl class="cc-rail">
          <div data-role="hp"><dd>${hp}</dd><dt>HP</dt></div>
          <div data-role="atk"><dd>${f.atk}</dd><dt>ATK</dt></div>
          <div data-role="def"><dd>${f.def}</dd><dt>DEF</dt></div>
          <div data-role="spd"><dd>${f.spd}</dd><dt>SPD</dt></div>
        </dl>
        <p class="cc-power">${esc(f.power)}</p>
      </div>
      ${stamp ? `<span class="cc-stamp" data-kind="${stamp.kind}" aria-hidden="true"><span>${stamp.top}</span><b>${stamp.word}</b></span>` : ""}
      <span class="cc-placeholder" aria-hidden="true">New character card · placeholder</span>
    </article>`;
  }

  const stampFor = (v) => v.oriented ? { kind: "brass", top: "Form OR-1", word: "Oriented" }
    : v.won ? { kind: "brass", top: "Victory", word: "Certified" } : { kind: "ink", top: "Match", word: "Filed" };

  /* ---------- Beats ---------- */
  const BEAT_MS = { ko: 1300, verdict: 1500, pay: 2200 };

  function renderBeats() {
    const v = V(), you = v.you, them = v.them;
    const winner = v.won ? you : them, loser = v.won ? them : you;
    $("koWinner").src = art(winner, "victory");
    $("koLoser").src = F(loser).noSprites ? art(loser, "portrait") : art(loser, "defeat");
    $("koLoser").dataset.tip = F(loser).noSprites ? "1" : "";
    $("koWinner").dataset.side = winner === you ? "you" : "them";
    $("koTape").innerHTML = `Round ${v.ir.rounds} <i>·</i> ${esc(v.finisher)}`;
    $("verdictCard").innerHTML = characterCard(you, { stamp: stampFor(v), hpNow: v.hpLeft });
    $("verdictLine").textContent = v.verdict;
    $("verdictQuote").innerHTML = `“${esc(v.quote.text)}” <cite>${esc(v.quote.by)}</cite>`;
    const twoBeat = !v.beats.includes("pay");
    $("verdictPay").hidden = !twoBeat;
    $("verdictPay").innerHTML = twoBeat ? `<b>+${v.pay.merit}</b> Merit <i>·</i> ${v.pay.drops.map(([, t]) => esc(t)).join(" <i>·</i> ")}` : "";
    $("payCount").textContent = v.pay.certificate ? "Filed" : `+${v.pay.merit}`;
    $("payCount").nextElementSibling.textContent = v.pay.certificate ? "Certificate of Orientation" : "Merit";
    $("paySplitBeat").innerHTML = v.pay.only ? splitBar(v.pay) : "";
    $("levelBeat").innerHTML = v.pay.certificate ? "" : levelMeter(v.pay.level);
    $("payDrops").innerHTML = v.pay.drops.map(([k, t], i) => `<li data-kind="${k}" style="--i:${i}">${dropIcon(k)}<span>${esc(t)}</span></li>`).join("");
    $("beatDots").innerHTML = v.beats.map((b, i) => `<li data-i="${i}"></li>`).join("");
    // In two-beat modes (Story, Ladder) the verdict beat carries the pay line too.
    $("beats").dataset.beats = v.beats.join(" ");
  }

  function showBeat(i) {
    const v = V();
    clearTimeout(state.timer);
    if (i >= v.beats.length) return showSummary(true);
    state.beatIndex = i;
    const name = v.beats[i];
    $("beats").dataset.beat = name;
    document.querySelectorAll(".beat").forEach((el) => el.classList.toggle("is-on", el.dataset.beat === name));
    document.querySelectorAll("#beatDots li").forEach((el, n) => el.dataset.on = n <= i ? "1" : "");
    if (name === "pay") tickMerit();
    if (!state.hold) state.timer = setTimeout(() => showBeat(i + 1), BEAT_MS[name]);
  }

  function tickMerit() {
    const v = V(); if (v.pay.certificate) return;
    const el = $("payCount"), end = v.pay.merit, t0 = performance.now(), dur = 900;
    if (state.hold) { el.textContent = `+${end}`; return; }
    const step = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = `+${Math.round(end * (1 - Math.pow(1 - k, 3)))}`; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  function startResult() {
    const v = V();
    closeSheet(true);
    renderBeats(); renderSummary();
    const F_you = F(v.you), F_them = F(v.them);
    $("live").textContent = `${v.verdict} ${v.won ? `${F_you.name} knocked out ${F_them.name}` : `${F_them.name} knocked out ${F_you.name}`} in round ${v.ir.rounds}. ${payWords(v)}`;
    const beat = q.get("beat");
    if (state.reduce || beat === "summary" || q.get("sheet")) return showSummary(false);
    $("summary").hidden = true; $("beats").hidden = false;
    $("skipBtn").focus({ preventScroll: true });
    showBeat(beat ? Math.max(0, v.beats.indexOf(beat)) : 0);
  }

  function showSummary(animate) {
    clearTimeout(state.timer);
    $("beats").hidden = true; $("summary").hidden = false;
    $("summary").dataset.enter = animate && !state.reduce ? "1" : "";
    $("verdictH").focus({ preventScroll: true });
    const sheet = q.get("sheet");
    if (sheet) openSheet(sheet, null);
  }

  $("tapArea").addEventListener("click", () => showBeat(state.beatIndex + 1));
  $("nextBtn").addEventListener("click", () => showBeat(state.beatIndex + 1));
  $("skipBtn").addEventListener("click", () => showSummary(true));
  $("replayBeats").addEventListener("click", () => { q.delete("beat"); q.delete("sheet"); if (state.reduce) { openSheet("comic", $("replayBeats")); return; } $("summary").hidden = true; $("beats").hidden = false; showBeat(0); });

  /* ---------- Summary ---------- */
  function payWords(v) {
    if (v.pay.certificate) return "Certificate of Orientation filed.";
    const split = v.pay.only ? ` ${v.pay.toward} toward your level, ${v.pay.only} Merit only.` : "";
    return `Paid ${v.pay.merit} Merit.${split}`;
  }

  function levelMeter(l) {
    const up = l.upTo;
    const pct = (n, m) => Math.max(0, Math.min(100, (n / m) * 100));
    const label = up ? `<b>Level ${up.lvl}</b> reached · ${up.rest} / ${up.max}` : `Clearance Level ${l.lvl} · <b>${l.to}</b> / ${l.max}`;
    return `<span class="lm-label">${label}</span>
      <span class="lm-bar" role="img" aria-label="Clearance Level ${up ? up.lvl : l.lvl}: ${up ? up.rest : l.to} of ${up ? up.max : l.max} Merit toward the next level">
        <span class="lm-was" style="width:${pct(l.from, l.max)}%"></span>
        <span class="lm-now" style="left:${pct(l.from, l.max)}%;width:${pct(l.to - l.from, l.max)}%"></span>
        <i style="left:25%"></i><i style="left:50%"></i><i style="left:75%"></i>
      </span>
      ${up ? `<span class="lm-up" aria-hidden="true">Level ${up.lvl}!</span>` : ""}`;
  }

  function splitBar(p) {
    const t = (p.toward / p.merit) * 100;
    return `<span class="split">
      <span class="split-bar" role="img" aria-label="${p.toward} Merit toward your level, ${p.only} Merit only">
        <span class="split-toward" style="width:${t}%"></span><span class="split-only" style="width:${100 - t}%"></span>
      </span>
      <span class="split-key"><span><i class="k-toward"></i><b>${p.toward}</b> toward your level</span><span><i class="k-only"></i><b>${p.only}</b> Merit only</span></span>
    </span>`;
  }

  function dropIcon(k) {
    const shapes = {
      ticket: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/>',
      stub: '<path d="M6 5h12v14H6z" stroke-dasharray="2 2"/>',
      foil: '<path d="M5 4h14v16H5z"/><path d="M8 15l8-8"/>',
      star: '<path d="M12 3l2.6 5.6 6 .6-4.5 4 1.3 6-5.4-3.2-5.4 3.2 1.3-6-4.5-4 6-.6z"/>',
      hp: '<path d="M12 20s-7-4.3-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.7-7 10-7 10z"/>',
      cert: '<circle cx="12" cy="10" r="6"/><path d="M8 15l-2 6 6-3 6 3-2-6"/>',
    };
    return `<svg class="drop-ico" viewBox="0 0 24 24" aria-hidden="true">${shapes[k] || shapes.ticket}</svg>`;
  }

  function decidedWords(v) {
    const r = v.ir, s = series(v);
    const tp = turningPoint(s);
    const youName = "you";
    if (v.won) return tp ? `Round ${tp}: your ${r.biggest.round === tp ? r.biggest.card : r.mvp.card} put ${youName} ahead for good.` : `You led from the first hit.`;
    return `Round ${tp || r.biggest.round}: ${F(v.them).name}'s ${r.biggest.card} for ${r.biggest.dmg} took the lead.`;
  }

  const TILE = {
    ir: { title: "Incident Report", sub: "What decided it, in charts", ico: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 17v-3M12 17v-6M15 17v-4"/>' },
    comic: { title: "K.O. Comic", sub: "Four panels, keep or share", ico: '<path d="M3 4h18v16H3z"/><path d="M12 4v16M3 12h9"/>' },
    sensei: { title: "Sensei's Review", sub: "One thing to try next", ico: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>' },
    replay: { title: "Watch it back", sub: "The bout reel, 2× speed", ico: '<path d="M8 5l11 7-11 7z"/>' },
  };

  function renderSummary() {
    const v = V(), you = F(v.you), them = F(v.them);
    root.dataset.outcome = v.won ? "won" : "lost";
    $("modeChip").textContent = v.mode;
    $("sumCard").innerHTML = characterCard(v.you, { stamp: stampFor(v), hpNow: v.hpLeft });
    $("outcomeStamp").textContent = v.oriented ? "Passed" : v.won ? "Won" : "Lost";
    $("outcomeStamp").dataset.kind = v.won ? "won" : "lost";
    $("outcomeStamp").dataset.long = $("outcomeStamp").textContent.length > 4 ? "1" : "";
    $("verdictH").textContent = v.verdict;
    const hpWord = `${v.hpLeft} / ${you.hp}${v.carry ? " <small>to Stop 4</small>" : ""}`;
    $("heroStats").innerHTML = `
      <div><dt>K.O.</dt><dd>Round ${v.ir.rounds}</dd></div>
      <div><dt>${v.carry ? "HP carries on" : "Your HP left"}</dt><dd>${hpWord}</dd></div>`;
    $("vsChip").innerHTML = `<img src="${art(v.them, "portrait")}" alt="" ${them.facesLeft ? 'data-faces="left"' : ""}><span>vs <b>${esc(them.name)}</b>${v.won ? "" : ` · ${v.themHp} HP left`}</span>`;
    $("sumQuote").innerHTML = `<p>“${esc(v.quote.text)}”</p><cite>${esc(v.quote.by)}</cite>`;
    $("decidedText").textContent = v.ir.tip && !v.won ? v.ir.tip.split(". ")[0] + "." : decidedWords(v);
    $("decidedBtn").dataset.open = !v.won && v.ir.tip ? "sensei" : "ir";
    $("decidedBtn").querySelector(".decided-label").textContent = !v.won && v.ir.tip ? "Sensei's tip" : "What decided it";

    const p = v.pay;
    const items = p.certificate ? [`<b>Certificate of Orientation</b>`]
      : [`<b>+${p.merit}</b> Merit`, ...p.drops.filter(([k]) => k === "ticket" || k === "foil").map(([, t]) => esc(t.split(" · ")[0]))];
    $("payItems").innerHTML = items.join('<i aria-hidden="true">·</i>');
    $("levelSum").innerHTML = p.certificate ? `<span class="lm-note">${esc(p.note)}</span>` : p.only ? splitBar(p) : levelMeter(p.level);
    $("payStrip").setAttribute("aria-label", `${payWords(v)} Open the payroll slip.`);

    $("moreTiles").innerHTML = v.tiles.map((k) => `<button type="button" class="tile" data-open="${k}">
      <svg viewBox="0 0 24 24" aria-hidden="true">${TILE[k].ico}</svg><span><b>${TILE[k].title}</b><small>${TILE[k].sub}</small></span></button>`).join("");

    $("sumActions").innerHTML = `<button type="button" class="btn primary" id="primaryBtn">${esc(v.primary.label)} <span aria-hidden="true">${v.primary.icon}</span></button>
      ${v.secondary ? `<button type="button" class="btn quiet">${esc(v.secondary)}</button>` : ""}`;
    $("sumActions").dataset.count = v.secondary ? "2" : "1";
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-open]");
    if (t) openSheet(t.dataset.open, t);
  });

  /* ---------- Sheets ---------- */
  function series(v) {
    const r = v.ir; const start = v.startHp || F(v.you).hp, themStart = F(v.them).hp;
    const you = [start], them = [themStart];
    for (let i = 0; i < r.rounds; i++) { you.push(Math.max(0, you[i] - r.them[i])); them.push(Math.max(0, them[i] - r.you[i])); }
    return { you, them };
  }
  function turningPoint(s) {
    // The round after which the leader never changed (by HP difference).
    const lead = s.you.map((y, i) => Math.sign(y - s.them[i]));
    const final = lead[lead.length - 1]; if (!final) return null;
    let k = lead.length - 1; while (k > 0 && lead[k - 1] === final) k--;
    return k || null;
  }

  function hpChart(v, w) {
    const s = series(v), n = v.ir.rounds, h = 168, pl = 26, pr = 64, pt = 14, pb = 26;
    const max = Math.max(s.you[0], s.them[0]);
    const x = (i) => pl + (i / n) * (w - pl - pr), y = (hp) => pt + (1 - hp / max) * (h - pt - pb);
    const path = (arr) => arr.map((hp, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(hp).toFixed(1)}`).join("");
    const tp = turningPoint(s);
    const grid = [0, max / 2, max].map((g) => `<line x1="${pl}" x2="${w - pr}" y1="${y(g)}" y2="${y(g)}" class="grid"/><text x="${pl - 6}" y="${y(g) + 4}" class="ax" text-anchor="end">${Math.round(g)}</text>`).join("");
    const ticks = Array.from({ length: n + 1 }, (_, i) => i).filter((i) => i === 0 || i === n || i % Math.ceil(n / 4) === 0)
      .map((i) => `<text x="${x(i)}" y="${h - 8}" class="ax" text-anchor="middle">${i === 0 ? "Start" : "R" + i}</text>`).join("");
    const tpMark = tp ? `<line x1="${x(tp)}" x2="${x(tp)}" y1="${pt - 4}" y2="${h - pb}" class="tp"/><text x="${x(tp) + 4}" y="${pt + 6}" class="tp-l">Turning point</text>` : "";
    const lab = (arr, cls, name) => `<text x="${x(n) + 6}" y="${y(arr[n]) + 4}" class="end ${cls}">${name} ${arr[n]}</text>`;
    const dy = Math.abs(y(s.you[n]) - y(s.them[n])) < 14 ? 7 : 0;
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="hpcap">
      ${grid}${ticks}${tpMark}
      <path d="${path(s.them)}" class="ln them"/><path d="${path(s.you)}" class="ln you"/>
      ${s.you.map((hp, i) => `<circle cx="${x(i)}" cy="${y(hp)}" r="2.6" class="pt you"/>`).join("")}
      ${s.them.map((hp, i) => `<rect x="${x(i) - 2.4}" y="${y(hp) - 2.4}" width="4.8" height="4.8" class="pt them"/>`).join("")}
      <g transform="translate(0,${-dy})">${lab(s.you, "you", "You")}</g><g transform="translate(0,${dy})">${lab(s.them, "them", "Them")}</g>
    </svg>
    <table class="nums"><caption id="hpcap">HP after each round. You start ${s.you[0]}, end ${s.you[n]}; ${esc(F(v.them).name)} starts ${s.them[0]}, ends ${s.them[n]}.${tp ? ` Turning point: round ${tp}.` : ""}</caption>
      <thead><tr><th scope="col">Round</th>${s.you.map((_, i) => `<th scope="col">${i ? "R" + i : "Start"}</th>`).join("")}</tr></thead>
      <tbody><tr><th scope="row">You</th>${s.you.map((n2) => `<td>${n2}</td>`).join("")}</tr><tr><th scope="row">Them</th>${s.them.map((n2) => `<td>${n2}</td>`).join("")}</tr></tbody></table>`;
  }

  function pairedRows(rows, unit = "") {
    // Each row is a comparison: one track split you | them, both numbers printed. 0 vs 28 reads as 0 vs 28.
    return `<ul class="pairs">${rows.map(([label, a, b]) => {
      const tot = a + b || 1;
      return `<li><span class="pr-num you">${a}</span><span class="pr-mid"><span class="pr-label">${esc(label)}</span>
        <span class="pr-track" aria-hidden="true"><span class="pr-you" style="width:${(a / tot) * 100}%"></span><span class="pr-them" style="width:${(b / tot) * 100}%"></span></span></span><span class="pr-num them">${b}</span></li>`;
    }).join("")}</ul>
    <table class="nums"><thead><tr><th scope="col"></th><th scope="col">You</th><th scope="col">Them</th></tr></thead><tbody>
      ${rows.map(([l, a, b]) => `<tr><th scope="row">${esc(l)}</th><td>${a}${unit}</td><td>${b}${unit}</td></tr>`).join("")}</tbody></table>`;
  }

  function roundBars(v) {
    const r = v.ir, max = Math.max(...r.you, ...r.them, 1);
    return `<ol class="rbars" aria-hidden="true">${r.you.map((a, i) => `<li><span class="rb you" style="height:${(a / max) * 100}%"></span><span class="rb them" style="height:${(r.them[i] / max) * 100}%"></span><small>${i + 1}</small></li>`).join("")}</ol>
      <table class="nums"><thead><tr><th scope="col">Round</th><th scope="col">You dealt</th><th scope="col">You took</th></tr></thead><tbody>
      ${r.you.map((a, i) => `<tr><th scope="row">R${i + 1}</th><td>${a}</td><td>${r.them[i]}</td></tr>`).join("")}</tbody></table>`;
  }

  function byCard(v) {
    const max = v.ir.byCard[0][1];
    return `<ul class="hbars">${v.ir.byCard.map(([c, d]) => `<li><span class="hb-l">${esc(c)}</span><span class="hb-t" aria-hidden="true"><span style="width:${(d / max) * 100}%"></span></span><b>${d}</b></li>`).join("")}</ul>`;
  }

  function irWords(v) {
    const r = v.ir, s = series(v), tp = turningPoint(s), them = F(v.them).name;
    const dealt = r.you.reduce((a, b) => a + b, 0), took = r.them.reduce((a, b) => a + b, 0);
    const z = r.zones.slice().sort((a, b) => b[2] - a[2])[0];
    if (v.won) return `You took the lead in <b>round ${tp}</b> and never gave it back. <b>${esc(r.mvp.card)}</b> did ${r.mvp.dmg} of your ${dealt} damage. ${esc(them)} landed ${took} in ${r.rounds} rounds, most of it ${z[0]}.`;
    return `${esc(them)} took the lead in <b>round ${tp}</b> and kept it. ${esc(them)} hit <b>${z[0]} ${z[2]} times</b>; that is where the match went. Your best card was ${esc(r.mvp.card)} (${r.mvp.dmg} damage).`;
  }

  function incidentReport(v) {
    const r = v.ir, open = q.get("open") === "1" ? " open" : "";
    const w = Math.min(($("sheet").clientWidth || 390) - 40, 560);
    return `
      <p class="ir-form">Form IR-7 · ${esc(F(v.you).name)} vs ${esc(F(v.them).name)} · ${r.rounds} rounds</p>
      <section class="ir-words" aria-labelledby="irw"><h3 id="irw">What decided it</h3><p>${irWords(v)}</p></section>
      <section class="ir-block" aria-labelledby="irhp"><h3 id="irhp">HP after each round</h3>
        <p class="ir-key"><span class="key you">You</span><span class="key them">${esc(F(v.them).name)}</span></p>
        <div class="chart-wrap">${hpChart(v, w)}</div></section>
      <dl class="ir-facts">
        <div><dt>Biggest hit</dt><dd><b>${r.biggest.dmg}</b> ${esc(r.biggest.card)}, R${r.biggest.round}</dd></div>
        <div><dt>Turning point</dt><dd><b>R${turningPoint(series(v)) || "–"}</b> ${v.won ? "you led from here" : "they led from here"}</dd></div>
        <div><dt>Your MVP card</dt><dd><b>${r.mvp.dmg}</b> ${esc(r.mvp.card)}</dd></div>
      </dl>
      <details class="ir-more"${open}><summary><span>Tale of the tape</span><small>You and them, side by side</small></summary>${pairedRows(r.tape)}</details>
      <details class="ir-more"${open}><summary><span>Where the hits landed</span><small>High, Mid, Low</small></summary>${pairedRows(r.zones)}</details>
      <details class="ir-more"><summary><span>Damage by round</span><small>${r.rounds} rounds</small></summary>${roundBars(v)}</details>
      <details class="ir-more"><summary><span>Your damage by card</span><small>${r.byCard.length} cards</small></summary>${byCard(v)}</details>
      <label class="nums-toggle"><input type="checkbox" id="numsChk" ${q.get("nums") === "1" ? "checked" : ""}> Show every chart as a table</label>`;
  }

  function payroll(v) {
    const p = v.pay;
    return `<p class="ir-form">Department payroll · Form PF-1</p>
      <p class="slip-total">${p.certificate ? "Certificate filed" : `+${p.merit} Merit`}</p>
      <ul class="slip-lines">${p.lines.map(([a, b]) => `<li><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join("")}</ul>
      ${p.timesheet ? `<p class="slip-ts">${esc(p.timesheet)}</p>` : ""}
      ${p.only ? splitBar(p) : p.certificate ? "" : `<div class="slip-meter">${levelMeter(p.level)}</div>`}
      <p class="slip-note">${esc(p.note)}</p>
      ${p.drops.length ? `<h3 class="slip-h">Also filed</h3><ul class="pay-drops pay-drops--list">${p.drops.map(([k, t]) => `<li data-kind="${k}">${dropIcon(k)}<span>${esc(t)}</span></li>`).join("")}</ul>` : ""}
      ${p.stamps ? `<p class="slip-note">${esc(p.stamps)}.</p>` : ""}
      ${v.unlocks ? `<h3 class="slip-h">New at Level ${p.level.upTo.lvl}</h3><ul class="unlocks">${v.unlocks.map((u) => `<li>${esc(u)}<small>Find it in the Command Desk</small></li>`).join("")}</ul>` : ""}`;
  }

  function comic(v) {
    const you = v.you, them = v.them, winner = v.won ? you : them, loser = v.won ? them : you;
    const cap = [`Round ${v.ir.rounds}. ${F(winner).name} squares up.`, v.finisher, "WHUMP!", "Case closed."];
    return `<p class="ir-form">Paper-Fu · Knockout Edition · Round ${v.ir.rounds}</p>
      <ol class="comic">
        <li><img src="${art(winner, "portrait")}" alt=""><p>${esc(cap[0])}</p></li>
        <li><img src="${art(winner, "victory")}" alt=""><p>${esc(cap[1])}</p></li>
        <li class="sfx"><b>${cap[2]}</b></li>
        <li><img src="${F(loser).noSprites ? art(loser, "portrait") : art(loser, "defeat")}" alt=""><p>${esc(cap[3])} ${esc(F(winner).name)} wins.</p></li>
      </ol>`;
  }

  function sensei(v) {
    const tip = v.ir.tip || `You won the Mid exchanges ${v.ir.zones[1][1]} to ${v.ir.zones[1][2]}. Next match, try opening High: ${F(v.them).name} guarded High least.`;
    return `<p class="ir-form">Sensei's Review</p><figure class="sensei"><img src="art/sensei-ducktape-portrait.webp" alt=""><figcaption><b>One thing to try next</b><p>${esc(tip)}</p></figcaption></figure>`;
  }

  const SHEETS = {
    ir: { title: "Incident Report", body: incidentReport, foot: () => `<button type="button" class="btn primary" data-open="replay">Watch the replay <span aria-hidden="true">▶</span></button><button type="button" class="btn quiet">Copy link</button>` },
    pay: { title: "Payroll", body: payroll, foot: () => "" },
    comic: { title: "K.O. Comic", body: comic, foot: () => `<button type="button" class="btn quiet">Save the strip</button>` },
    sensei: { title: "Sensei's Review", body: sensei, foot: () => "" },
    replay: { title: "Instant Replay", body: (v) => `<p class="ir-form">Department Film Room</p><div class="reel-stub"><img src="${art(v.you, "portrait")}" alt=""><span>The bout reel plays here (decision 67). Back returns to the result.</span><img src="${art(v.them, "portrait")}" alt="" ${F(v.them).facesLeft ? "" : 'data-faces="right"'}></div>`, foot: () => "" },
  };

  function openSheet(kind, opener) {
    const v = V(), def = SHEETS[kind]; if (!def) return;
    state.opener = opener || state.opener || $("verdictH");
    $("sheet").dataset.kind = kind;
    $("sheet").hidden = false; $("sheetScrim").hidden = false;
    $("sheetTitle").textContent = def.title;
    $("sheetBody").innerHTML = def.body(v);
    $("sheetFoot").innerHTML = def.foot(v);
    $("sheetFoot").hidden = !def.foot(v);
    $("summary").inert = true;
    root.dataset.nums = q.get("nums") === "1" ? "1" : "";
    const chk = $("numsChk"); if (chk) chk.addEventListener("change", () => root.dataset.nums = chk.checked ? "1" : "");
    $("sheetBody").scrollTop = 0;
    $("sheetBack").focus({ preventScroll: true });
  }
  function closeSheet(silent) {
    $("sheet").hidden = true; $("sheetScrim").hidden = true; $("summary").inert = false;
    if (!silent && state.opener) state.opener.focus({ preventScroll: true });
  }
  $("sheetBack").addEventListener("click", () => closeSheet(false));
  $("sheetScrim").addEventListener("click", () => closeSheet(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("sheet").hidden) { e.preventDefault(); closeSheet(false); }
    else if (e.key === "Escape" && !$("beats").hidden) { showSummary(true); }
    if (e.key === "Tab" && !$("sheet").hidden) {
      const f = [...$("sheet").querySelectorAll("button, summary, input, [href]")].filter((el) => el.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* ---------- Study controls ---------- */
  function applyEnv() {
    root.dataset.theme = state.theme;
    root.dataset.motion = state.reduce ? "reduce" : "full";
  }
  $("vSel").innerHTML = Object.entries(VARIANTS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("");
  $("vSel").value = state.v; $("tSel").value = state.theme; $("rmChk").checked = state.reduce;
  $("studyToggle").addEventListener("click", () => { const p = $("studyPanel"); p.hidden = !p.hidden; $("studyToggle").setAttribute("aria-expanded", String(!p.hidden)); });
  $("vSel").addEventListener("change", (e) => { state.v = e.target.value; q.delete("beat"); q.delete("sheet"); startResult(); });
  $("tSel").addEventListener("change", (e) => { state.theme = e.target.value; applyEnv(); });
  $("rmChk").addEventListener("change", (e) => { state.reduce = e.target.checked; applyEnv(); });
  $("restart").addEventListener("click", () => { q.delete("beat"); q.delete("sheet"); startResult(); });

  applyEnv();
  startResult();
})();
