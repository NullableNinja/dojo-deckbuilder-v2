// Recommended app shell (nav study, Dec 11, after Tommy's pick). A static, clickable prototype in plain JS.
//   Thumb Tabs bar (phone/tablet) or rail (desktop): Home · Story · PLAY · Cards · Desk
//   Command Desk: the one full-screen menu, opened from the Desk tab
//   Field Agent ID card: the user menu, in three finished variants (?card=a|b|c). Sign-in lives on and behind the card.
// One place list feeds the bar, the Desk, the Play page, gates and search. One busy registry feeds the sign-in reminder.
(() => {
  "use strict";
  const P = new URLSearchParams(location.search);
  const root = document.documentElement;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const reduced = () => root.dataset.motion === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (P.has("shots")) document.body.dataset.shots = "";
  if (P.get("rm") === "1") root.dataset.motion = "reduced";
  const CARD = ["a", "b", "c"].includes(P.get("card")) ? P.get("card") : "c";
  document.body.dataset.card = CARD;

  // ---------- Lighting: Device / Light / Dark ----------
  let lighting = P.get("theme") || "system";
  const applyLighting = () => { root.dataset.theme = lighting === "dark" || (lighting === "system" && matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light"; };
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyLighting);
  applyLighting();

  // ---------- The pretend player (names come from the platform branch's generator: "<adjective> <noun> #0000") ----------
  const LEVEL = Number(P.get("level") || 14);
  const PLAYER = LEVEL <= 1
    ? { name: "Ancient Badger", no: "9769", quip: "Fresh off the bus.", merit: 40, from: 0, to: 100, cards: 0, tickets: 1, streak: 0, played: 0, diploma: "White Diploma" }
    : LEVEL <= 5
      ? { name: "Polite Koi", no: "8524", quip: "Bows first. Hits second.", merit: 820, from: 700, to: 1000, cards: 96, tickets: 2, streak: 2, played: 14, diploma: "White Diploma" }
      : { name: "Lacquered Falcon", no: "6611", quip: "Fights with honor. Mostly.", merit: 4200, from: 3900, to: 4375, cards: 320, tickets: 3, streak: 6, played: 212, diploma: "Purple Diploma" };
  PLAYER.avatar = "avatar-trash-panda";
  const cloud = { configured: P.get("cloud") !== "off", signedIn: P.get("auth") === "in", framed: P.get("framed") === "1", providers: P.get("providers") === "1", sync: P.get("sync") || "ok", email: "falcon.6611@example.com" };
  const masked = (e) => e.replace(/^(.).*(@.*)$/, "$1•••••$2");
  function accountState() {
    if (!cloud.configured) return "local";
    if (cloud.framed) return "framed";
    if (!cloud.signedIn) return "out";
    return ["offline", "attention", "toolarge"].includes(cloud.sync) ? "attention" : "in";
  }
  const BADGE_WORD = { local: "Saved here", framed: "Own tab", out: "Not on file", in: "On file", attention: cloud.sync === "offline" ? "Offline" : "Needs a look" };

  // ---------- One place list ----------
  // owner: the bar tab that owns the page (exactly one). drawer: its Desk drawer. lvl: the Clearance Level that opens it.
  const PLACES = [
    { id: "home", name: "Home", owner: "home", lvl: 1 },
    { id: "duel", name: "Quick Duel", owner: "play", drawer: "play", lvl: 1, art: "gramma-uppercut", note: "You vs the computer · one fight", lead: true, route: "match" },
    { id: "story", name: "Story Mode", owner: "story", drawer: "play", lvl: 1, art: "paper-crane", note: LEVEL > 1 ? "Act II · page 3 of 9" : "Six acts · start with Act I", alias: "campaign story" },
    { id: "ladder", name: "Corporate Ladder", owner: "play", drawer: "play", lvl: 1, art: "sensei-ducktape", note: LEVEL > 1 ? "Floor 3 of 7 · your run is waiting" : "7 floors · the best Merit", alias: "run roguelite field test" },
    { id: "friends", name: "Fight a Friend", owner: "play", drawer: "play", lvl: 10, art: "coach-karen", note: "1 postcard waiting", alias: "friend duels postcard" },
    { id: "cases", name: "Case Files", owner: "play", drawer: "play", lvl: 10, art: "lord-leasehold", note: "Case 2 of 4 · The Leasehold Affair" },
    { id: "blitz", name: "Boss Blitz", owner: "play", drawer: "play", lvl: 10, art: "chairman-foldwell", note: "Rival → Mini-Boss → Final", alias: "boss fight", isNew: true },
    { id: "daily", name: "Daily Bout", owner: "home", drawer: "today", lvl: 4, art: "karatesaurus", note: "Today's seed · 6-day streak", today: true },
    { id: "jobs", name: "Job Board", owner: "home", drawer: "today", lvl: 8, art: "custodian-kwon", note: "3 jobs posted", today: true },
    { id: "review", name: "Quarterly Review", owner: "home", drawer: "today", lvl: 15, art: "ronin-reroll", note: "This week's boss" },
    { id: "cards", name: "Card Library", owner: "cards", drawer: "collect", lvl: 2, art: "card-axe-kick", note: "Both printings · search", alias: "library", card: true },
    { id: "collection", name: "Collection", owner: "cards", drawer: "collect", lvl: 2, art: "card-bassai-dai", note: `${PLAYER.tickets} Booster Tickets`, card: true },
    { id: "personnel", name: "Personnel Files", owner: "story", drawer: "collect", lvl: 3, art: "auntie-parry", note: "41 fighters · seals" },
    { id: "replay", name: "Instant Replay", owner: "play", drawer: "collect", lvl: 5, art: "honorable-trash", note: "Your last 10 matches", alias: "your replays" },
    { id: "forge", name: "Card Forge", owner: "cards", drawer: "collect", lvl: 7, art: "janitor-joe", note: "Design your own cards" },
    { id: "fundamentals", name: "The Fundamentals", owner: "play", drawer: "learn", lvl: 1, art: "crash-test", note: "Four exams · start with the Dummy", alias: "exams" },
    { id: "kata", name: "Kata Problems", owner: "play", drawer: "learn", lvl: 6, art: "librarian-lin", note: "3 new puzzles", alias: "puzzles" },
    { id: "quickstart", name: "Quick Start", owner: "desk", drawer: "learn", ref: true, note: "Set up and play round one" },
    { id: "rules", name: "Full Rules", owner: "desk", drawer: "learn", ref: true, note: "Every official procedure" },
    { id: "manual", name: "Field Manual", owner: "desk", drawer: "learn", ref: true, note: "Terms, rewards, rulings, house rules", alias: "glossary rulings house rules merit" },
    { id: "backstory", name: "Backstory", owner: "story", drawer: "learn", ref: true, note: "Why a filing cabinet became sacred" },
    { id: "settings", name: "Settings", owner: "agent", lvl: 1, alias: "preferences lighting theme" },
    { id: "match", name: "Quick Duel", owner: "play", lvl: 1 },
  ];
  const byId = Object.fromEntries(PLACES.map((p) => [p.id, p]));
  const open = (p) => p.ref || (p.lvl ?? 1) <= LEVEL;
  const DRAWERS = [{ id: "play", name: "Play" }, { id: "today", name: "Today" }, { id: "collect", name: "Collect" }, { id: "learn", name: "Learn" }];
  const TABS = [
    { id: "home", name: "Home", href: "#home", icon: "home" },
    { id: "story", name: "Story", href: "#story", icon: "story" },
    { id: "play", name: "Play", href: "#play", icon: "play" },
    { id: "cards", name: "Cards", href: "#cards", icon: "cards", lvl: 2 },
    { id: "desk", name: "Desk", icon: "desk" },
  ];
  const svg = (body, attrs = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"') => `<svg class="icon" viewBox="0 0 24 24" ${attrs} aria-hidden="true">${body}</svg>`;
  const ICON = {
    home: svg('<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>'),
    story: svg('<path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6v14"/>'),
    play: svg('<path d="M7 4v16l13-8z"/>', 'fill="currentColor"'),
    cards: svg('<rect x="4" y="6" width="12" height="15" rx="1"/><path d="M8 3h12v14"/>'),
    desk: svg('<rect x="3" y="3" width="7.5" height="7.5"/><rect x="13.5" y="3" width="7.5" height="7.5"/><rect x="3" y="13.5" width="7.5" height="7.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5"/>'),
    search: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>', 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"'),
    back: svg('<path d="M15 5 8 12l7 7"/>', 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"'),
    mail: svg('<rect x="3" y="5" width="18" height="14" rx="1"/><path d="m3 6 9 7 9-7"/>'),
    device: svg('<rect x="7" y="3" width="10" height="18" rx="2"/>'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'),
    moon: svg('<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>'),
    gear: svg('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'),
    ticket: svg('<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>'),
    save: svg('<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>'),
    flip: svg('<path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2"/><path d="M20 4v5h-5M4 20v-5h5"/>'),
    close: svg('<path d="M6 6l12 12M18 6 6 18"/>', 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"'),
  };
  const iconSized = (name, px = 18) => ICON[name].replace('class="icon"', `class="icon" width="${px}" height="${px}"`);

  // ---------- Busy registry: "something is in the player's hands" ----------
  const busy = new Set();
  let lastBusyEnd = 0;
  function setBusy(reason, on) {
    if (on) { busy.add(reason); if (memoShown) hideMemo("stepped aside"); }
    else if (busy.delete(reason)) lastBusyEnd = Date.now();
  }

  // ---------- Routing ----------
  let route = "home", sub = "";
  function parse() {
    const [r, s] = (location.hash.slice(1) || "home").split("/");
    route = byId[r] || r === "play" ? r : "home";
    sub = s || "";
  }
  const ownerOf = (r) => (r === "play" ? "play" : byId[r]?.owner || "home");
  const wide = matchMedia("(min-width: 1100px)");

  // ---------- Top bar ----------
  const topbar = document.createElement("header");
  topbar.className = "topbar";
  const nav = document.createElement("nav");
  nav.className = "thumbbar";
  nav.setAttribute("aria-label", "Main");
  document.body.prepend(topbar);
  document.body.append(nav);
  const merit = (n) => n.toLocaleString("en-US");
  const frac = () => Math.round(((PLAYER.merit - PLAYER.from) / (PLAYER.to - PLAYER.from)) * 100);
  const nextUnlock = () => { const l = PLACES.filter((p) => !p.ref && p.lvl > LEVEL).sort((a, b) => a.lvl - b.lvl); return l.length ? { lvl: l[0].lvl, names: l.filter((p) => p.lvl === l[0].lvl).map((p) => p.name) } : null; };

  function renderTop() {
    const place = route === "play" ? { name: "Play" } : byId[route];
    const owner = ownerOf(route);
    const isRoot = ["home", "story", "play", "cards"].includes(route);
    const ownerName = owner === "agent" ? "Field Agent" : owner === "desk" ? "Desk" : TABS.find((t) => t.id === owner)?.name;
    const acct = accountState();
    topbar.innerHTML = `
      ${isRoot ? `<a class="brand" href="#home" aria-label="Dojo Deckbuilder, Home"><img src="art/brand-emblem.webp" alt=""></a>`
        : `<a class="back" href="${owner === "agent" || owner === "desk" ? "#home" : TABS.find((t) => t.id === owner).href}" aria-label="Back to ${esc(ownerName)}">${ICON.back}</a>`}
      <div class="titlebox">${isRoot ? "" : `<small>${esc(ownerName)}</small>`}<b>${esc(route === "home" ? "Home" : place.name)}</b></div>
      <button type="button" class="tool search-icon" data-act="search" aria-label="Search modes, cards and rules" aria-keyshortcuts="/">${ICON.search}</button>
      <button type="button" class="badge" id="badge" data-account="${acct}" aria-haspopup="dialog" aria-expanded="false" aria-controls="agent"
        aria-label="Your Field Agent ID card. ${esc(PLAYER.name)}, Clearance Level ${LEVEL}. ${acct === "out" ? "Not signed in: progress is only on this device" : acct === "in" ? "Signed in and synced" : acct === "attention" ? "Signed in, sync needs a look" : "Saved on this device"}">
        <span class="badge-photo"><img src="art/${PLAYER.avatar}.webp" alt=""></span>
        <span class="badge-text"><span class="badge-name">${esc(PLAYER.name)}</span><b>L${LEVEL}</b><small>${BADGE_WORD[acct]}</small></span>
      </button>`;
  }

  function renderNav() {
    const owner = ownerOf(route);
    const nu = nextUnlock();
    nav.innerHTML = `<a class="rail-brand" href="#home" aria-label="Dojo Deckbuilder, Home"><img src="art/brand-emblem.webp" alt=""><span><b>DOJO</b><em>DECKBUILDER</em></span></a>
      <button type="button" class="rail-search" data-act="search" aria-keyshortcuts="/">${ICON.search}<span>Search modes, cards, rules…</span><kbd aria-hidden="true">/</kbd></button>
      <div class="tabs-row">${TABS.map((t) => {
        const locked = t.lvl && t.lvl > LEVEL;
        const cur = t.id !== "desk" && owner === t.id ? (route === t.id ? "page" : "true") : null;
        const label = locked ? `${t.name}, sealed until Clearance Level ${t.lvl}` : t.name;
        const inner = `${ICON[t.icon]}<b>${t.name}</b>${locked ? `<span class="seal" aria-hidden="true">LV ${t.lvl}</span>` : ""}`;
        if (t.id === "desk") return `<button type="button" class="ttab ttab--desk" data-act="desk" aria-haspopup="dialog" aria-expanded="${overlay === "desk"}" aria-controls="desk" ${owner === "desk" ? 'aria-current="true"' : ""}>${inner}</button>`;
        return `<a class="ttab${t.id === "play" ? " ttab--play" : ""}" href="${t.href}" ${cur ? `aria-current="${cur}"` : ""} aria-label="${esc(label)}">${inner}</a>`;
      }).join("")}</div>
      ${nu ? `<div class="rail-foot"><span class="lvseal" aria-hidden="true">${LEVEL}</span><span><b>Clearance Level ${LEVEL}</b><small>Next: ${esc(nu.names[0])} at Level ${nu.lvl}</small><span class="meter" role="img" aria-label="${frac()}% of the way to Level ${LEVEL + 1}"><i style="width:${frac()}%"></i></span></span></div>` : ""}`;
  }

  // ---------- Pages ----------
  const main = document.createElement("main");
  main.id = "main"; main.tabIndex = -1;
  topbar.after(main);

  function tile(p, opts = {}) {
    const here = route === p.id || (p.route && route === p.route);
    const sealed = !open(p);
    const href = p.route ? `#${p.route}` : `#${p.id}`;
    const left = p.lvl - LEVEL;
    const art = p.art ? `<span class="tile-art${p.card ? " is-card" : ""}"><img src="art/${p.art}.webp" alt=""></span>` : "";
    if (sealed) return `<button type="button" class="tile tile--sealed" data-sealed="${p.id}" aria-label="${esc(p.name)}. Sealed until Clearance Level ${p.lvl}. You are Level ${LEVEL}.">
        <span class="tile-paper" aria-hidden="true"></span>${art}<span class="lvseal lvseal--solid" aria-hidden="true"><small>LV</small>${p.lvl}</span>
        <span class="tile-copy"><b>${esc(p.name)}</b><small>Opens at Level ${p.lvl} · ${left} level${left === 1 ? "" : "s"} to go</small></span></button>`;
    return `<a class="tile${p.lead && !opts.plain ? " tile--lead" : ""}" href="${href}" ${here ? 'aria-current="page"' : ""}>
        <span class="tile-paper" aria-hidden="true"></span>
        ${here ? '<span class="tile-tag tile-tag--here">You are here</span>' : p.isNew && LEVEL >= p.lvl ? '<span class="tile-tag">New</span>' : p.today ? '<span class="tile-tag">Today</span>' : ""}
        ${art}<span class="tile-copy">${p.lead ? `<small class="go">${iconSized("play", 14)} Play now</small>` : ""}<b>${esc(p.name)}</b><small>${esc(p.note || "")}</small></span></a>`;
  }
  function drawerContent(d) {
    const items = PLACES.filter((p) => p.drawer === d && !p.ref);
    const opened = items.filter(open), sealed = items.filter((p) => !open(p)).sort((a, b) => a.lvl - b.lvl);
    const next = sealed[0], rest = sealed.slice(1);
    const refs = PLACES.filter((p) => p.drawer === d && p.ref);
    let html = "";
    if (!opened.length && next) html += `<p class="empty-line">Nothing in ${DRAWERS.find((x) => x.id === d).name} yet. Every finished match earns Merit toward Level ${next.lvl}.</p>`;
    html += `<div class="drawer-grid">${opened.map((p) => tile(p)).join("")}${next ? tile(next) : ""}</div>`;
    if (rest.length) html += `<div class="shelf"><span class="shelf-label">Also sealed</span>${rest.map((p) => `<button type="button" class="chip" data-sealed="${p.id}" aria-label="${esc(p.name)}, sealed until Level ${p.lvl}"><span class="mini-seal" aria-hidden="true">${p.lvl}</span>${esc(p.name)}</button>`).join("")}</div>`;
    if (refs.length) html += `<div class="refs">${refs.map((p) => `<a class="ref" href="#${p.id}"${route === p.id ? ' aria-current="page"' : ""}><span class="grow"><b>${esc(p.name)}</b><small>${esc(p.note)}</small></span><span class="chev" aria-hidden="true">›</span></a>`).join("")}</div>`;
    return html;
  }
  const drawerHint = (d) => {
    const items = PLACES.filter((p) => p.drawer === d);
    const n = items.filter(open).length;
    if (!n) return `Opens Lv ${Math.min(...items.map((p) => p.lvl))}`;
    return d === "learn" ? "Rules & exams" : `${n} open`;
  };

  // The one left/right paging component (pages study). kind "desk" = Command Desk drawer tabs; "quiet" = page tabs.
  function folderHTML(id, label, tabs, active, kind = "quiet") {
    return `<section class="folder folder--${kind}" data-folder="${id}" aria-label="${esc(label)}">
      <div class="folder-strip"><button type="button" class="folder-step" data-step="prev" aria-label="Previous tab">‹</button>
      <div class="folder-tabs" role="tablist" aria-label="${esc(label)}">${tabs.map((t) => `<button type="button" role="tab" id="${id}-tab-${t.id}" data-tab="${t.id}" aria-controls="${id}-panel-${t.id}" aria-selected="${t.id === active}" tabindex="${t.id === active ? 0 : -1}"><b>${esc(t.name)}</b>${t.hint ? `<small>${esc(t.hint)}</small>` : ""}</button>`).join("")}</div>
      <button type="button" class="folder-step" data-step="next" aria-label="Next tab">›</button></div>
      <div class="desk-cols">${tabs.map((t) => `<div class="folder-panel" role="tabpanel" id="${id}-panel-${t.id}" aria-labelledby="${id}-tab-${t.id}" tabindex="-1" ${t.id === active ? "" : "hidden"}><h3 class="col-title">${esc(t.name)}<small>${esc(t.hint || "")}</small></h3>${t.body}</div>`).join("")}</div>
      <span class="sr-only" aria-live="polite"></span></section>`;
  }
  const SWIPE = { distance: 50, flickDistance: 20, flickSpeed: 0.5, sideways: 1.5, edge: 24 };
  function wireFolder(folder, { hash = true, remember } = {}) {
    const id = folder.dataset.folder;
    const tabs = $$('[role="tab"]', folder);
    const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
    const live = $(".sr-only[aria-live]", folder);
    const prev = $('[data-step="prev"]', folder), next = $('[data-step="next"]', folder);
    const strip = $(".folder-tabs", folder);
    let at = Math.max(0, tabs.findIndex((t) => t.getAttribute("aria-selected") === "true"));
    const steps = () => { const over = strip.scrollWidth > strip.clientWidth + 2; folder.classList.toggle("has-steps", over); };
    function show(i, how) {
      if (i < 0 || i >= tabs.length) return;
      const from = at; at = i;
      tabs.forEach((t, k) => { t.setAttribute("aria-selected", String(k === at)); t.tabIndex = k === at ? 0 : -1; });
      panels.forEach((p, k) => { p.hidden = k !== at; p.classList.remove("is-from-right", "is-from-left"); });
      if (how !== "load" && from !== at && !reduced()) panels[at].classList.add(at > from ? "is-from-right" : "is-from-left");
      prev.disabled = at === 0; next.disabled = at === tabs.length - 1;
      const t = tabs[at].getBoundingClientRect(), s = strip.getBoundingClientRect();
      if (t.left < s.left + 10) strip.scrollLeft += t.left - s.left - 24; else if (t.right > s.right - 14) strip.scrollLeft += t.right - s.right + 24;
      if (how !== "load" && hash) history.replaceState(null, "", `#${id}/${tabs[at].dataset.tab}`);
      if (remember) remember(tabs[at].dataset.tab);
      if (how === "swipe" || how === "step") { live.textContent = `Page ${at + 1} of ${tabs.length}, ${tabs[at].querySelector("b").textContent}`; panels[at].focus({ preventScroll: true }); }
    }
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => show(i, "click"));
      t.addEventListener("keydown", (e) => {
        const n = tabs.length;
        const to = e.key === "ArrowRight" ? (at + 1) % n : e.key === "ArrowLeft" ? (at - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
        if (to < 0) return; e.preventDefault(); show(to, "key"); tabs[to].focus();
      });
    });
    prev.addEventListener("click", () => show(at - 1, "step"));
    next.addEventListener("click", () => show(at + 1, "step"));
    panels.forEach((panel) => {
      let start = null;
      panel.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" || !e.isPrimary) return; start = { x: e.clientX, y: e.clientY, t: e.timeStamp, ignored: !!e.target.closest("[data-pager-ignore], input, .shelf") }; });
      panel.addEventListener("pointerup", (e) => {
        const s = start; start = null; if (!s || s.ignored || (wide.matches && folder.closest(".desk"))) return;
        const dx = e.clientX - s.x, dy = e.clientY - s.y, ms = e.timeStamp - s.t;
        if (s.x < SWIPE.edge || s.x > innerWidth - SWIPE.edge) return;
        const across = Math.abs(dx);
        if (across < SWIPE.sideways * Math.abs(dy)) return;
        const flick = across >= SWIPE.flickDistance && across / Math.max(1, ms) >= SWIPE.flickSpeed;
        if (across < SWIPE.distance && !flick) return;
        show(at + (dx < 0 ? 1 : -1), "swipe");
      });
      panel.addEventListener("pointercancel", () => { start = null; });
    });
    show(at, "load");
    steps(); addEventListener("resize", steps);
  }

  function pageHome() {
    const first = LEVEL <= 1;
    const today = PLACES.filter((p) => p.drawer === "today");
    return `<div class="page-head"><span class="eyebrow">Home · Thursday night</span><h1>${first ? "Welcome, Agent." : "Evening, Agent."}</h1></div>
      <section class="hero" aria-labelledby="hero-t"><div><span class="eyebrow">${first ? "Start here" : "Pick up where you left off"}</span>
        <h2 id="hero-t">${first ? "Your first match" : "The Corporate Ladder"}</h2>
        <p>${first ? "Orientation Day: a guided fight against the Crash Test Dummy. About ten minutes, and it pays Merit." : "Floor 3 of 7 · Sensei Ducktape · 18 HP carried over"}</p>
        <a class="btn btn--primary" href="#${first ? "match" : "ladder"}">${iconSized("play")}${first ? "Start Orientation Day" : "Continue the climb"}</a></div>
        <img src="art/${first ? "crash-test" : "sensei-ducktape"}.webp" alt=""></section>
      <div class="section-label">Today</div>
      <div class="row-cards">${today.map((p) => open(p)
        ? `<a class="paper mini" href="#${p.id}"><span class="eyebrow">Today</span><h3>${esc(p.name)}</h3><p>${esc(p.note)}</p></a>`
        : `<button type="button" class="paper mini mini--sealed" data-sealed="${p.id}"><span class="eyebrow">Opens at Level ${p.lvl}</span><h3>${esc(p.name)}</h3><p>${p.lvl - LEVEL} level${p.lvl - LEVEL === 1 ? "" : "s"} to go</p></button>`).join("")}
        <a class="paper mini" href="#story"><span class="eyebrow">Story Mode</span><h3>${LEVEL > 1 ? "Act II · Stop 4" : "Act I"}</h3><p>Auntie Parry has a complaint to file.</p></a></div>
      <div class="section-label">Your record</div>
      <a class="stamp-line" href="#collection/record"><span class="lvseal">${LEVEL}</span><span style="flex:1"><b class="label">Dojo Record · ${PLAYER.diploma}</b><br><small class="muted">${merit(PLAYER.merit)} Merit · ${merit(PLAYER.to - PLAYER.merit)} to Level ${LEVEL + 1}</small></span><span class="chev" aria-hidden="true">›</span></a>`;
  }
  function pagePlay() {
    return `<div class="page-head"><span class="eyebrow">Play</span><h1>Pick a fight</h1><p>Every way to play. Sealed modes say exactly when they open.</p></div><div class="desk-like">${drawerContent("play")}
      <div class="section-label">Practise</div><div class="drawer-grid">${tile(byId.fundamentals, { plain: true })}${tile(byId.kata)}</div></div>`;
  }
  function gate(p) {
    const left = p.lvl - LEVEL;
    return `<div class="gate paper"><div class="bigseal">LV ${p.lvl}<br>ONLY</div><span class="eyebrow">Opens at Clearance Level ${p.lvl}</span><h1>${esc(p.name)}</h1>
      <p>${esc(p.note || "")}</p><div class="meter" role="img" aria-label="Level ${LEVEL} of ${p.lvl}"><i style="width:${Math.round((LEVEL / p.lvl) * 100)}%"></i></div>
      <p class="muted">You are Level ${LEVEL}. ${left} level${left === 1 ? "" : "s"} to go. Every finished match pays Merit; the Ladder pays the most.</p>
      <div class="btnrow"><a class="btn btn--primary" href="#ladder">Earn Merit on the Ladder</a><a class="btn" href="#match">Quick Duel</a></div></div>`;
  }
  function accountPanel() {
    const s = accountState();
    const lines = {
      local: ["Saved on this device", "This build has no sign-in. Keep a save file as your backup."],
      framed: ["Open Paper-Fu in its own tab", "Sign-in and account buttons are switched off inside another site's frame."],
      out: ["Keep your progress safe", `${LEVEL > 1 ? `Level ${LEVEL} and ${PLAYER.cards} cards live` : "Your progress lives"} only in this browser. Sign in once and it follows you to every device.`],
      in: ["Synced 2 min ago", masked(cloud.email)],
      attention: ["Sync needs a look", "Another device was saving at the same time. Trying again shortly."],
    }[s];
    const btn = s === "local" || s === "framed" ? "" : `<button type="button" class="btn${s === "out" ? " btn--primary" : ""}" data-act="agent" data-view="${s === "out" ? "pitch" : "account"}">${s === "out" ? `${iconSized("mail")}Sign in on your ID card` : "Open your ID card"}</button>`;
    return `<div class="paper acct-panel" data-account="${s}"><span class="minstamp minstamp--${s}">${esc(BADGE_WORD[s])}</span><b class="label">${esc(lines[0])}</b><p class="muted">${esc(lines[1])}</p>${btn}</div>`;
  }
  function pageSettings() {
    const row = (b, s) => `<button type="button"><span class="grow"><b>${b}</b><small>${s}</small></span><span class="chev" aria-hidden="true">›</span></button>`;
    const tabs = [
      { id: "you", name: "You", hint: PLAYER.name, body: `<div class="rowlist">${row("Agent name", `${esc(PLAYER.name)} #${PLAYER.no} · roll a new one or type your own`)}${row("Avatar", "Honorable Trash Panda")}${row("Motion", "Follow my device")}</div>` },
      { id: "look", name: "Look", hint: lighting === "system" ? "Device" : lighting, body: `<div class="paper"><h3 class="label" style="margin-bottom:8px">Lighting</h3>${lightingSeg()}</div>` },
      { id: "play", name: "Play", hint: "2nd printing", body: `<div class="rowlist">${row("Printing", "Second Printing")}${row("House rules", "Off")}</div>` },
      { id: "account", name: "Account & saves", hint: BADGE_WORD[accountState()], body: `${accountPanel()}<div class="section-label">On this device</div><div class="rowlist">${row("Back up now", "Save file · last backup today")}${row("Transfer code", "Move a save without an account")}${row("Automatic backups", "3 kept on this device")}</div>` },
    ];
    const active = tabs.some((t) => t.id === sub) ? sub : "you";
    return `<div class="page-head"><span class="page-crumb">Field Agent › Settings</span><h1>Settings</h1></div>${folderHTML("settings", "Settings", tabs, active)}`;
  }
  function pageCollection() {
    const tabs = [
      { id: "packs", name: "Packs", hint: `${PLAYER.tickets} tickets`, body: `<div class="paper"><span class="eyebrow">Series 1 · First Printing</span><h2 class="display" style="font-size:22px">Open pack</h2><p class="muted">${PLAYER.tickets} Booster Tickets ready.</p><a class="btn btn--primary" href="#collection/packs" style="margin-top:10px">Open a pack</a></div>` },
      { id: "record", name: "Dojo Record", hint: `Level ${LEVEL}`, body: `<div class="paper"><span class="eyebrow">Your Dojo Record · the only copy</span><h2 class="display" style="font-size:24px">Clearance Level ${LEVEL}</h2><div class="meter" style="margin:8px 0"><i style="width:${frac()}%"></i></div><p class="muted">${merit(PLAYER.merit)} Merit · ${merit(PLAYER.to - PLAYER.merit)} to Level ${LEVEL + 1}</p></div>` },
      { id: "unlocks", name: "Unlocks", hint: "15 of 41", body: `<div class="paper"><span class="eyebrow">Next</span><h2 class="display" style="font-size:22px">Sensei Ducktape</h2><p class="muted">Clearance Level 15 · 175 Merit away</p></div>` },
      { id: "wardrobe", name: "Wardrobe", hint: "9 earned", body: `<div class="paper"><h2 class="display" style="font-size:22px">What you wear</h2><p class="muted">Card back, mat frame, title, Diploma.</p></div>` },
    ];
    return `<div class="page-head"><span class="page-crumb">Cards › Collection</span><h1>Collection</h1></div>${folderHTML("collection", "Collection", tabs, tabs.some((t) => t.id === sub) ? sub : "packs")}`;
  }
  function pageStory() {
    const acts = ["Prologue", "Act I", "Act II", "Act III", "Act IV"].map((n, i) => ({ id: `act${i}`, name: n, hint: i <= 2 ? (i < 2 ? "Filed" : "Page 3 of 9") : "Sealed", body: i <= 2 ? `<div class="paper"><span class="eyebrow">${n}</span><h2 class="display" style="font-size:22px">${i === 2 ? "The Hearing Continues" : "Filed"}</h2><p class="muted">${i === 2 ? "Auntie Parry has a complaint to file." : "Every page of this act is filed."}</p>${i === 2 ? '<a class="btn btn--primary" href="#match" style="margin-top:10px">Continue Act II</a>' : ""}</div>` : `<p class="empty-line">Opens when the act before it is filed.</p>` }));
    return `<div class="page-head"><span class="eyebrow">Story Mode</span><h1>Story Mode</h1><p>Swipe left or right to change acts.</p></div>${folderHTML("story", "Story Mode acts", acts, sub || "act2")}`;
  }
  function pageGeneric(p) {
    return `<div class="page-head"><span class="page-crumb">${esc(TABS.find((t) => t.id === p.owner)?.name || "Desk")} › ${esc(p.name)}</span><h1>${esc(p.name)}</h1><p>${esc(p.note || "")}</p></div>
      <div class="paper placeholder"><p class="label">${esc(p.name)} page (unchanged by this study)</p></div>`;
  }
  const pageMatch = () => `<div class="mat">The live mat (unchanged by this study)<br>The sign-in reminder never appears here.</div>`;
  function renderPage() {
    document.body.dataset.route = route;
    const p = byId[route];
    let html;
    if (route === "home") html = pageHome();
    else if (route === "play") html = pagePlay();
    else if (route === "match") html = pageMatch();
    else if (p && !open(p)) html = gate(p);
    else if (route === "settings") html = pageSettings();
    else if (route === "collection") html = pageCollection();
    else if (route === "story") html = pageStory();
    else html = pageGeneric(p);
    main.innerHTML = html;
    $$("[data-folder]", main).forEach((f) => wireFolder(f));
    setBusy("match", route === "match");
  }

  // ---------- The Desk (Command Desk): the one menu, opened from the bar ----------
  let overlay = null, opener = null;
  function setInert(on) { main.inert = on; memo.inert = on; const d = $(".dock"); if (d) d.inert = on; }
  function closeDesk(restore = true) {
    if (overlay !== "desk") return;
    $("#desk")?.remove();
    setBusy("desk", false);
    overlay = null; setInert(false);
    delete document.body.dataset.overlay;
    renderNav();
    if (restore) (opener?.isConnected ? opener : $('[data-act="desk"]'))?.focus();
    opener = null;
  }
  let deskDrawer = P.get("tab") || "play";
  function openDesk(from, withSearch) {
    if (overlay === "desk") { if (withSearch) $("#desk-q").focus(); return; }
    overlay = "desk"; opener = from || document.activeElement;
    document.body.dataset.overlay = "desk"; setBusy("desk", true);
    const el = document.createElement("div");
    el.id = "desk"; el.className = "desk"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "false"); el.setAttribute("aria-labelledby", "desk-title");
    const live = P.get("dock") === "1"
      ? `<div class="live live--auto"><span class="live-art"><img src="art/sensei-ducktape.webp" alt=""></span><span class="grow"><small>Auto battle · running</small><b>Ladder · Floor 3 · Round 4</b></span><a class="btn btn--primary btn--sm" href="#match">Take over</a></div>`
      : LEVEL > 1 ? `<a class="live" href="#story"><span class="live-art"><img src="art/paper-crane.webp" alt=""></span><span class="grow"><small>Pick up where you left off</small><b>Story Mode · Act II</b></span><span class="chev" aria-hidden="true">›</span></a>`
        : `<a class="live" href="#match"><span class="live-art"><img src="art/crash-test.webp" alt=""></span><span class="grow"><small>Start here</small><b>Your first match</b></span><span class="chev" aria-hidden="true">›</span></a>`;
    const nu = nextUnlock();
    el.innerHTML = `<div class="desk-in"><div class="desk-head"><div><span class="eyebrow">The Desk</span><h2 id="desk-title" tabindex="-1">Where to, Agent?</h2></div><button type="button" class="close-x" data-act="desk-close" aria-label="Close the Desk">${ICON.close}</button></div>
      <div class="desk-top"><label class="desk-search"><span class="sr-only">Search modes, cards and rules</span>${ICON.search}<input type="search" id="desk-q" placeholder="Search modes, cards, rules…" autocomplete="off"><kbd aria-hidden="true">/</kbd></label>${live}</div>
      <div id="desk-results" class="results" hidden></div>
      ${folderHTML("deskdrawers", "Desk drawers", DRAWERS.map((d) => ({ id: d.id, name: d.name, hint: drawerHint(d.id), body: drawerContent(d.id) })), deskDrawer, "desk")}
      ${nu ? `<div class="clearance"><span class="lvseal" aria-hidden="true">${LEVEL}</span><span class="grow"><b class="label">Clearance Level ${LEVEL} · next: ${esc(nu.names.join(" and "))} at Level ${nu.lvl}</b><span class="meter" role="img" aria-label="${frac()}% of the way to Level ${LEVEL + 1}"><i style="width:${frac()}%"></i></span><small>${merit(PLAYER.merit)} Merit · ${merit(PLAYER.to - PLAYER.merit)} to Level ${LEVEL + 1}</small></span></div>` : ""}</div>`;
    document.body.append(el);
    setInert(true);
    renderNav();
    wireFolder($("[data-folder]", el), { hash: false, remember: (t) => { deskDrawer = t; } });
    const q = $("#desk-q", el);
    q.addEventListener("input", () => runSearch(q.value));
    if (withSearch) { q.focus(); if (P.get("q")) { q.value = P.get("q"); runSearch(q.value); } }
    else if ($("#desk-title", el).getClientRects().length) $("#desk-title", el).focus();
    else $('#desk [role="tab"][aria-selected="true"]').focus(); // phone: focus the open drawer's tab, so no keyboard pops up
    if (!reduced()) el.classList.add("is-entering");
  }
  const EXTRA = [
    { name: "Axe Kick", kind: "Cards", href: "#cards", alias: "attack card" }, { name: "Bassai Dai", kind: "Cards", href: "#cards" },
    { name: "Merit", kind: "Terms", href: "#manual", alias: "xp" }, { name: "Momentum", kind: "Terms", href: "#manual" }, { name: "Durability", kind: "Terms", href: "#manual" },
    { name: "Sign in · keep your progress safe", kind: "Your stuff", act: "agent", view: "pitch", alias: "account login sign in sync on file" },
    { name: "Settings", kind: "Your stuff", href: "#settings", alias: "settings lighting dark mode theme" },
  ];
  function runSearch(q) {
    const box = $("#desk-results"), folder = $('#desk [data-folder]'), cl = $("#desk .clearance");
    q = q.trim().toLowerCase();
    box.hidden = !q; folder.hidden = !!q; if (cl) cl.hidden = !!q;
    if (!q) return;
    const hit = (s) => s && s.toLowerCase().includes(q);
    const places = PLACES.filter((p) => p.drawer && (hit(p.name) || hit(p.alias)));
    const extra = EXTRA.filter((x) => (x.act !== "agent" || accountState() === "out") && (hit(x.name) || hit(x.alias)));
    const group = (title, rows) => rows.length ? `<h3>${title}</h3><div class="rowlist">${rows.join("")}</div>` : "";
    box.innerHTML = group("Go to", places.map((p) => open(p) ? `<a href="#${p.route || p.id}">${p.art ? `<img src="art/${p.art}.webp" alt="">` : ""}<span class="grow"><b>${esc(p.name)}</b><small>${esc(p.note || "")}</small></span><span class="chev">›</span></a>` : `<button type="button" data-sealed="${p.id}"><span class="lvseal">${p.lvl}</span><span class="grow"><b>${esc(p.name)}</b><small>Sealed until Level ${p.lvl}</small></span></button>`))
      + ["Cards", "Terms", "Your stuff"].map((k) => group(k, extra.filter((x) => x.kind === k).map((x) => x.act ? `<button type="button" data-act="${x.act}" data-view="${x.view}"><span class="grow"><b>${esc(x.name)}</b></span><span class="chev">›</span></button>` : `<a href="${x.href}"><span class="grow"><b>${esc(x.name)}</b></span><span class="chev">›</span></a>`))).join("")
      || `<p class="empty-line">Nothing on file for “${esc(q)}”. Try a mode, a card or a rules word.</p>`;
  }

  function lightingSeg() {
    return `<div class="seg" role="radiogroup" aria-label="Lighting">${[["system", "Device", "device"], ["light", "Light", "sun"], ["dark", "Dark", "moon"]].map(([v, l, ic]) => `<button type="button" role="radio" data-light="${v}" aria-checked="${lighting === v}" tabindex="${lighting === v ? 0 : -1}">${iconSized(ic)}${l}</button>`).join("")}</div>`;
  }

  // ---------- The Field Agent ID card (the user menu) and the Badge Office behind it ----------
  const agent = document.createElement("dialog");
  agent.id = "agent"; agent.className = `agent agent--${CARD}`; agent.setAttribute("aria-labelledby", "agent-title");
  document.body.append(agent);
  let view = "front", agentOpener = null, fromMemo = false, resendLeft = 0, resendTimer = null, emailUsed = "";
  const OFFICE_STAMP = { pitch: ["Awaiting signature", "await"], sent: ["Link sent", "sent"], senderror: ["Not sent", "hold"], linking: ["Filing…", "filing"], merged: ["On file", "onfile"], welcome: ["On file", "onfile"], failed: ["Link refused", "hold"], account: ["On file", "onfile"], delete: ["Shred?", "shred"], shredded: ["Shredded", "shred"], framed: ["Own tab only", "hold"], local: ["Saved here", "local"] };
  function cardStamp() {
    if (view !== "front") return OFFICE_STAMP[view] || ["", ""];
    const s = accountState();
    return { local: ["Saved here", "local"], framed: ["Own tab only", "hold"], out: ["Local only", "local"], in: ["On file", "onfile"], attention: [cloud.sync === "offline" ? "Offline" : "Needs a look", "attn"] }[s];
  }
  const slam = () => (["merged", "welcome"].includes(view) ? " is-slam" : "");
  function nextLine() { const nu = nextUnlock(); return nu ? `Lv ${nu.lvl} opens ${esc(nu.names[0])}` : "Every mode is open"; }
  function statusStrip() {
    const s = accountState();
    if (s === "local") return `<button type="button" class="strip strip--local" data-act="view" data-view="local"><span class="dot" aria-hidden="true"></span><span class="grow"><b>Saved on this device</b><small>This build has no sign-in · keep a save file</small></span><span class="go">${iconSized("flip", 16)}</span></button>`;
    if (s === "framed") return `<button type="button" class="strip" data-act="view" data-view="framed"><span class="dot" aria-hidden="true"></span><span class="grow"><b>Open in its own tab</b><small>Sign-in is off inside a frame</small></span></button>`;
    if (s === "out") return `<button type="button" class="strip strip--out" data-act="view" data-view="pitch" aria-label="Not on file: progress lives only in this browser. Sign in to keep it."><span class="dot" aria-hidden="true"></span><span class="grow"><b>Not on file</b><small>Progress lives only in this browser</small></span><span class="go">Sign in ${iconSized("flip", 16)}</span></button>`;
    const line = { ok: "Synced 2 min ago", working: "Filing now…", offline: "Offline · safe on this device", attention: "Two devices at once · retrying", toolarge: "Save too large for the cloud", arrived: "New progress from another device" }[cloud.sync] || "Synced 2 min ago";
    return `<button type="button" class="strip strip--${s}" data-act="view" data-view="account"><span class="dot" aria-hidden="true"></span><span class="grow"><b>On file</b><small>${esc(line)}</small></span><span class="go">Account ${iconSized("flip", 16)}</span></button>`;
  }
  function quickRow() {
    const packs = LEVEL >= 2
      ? `<a class="q" href="#collection/packs">${iconSized("ticket", 20)}<b>Packs</b><small>${PLAYER.tickets} ready</small></a>`
      : `<button type="button" class="q q--sealed" data-sealed="collection" aria-label="Packs: 1 Booster Ticket saved, packs open at Level 2">${iconSized("ticket", 20)}<b>Packs</b><small>Opens Lv 2</small></button>`;
    return `<div class="quick"><a class="q" href="#settings">${iconSized("gear", 20)}<b>Settings</b><small>You · look · play</small></a>${packs}<a class="q" href="#settings/account">${iconSized("save", 20)}<b>Saves</b><small>Backups</small></a></div>`;
  }
  // A: the Thumb Tabs ID card (sheet). B: the Case File flip badge on a lanyard. C: both merged (recommended).
  function idCardA(compact) {
    const [stamp, kind] = cardStamp();
    return `<div class="idA${compact ? " is-compact" : ""}"><i class="tape" aria-hidden="true"></i><div class="idA-band" aria-hidden="true"><span>Dept. of Competitive Safety</span><span>Field Agent</span></div>
      <div class="idA-body"><div class="idA-photo"><img src="art/${PLAYER.avatar}.webp" alt=""><span class="photostamp photostamp--${kind}${slam()}">${esc(stamp)}</span></div>
      <div class="idA-copy"><h2 id="agent-title" tabindex="-1">${esc(PLAYER.name)}</h2><span class="idno">#${PLAYER.no}</span>
      <p>Clearance Level <b class="lvl">${LEVEL}</b> · ${PLAYER.diploma}</p>${compact ? "" : `<div class="meter" role="img" aria-label="${frac()}% of the way to Level ${LEVEL + 1}"><i style="width:${frac()}%"></i></div><p class="small">${merit(PLAYER.merit)} / ${merit(PLAYER.to)} Merit · ${nextLine()}</p>`}</div></div></div>`;
  }
  function idFrontB() {
    return `<div class="face-band" aria-hidden="true"><span>Field Agent · Dept. of Competitive Safety</span></div>
      <div class="idB"><div class="idB-photo"><img src="art/${PLAYER.avatar}.webp" alt=""><i class="tape" aria-hidden="true"></i></div><div><h2 id="agent-title" tabindex="-1">${esc(PLAYER.name)}</h2><p>${esc(PLAYER.quip)}</p><p class="agentno">AGENT ${PLAYER.no}-${PLAYER.name.split(" ").map((w) => w[0]).join("")}</p></div></div>
      <div class="idB-level"><span class="lvseal lvseal--ring">L${LEVEL}</span><b>Clearance Level ${LEVEL}</b><div class="meter meter--striped" role="img" aria-label="${frac()}% of the way to Level ${LEVEL + 1}"><i style="width:${frac()}%"></i></div><small>${merit(PLAYER.merit)} / ${merit(PLAYER.to)} Merit · ${PLAYER.diploma}${PLAYER.cards ? ` · ${PLAYER.cards} cards` : ""}</small></div>
      <div class="idB-actions">${statusStrip()}<div class="pair"><a class="btn" href="#settings">${iconSized("gear")}Settings</a>${LEVEL >= 2 ? `<a class="btn" href="#collection/packs">${iconSized("ticket")}Packs · ${PLAYER.tickets}</a>` : `<button type="button" class="btn" data-sealed="collection">${iconSized("ticket")}Packs · Lv 2</button>`}</div></div>
      <i class="barcode" aria-hidden="true"></i>`;
  }
  function idFrontC() {
    const [stamp, kind] = cardStamp();
    return `<i class="tape" aria-hidden="true"></i><div class="face-band" aria-hidden="true"><span>Dept. of Competitive Safety · Field Agent</span></div>
      <div class="idC"><div class="idC-photo"><img src="art/${PLAYER.avatar}.webp" alt=""><span class="photostamp photostamp--${kind}">${esc(stamp)}</span></div>
      <div class="idC-copy"><h2 id="agent-title" tabindex="-1">${esc(PLAYER.name)}</h2><span class="idno">AGENT #${PLAYER.no}</span><p>Clearance Level <b class="lvl">${LEVEL}</b> · ${PLAYER.diploma}</p>
      <div class="meter" role="img" aria-label="${frac()}% of the way to Level ${LEVEL + 1}"><i style="width:${frac()}%"></i></div><p class="small">${merit(PLAYER.merit)} / ${merit(PLAYER.to)} Merit · ${nextLine()}</p></div></div>
      <div class="idC-strip">${statusStrip()}</div>${quickRow()}<div class="idC-light">${lightingSeg()}</div><i class="barcode" aria-hidden="true"></i>`;
  }
  function backHead(title, withPhoto) {
    const [stamp, kind] = cardStamp();
    const id = withPhoto ? `<span class="back-id"><span class="mono">${esc(title)}</span><span class="mini-photo" aria-hidden="true"><img src="art/${PLAYER.avatar}.webp" alt=""><span class="photostamp photostamp--${kind}${slam()}">${esc(stamp)}</span></span></span>` : `<span class="mono">${esc(title)}</span>`;
    return `<div class="back-head"><button type="button" class="btn btn--quiet btn--sm" data-act="view" data-view="front">${iconSized("flip", 16)}Front of card</button>${id}</div>`;
  }

  // The Badge Office: every sign-in and account state, one renderer shared by A, B and C.
  const providerButtons = () => cloud.providers ? `<div class="providers"><button type="button" class="btn btn--block btn--provider" data-act="provider"><span class="pmark pmark--g" aria-hidden="true">G</span>Continue with Google</button><button type="button" class="btn btn--block btn--provider" data-act="provider"><span class="pmark pmark--d" aria-hidden="true">D</span>Continue with Discord</button></div><div class="or" aria-hidden="true">or</div>` : "";
  function officeBody(opts = {}) {
    const s = view;
    const H = (t) => `<h3 class="office-title" id="office-title" tabindex="-1">${t}</h3>`;
    if (s === "framed") return `${H("Open Paper-Fu in its own tab")}<p class="why">Another site is showing this page in a frame, so sign-in and account buttons are switched off here. Open the game in its own tab to sign in.</p>`;
    if (s === "local") return `${H("Saved on this device")}<p class="why">This copy of the game has no sign-in (an offline or local build). Your progress lives in this browser; a save file is your backup.</p><div class="btnrow"><a class="btn btn--primary" href="#settings/account">Back up now</a><a class="btn" href="#settings/account">Your saves</a></div>`;
    if (s === "pitch") {
      const out = cloud.sync === "signedout";
      return `${out ? `<div class="callout callout--ember" role="status"><b>You were signed out.</b><span>Sign in again to keep syncing. Your progress on this device is safe.</span></div>` : ""}
        ${H("Put your agent on file")}
        <p class="why"><b>Keep your progress safe on every device.</b> ${LEVEL > 1 ? `Right now Level ${LEVEL} and ${PLAYER.cards} cards live only in this browser.` : "Been here before? Signing in brings your file to this device."}</p>
        <ul class="onfile" aria-label="What goes on file"><li>Level &amp; Merit</li><li>Cards &amp; packs</li><li>Story &amp; Ladder</li><li>Settings</li></ul>
        ${providerButtons()}
        <form class="field" id="office-form" novalidate><label for="office-email">${cloud.providers ? "E-mail me a link instead" : "Your e-mail"}</label>
          <input id="office-email" type="email" inputmode="email" autocomplete="email" maxlength="254" placeholder="you@example.com" value="${esc(opts.value || "")}" ${opts.error ? 'aria-invalid="true" aria-describedby="office-err"' : ""}>
          ${opts.error ? `<span class="err" id="office-err" role="alert">${esc(opts.error)}</span>` : ""}
          <button type="submit" class="btn btn--primary btn--block">${iconSized("mail")}E-mail me a sign-in link</button></form>
        <p class="fine">No password, ever. Nothing leaves this device until you sign in. <a href="#manual">Privacy</a></p>`;
    }
    if (s === "sent") return `<div class="envelope" aria-hidden="true"><span class="postmark">PAPER-FU<br>DEC 11</span><span class="bigstamp bigstamp--sent is-slam">Sent</span><span class="to"><small>To</small>${esc(masked(emailUsed || cloud.email))}</span></div>
        ${H("Check your inbox")}<p class="why">We sent a sign-in link to <b>${esc(emailUsed || cloud.email)}</b>.</p>
        <div class="callout"><b>Open the link in this same browser, on this device.</b><span>A link opened in a different browser or app can't finish signing in. It works once and expires in an hour.</span></div>
        <div class="btnrow"><button type="button" class="btn" data-act="resend" ${resendLeft > 0 ? "disabled" : ""}>${resendLeft > 0 ? `Send it again in 0:${String(resendLeft).padStart(2, "0")}` : "Send it again"}</button><button type="button" class="btn btn--quiet" data-act="view" data-view="pitch">Use a different e-mail</button></div>
        <p class="fine">Nothing there? Check spam or promotions. You can keep playing; this card can close.</p>
        <button type="button" class="btn btn--quiet btn--sm proto-only" data-act="view" data-view="linking">Prototype: I opened the link</button>`;
    if (s === "senderror") return `${H("The link didn't go out")}<div class="callout callout--ember" role="alert"><b>${cloud.sync === "ratelimit" ? "Sign-in links are limited to a few an hour." : "No connection right now."}</b><span>${cloud.sync === "ratelimit" ? "Try again in 4 minutes, or use the link we already sent." : "Your progress is safe here. Try again when you're back online."}</span></div><div class="btnrow"><button type="button" class="btn btn--primary" data-act="view" data-view="pitch">Try again</button></div>`;
    if (s === "linking") return `${H("Filing your agent")}<p class="why">One moment. Don't close this tab.</p><ol class="steps" aria-live="polite"><li data-state="done">Link checked</li><li data-state="now">Merging this device with your file</li><li data-state="todo">Filed</li></ol>`;
    if (s === "merged") return `${H("Welcome back, Agent")}<p class="why">This device and your file are now one record.</p>
        <dl class="kv"><div><span><dt>Level, Merit, cards</dt><dd>The higher counts and every card from both · <b>Level 16, 412 cards</b></dd></span></div><div><span><dt>Everything else</dt><dd>The newest copy is kept</dd></span></div></dl>
        <div class="callout callout--brass"><b>Nothing was thrown away.</b><span>Before merging we kept a copy of this device's save in Your saves › Backups.</span></div>
        <button type="button" class="btn btn--primary btn--block" data-act="agent-close">Back to the dojo</button>`;
    if (s === "welcome") return `${H("You're on file")}<p class="why">From now on your progress files itself after every change, on every device you sign in on.</p><button type="button" class="btn btn--primary btn--block" data-act="agent-close">Back to the dojo</button>`;
    if (s === "failed") return `${H("That link didn't work")}<div class="callout callout--ember" role="alert"><b>It may have expired, been used already, or opened in a different browser.</b><span>Your progress on this device is safe.</span></div><button type="button" class="btn btn--primary btn--block" data-act="view" data-view="pitch">Send a new link</button>`;
    if (s === "account") {
      const st = {
        ok: ["Synced", "Last synced today at 9:41 PM. Your progress files itself after each change.", "brass"],
        working: ["Filing…", "Syncing now.", ""],
        offline: ["Offline", "No connection right now. Your progress is safe here and files itself when you're back online.", ""],
        attention: ["Two devices at once", "Another device was saving at the same time. We'll merge and try again shortly: the higher counts and every card are kept.", "ember"],
        toolarge: ["Too large", "Your save is larger than the cloud allows. Use a save file for now.", "ember"],
        arrived: ["New progress", "Progress arrived from your other device. Refresh to see it everywhere.", "brass"],
      }[cloud.sync] || ["Synced", "", "brass"];
      const action = cloud.sync === "arrived" ? '<button type="button" class="btn btn--primary" data-act="sync">Refresh</button>' : cloud.sync === "toolarge" ? '<a class="btn" href="#settings/account">Your saves</a>' : `<button type="button" class="btn${cloud.sync === "attention" ? " btn--primary" : ""}" data-act="sync" ${cloud.sync === "working" ? "disabled" : ""}>${cloud.sync === "attention" ? "Try now" : "Sync now"}</button>`;
      return `${H("Your agent file")}
        <div class="callout ${st[2] ? `callout--${st[2]}` : ""}" role="status"><span class="status-chip">${st[0]}</span><span>${st[1]}</span></div>
        <div class="btnrow">${action}<button type="button" class="btn" data-act="signout">Sign out</button></div>
        <dl class="kv"><div><span><dt>Signed in with</dt><dd>E-mail link · ${esc(masked(cloud.email))}</dd></span></div><div><span><dt>Your data</dt><dd>A copy of everything we keep</dd></span><button type="button" class="btn btn--sm" data-act="download">Download</button></div></dl>
        <button type="button" class="btn btn--quiet btn--sm danger-link" data-act="view" data-view="delete">Delete my account…</button>`;
    }
    if (s === "delete") return `${H("Shred this file?")}
        <div class="lists"><div class="callout callout--danger"><h4>Goes for good</h4><ul><li>Your sign-in</li><li>The save kept in the cloud</li></ul></div><div class="callout"><h4>Stays</h4><ul><li>This device's own save</li><li>Your save files</li></ul></div></div>
        <button type="button" class="btn" data-act="download">Download my data first</button>
        <label class="check"><input type="checkbox" id="shred-ok">I understand this can't be undone.</label>
        <div class="btnrow"><button type="button" class="btn btn--primary" data-act="view" data-view="account">Keep it</button><button type="button" class="btn btn--danger" id="shred-btn" data-act="shred" disabled>Delete my account</button></div>`;
    if (s === "shredded") return `${H("Account deleted")}<p class="why">Your sign-in and cloud save are gone. This device keeps its own save.</p><button type="button" class="btn btn--primary btn--block" data-act="agent-close">Back to the dojo</button>`;
    return "";
  }
  const lanyard = () => `<div class="lanyard" aria-hidden="true"><svg viewBox="0 0 100 60" preserveAspectRatio="none"><path class="strap-edge" d="M86 -4 L52 58"/><path class="strap" d="M86 -4 L52 58"/><path class="stitch" d="M86 -4 L52 58"/></svg><span class="clip"></span></div>`;

  function renderAgent(opts = {}) {
    const flipped = view !== "front";
    const close = `<button type="button" class="close-x agent-close" data-act="agent-close" aria-label="Close your ID card">${ICON.close}</button>`;
    const foot = `<div class="agent-foot">${cloud.signedIn && cloud.configured ? '<button type="button" class="btn btn--quiet btn--sm" data-act="signout">Sign out</button>' : "<span></span>"}<span>Paper-Fu · Dec 11 build</span></div>`;
    if (CARD === "a") {
      agent.innerHTML = `<div class="agent-head"><div><span class="eyebrow">Field Agent</span><b class="agent-h">${flipped ? "Badge Office" : "Your file"}</b></div>${close}</div>
        <div class="agent-scroll">${idCardA(flipped)}
        ${flipped ? `${view === "account" || view === "local" ? "" : ""}<div class="office">${backHead("Badge Office")}${officeBody(opts)}</div>`
          : `${quickRow()}<div class="acct-slot">${statusStrip()}</div><div><h3 class="label mini-label">Lighting</h3>${lightingSeg()}</div>${foot}`}</div>`;
    } else {
      const front = CARD === "b" ? idFrontB() : idFrontC();
      const backExtra = CARD === "b" && (view === "account" || view === "local") ? `<div class="back-section"><h4 class="mono">Lighting</h4>${lightingSeg()}</div><div class="back-section"><a class="btn btn--block" href="#settings">${iconSized("gear")}Settings</a></div>` : "";
      agent.innerHTML = `${CARD === "b" ? lanyard() : '<span class="clip-c" aria-hidden="true"></span>'}${close}
        <div class="flip${flipped ? " is-flipped" : ""}">
          <section class="face is-front" ${flipped ? 'inert aria-hidden="true"' : ""}>${front}</section>
          <section class="face is-back" ${flipped ? "" : 'inert aria-hidden="true"'}><div class="face-band" aria-hidden="true"><span>Back of badge · Badge Office</span></div>${flipped ? `${backHead(`File PF-${PLAYER.no}`, true)}<div class="office">${officeBody(opts)}${backExtra}</div>` : ""}</section>
        </div>`;
    }
    $("#shred-ok", agent)?.addEventListener("change", (e) => { $("#shred-btn", agent).disabled = !e.target.checked; });
    $("#office-form", agent)?.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = $("#office-email", agent).value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { renderAgent({ error: "That doesn't look like an e-mail address. Check it and try again.", value: v }); $("#office-email", agent).focus(); return; }
      emailUsed = v; fromMemo = false; startResend(60); goView("sent");
    });
  }
  function focusAgent() {
    const t = view === "front" ? $("#agent-title", agent) : $("#office-title", agent);
    (t || agent).focus({ preventScroll: true });
    if (view === "front") agent.scrollTop = 0;
  }
  function openAgent(startView = "front", from) {
    if (overlay === "desk") closeDesk(false);
    if (agent.open) { goView(startView); return; }
    agentOpener = from && from.isConnected && !from.closest(".memo, #agent") ? from : $("#badge");
    view = cloud.framed && startView !== "front" ? "framed" : startView;
    renderAgent();
    setBusy("agent", true); document.body.dataset.overlay = "agent";
    $("#badge").setAttribute("aria-expanded", "true");
    agent.showModal();
    if (!reduced()) { agent.classList.remove("is-entering"); void agent.offsetWidth; agent.classList.add("is-entering"); }
    focusAgent();
  }
  agent.addEventListener("close", () => {
    setBusy("agent", false); delete document.body.dataset.overlay; clearInterval(resendTimer);
    if (fromMemo && ["pitch", "sent"].includes(view) && !cloud.signedIn) snooze("closed-sheet");
    fromMemo = false;
    $("#badge")?.setAttribute("aria-expanded", "false");
    (agentOpener?.isConnected ? agentOpener : $("#badge"))?.focus();
    view = "front";
  });
  agent.addEventListener("click", (e) => { if (e.target === agent) agent.close(); }); // backdrop tap
  function goView(v) {
    view = v; renderAgent(); focusAgent();
    if (v === "linking" && !P.has("view")) setTimeout(() => { if (view === "linking") { cloud.signedIn = true; refreshAccountUI(); goView(LEVEL > 1 ? "merged" : "welcome"); } }, 1600);
  }
  function startResend(n) {
    resendLeft = n; clearInterval(resendTimer);
    resendTimer = setInterval(() => { resendLeft -= 1; const b = $('[data-act="resend"]', agent); if (b) { b.disabled = resendLeft > 0; b.textContent = resendLeft > 0 ? `Send it again in 0:${String(resendLeft).padStart(2, "0")}` : "Send it again"; } if (resendLeft <= 0) clearInterval(resendTimer); }, 1000);
  }
  function refreshAccountUI() { renderTop(); renderNav(); if (route === "settings") renderPage(); }

  // ---------- Sealed envelope ----------
  const sealed = document.createElement("dialog");
  sealed.className = "sheet"; sealed.setAttribute("aria-labelledby", "seal-title");
  document.body.append(sealed);
  let sealedOpener = null;
  sealed.addEventListener("close", () => { setBusy("sealed", false); if (!agent.open) delete document.body.dataset.overlay; sealedOpener?.isConnected ? sealedOpener.focus() : $("#badge").focus(); });
  sealed.addEventListener("click", (e) => { if (e.target === sealed) sealed.close(); });
  function openSealed(id, from) {
    const p = byId[id]; sealedOpener = from;
    const left = p.lvl - LEVEL;
    sealed.innerHTML = `<div class="sheet-head"><span class="eyebrow">Sealed envelope</span><button type="button" class="close-x" data-act="sealed-close" aria-label="Close">${ICON.close}</button></div>
      <div class="sheet-scroll"><div class="seal-body">${p.art ? `<div class="seal-art"><img src="art/${p.art}.webp" alt=""><span class="lvseal lvseal--solid"><small>LV</small>${p.lvl}</span></div>` : ""}<h2 id="seal-title" tabindex="-1">${esc(p.name)}</h2><p>${esc(p.note || "")}</p>
      <div class="clearance"><span class="lvseal">${LEVEL}</span><span class="grow"><b class="label">Opens at Clearance Level ${p.lvl}</b><span>You are Level ${LEVEL} · ${left} level${left === 1 ? "" : "s"} to go</span><span class="meter"><i style="width:${Math.round((LEVEL / p.lvl) * 100)}%"></i></span></span></div>
      ${p.id === "friends" ? '<p class="fine">A friend\'s duel link always opens, whatever your level.</p>' : ""}
      <div class="btnrow"><a class="btn btn--primary" href="#ladder" data-act="sealed-close">Earn Merit on the Ladder</a><button type="button" class="btn" data-act="sealed-close">Got it</button></div></div></div>`;
    setBusy("sealed", true); document.body.dataset.overlay = "sealed";
    sealed.showModal(); $("#seal-title", sealed).focus();
  }

  // ---------- The sign-in reminder (Tommy: "30 seconds after loading") ----------
  const PROMPT_KEY = "pf-proto-signin-reminder-v2";
  const SNOOZE_DAYS = [3, 7, 30];
  const DELAY = P.get("prompt") === "off" ? Infinity : (Number(P.get("prompt")) || 30) * 1000;
  const SETTLE = P.has("prompt") ? 1200 : 5000;
  const store = () => { try { return { dismissals: 0, until: 0, never: false, ...JSON.parse(localStorage.getItem(PROMPT_KEY) || "{}") }; } catch { return { dismissals: 0, until: 0, never: false }; } };
  const save = (s) => { try { localStorage.setItem(PROMPT_KEY, JSON.stringify(s)); } catch { /* private mode */ } };
  if (P.get("reset") === "1") save({ dismissals: 0, until: 0, never: false });
  if (P.has("dismissals")) save({ dismissals: Number(P.get("dismissals")), until: 0, never: false });
  let visibleMs = 0, lastInput = 0, memoShown = false, shownThisVisit = false;
  ["pointerdown", "keydown", "wheel", "touchmove"].forEach((t) => addEventListener(t, () => { lastInput = Date.now(); }, { passive: true, capture: true }));
  function blocker() {
    const s = store(), acct = accountState();
    if (acct === "local") return "never: sign-in is not configured on this build";
    if (acct === "framed") return "never: page is inside a frame";
    if (cloud.signedIn) return "never: already signed in";
    if (s.never) return "never: Don't ask again";
    if (Date.now() < s.until) return `snoozed until ${new Date(s.until).toDateString()}`;
    if (shownThisVisit) return "already shown this visit";
    if (visibleMs < DELAY) return `waiting: ${Math.ceil((DELAY - visibleMs) / 1000)} s of visible time left`;
    if (route === "match") return "waiting: busy (match)";
    if (busy.size) return `waiting: busy (${[...busy].join(", ")})`;
    if ($("dialog[open]")) return "waiting: a dialog is open";
    if (Date.now() - lastBusyEnd < SETTLE) return "waiting: settling after an overlay";
    const a = document.activeElement;
    if (a && (a.matches("input, textarea, select") || a.isContentEditable)) return "waiting: typing";
    if (Date.now() - lastInput < 2500) return "waiting: recent tap or key";
    if (document.hidden) return "waiting: tab hidden";
    return null;
  }
  setInterval(() => {
    if (document.visibilityState === "visible") visibleMs += 250;
    const why = blocker();
    const out = $("#proto-why"); if (out) out.textContent = why || "showing";
    if (!why && !memoShown) showMemo();
  }, 250);
  const memo = document.createElement("section");
  memo.className = "memo"; memo.hidden = true; memo.setAttribute("aria-labelledby", "memo-title");
  const announcer = document.createElement("div");
  announcer.className = "sr-only"; announcer.setAttribute("aria-live", "polite");
  topbar.after(memo); document.body.append(announcer);
  function showMemo() {
    const s = store();
    memoShown = true; shownThisVisit = true;
    const fresh = PLAYER.played === 0;
    memo.innerHTML = `<i class="tape" aria-hidden="true"></i>
      <div class="memo-head"><span class="memo-id" aria-hidden="true"><img src="art/${PLAYER.avatar}.webp" alt=""><span class="photostamp photostamp--await">Unfiled</span></span><div><span class="eyebrow">From the Badge Office</span><h2 id="memo-title">${fresh ? "Been here before?" : "Keep your progress safe"}</h2></div><button type="button" class="close-x" data-act="memo-later" aria-label="Not now, close the reminder">${ICON.close}</button></div>
      <p>${fresh ? "Sign in to bring your file to this device. New here? Sign in any time; everything you earn follows you to every device." : `Level ${LEVEL} and ${PLAYER.cards} cards live only in this browser. Sign in once and they follow you to every device.`}</p>
      <div class="btns"><button type="button" class="btn btn--primary" data-act="memo-signin">Sign in</button><button type="button" class="btn" data-act="memo-later">Not now</button></div>
      ${s.dismissals >= 1 ? '<button type="button" class="never" data-act="memo-never">Don\'t ask again</button>' : ""}`;
    memo.hidden = false; memo.classList.remove("is-folding"); if (!reduced()) memo.classList.add("is-in");
    announcer.textContent = `Reminder from the Badge Office: ${fresh ? "been here before? Sign in to bring your file here." : "keep your progress safe."} Sign in, or Not now.`;
  }
  function hideMemo(why) {
    memoShown = false; memo.hidden = true;
    if (why === "stepped aside") shownThisVisit = false; // it comes back once the overlay closes
  }
  function snooze(kind) {
    const s = store();
    if (kind === "never") { s.never = true; save(s); return "We won't ask again. Sign in any time from your ID card."; }
    s.dismissals += 1;
    const days = SNOOZE_DAYS[Math.min(s.dismissals, SNOOZE_DAYS.length) - 1];
    s.until = Date.now() + days * 864e5; save(s);
    return `Okay. We'll ask again in ${days} days. Sign in any time from your ID card, top right.`;
  }
  function dismissMemo(kind) {
    const hadFocus = memo.contains(document.activeElement);
    const msg = snooze(kind);
    const done = () => {
      hideMemo(); const b = $("#badge");
      if (!reduced()) { b.classList.add("is-pulse"); setTimeout(() => b.classList.remove("is-pulse"), 1100); }
      if (hadFocus) b.focus(); // keyboard dismissals never drop focus on <body>
      showHint(msg);
    };
    if (reduced()) done(); else { memo.classList.add("is-folding"); setTimeout(done, 380); }
  }
  memo.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); dismissMemo("later"); } });
  function showHint(msg) {
    $(".hint")?.remove();
    const h = document.createElement("p");
    h.className = "hint"; h.setAttribute("role", "status"); h.textContent = msg;
    document.body.append(h);
    if (!P.has("shots")) setTimeout(() => h.remove(), 5200);
  }

  // ---------- Dock, toasts, stand-ins ----------
  if (P.get("dock") === "1") {
    const d = document.createElement("aside");
    d.className = "dock"; d.setAttribute("aria-label", "Auto battle in progress");
    d.innerHTML = `<span class="dock-tape">AUTO</span><span class="faces"><img src="art/sensei-ducktape.webp" alt=""><i>VS</i><img src="art/custodian-kwon.webp" alt=""></span><a class="grow" href="#match"><b>Ladder · Floor 3 · Round 4</b><span class="hp"><i></i><i></i></span></a><a class="btn btn--primary btn--sm" href="#match">Take over</a>`;
    document.body.append(d);
    root.style.setProperty("--sh-dock", "76px");
  }
  function toast(text) {
    let lane = $(".toasts");
    if (!lane) { lane = document.createElement("div"); lane.className = "toasts"; lane.setAttribute("aria-live", "polite"); document.body.append(lane); }
    const t = document.createElement("div"); t.className = "toast"; t.innerHTML = `<span class="grow">${esc(text)}</span>`;
    lane.append(t); setTimeout(() => t.remove(), 4000);
  }
  if (P.get("busy") === "tour" || P.get("busy") === "pack") {
    const kind = P.get("busy");
    const d = document.createElement("dialog");
    d.className = "sheet"; d.setAttribute("aria-label", kind === "tour" ? "Orientation Day" : "Pack opening");
    d.innerHTML = `<div class="sheet-head"><span class="eyebrow">${kind === "tour" ? "Orientation Day · step 3 of 9" : "Pack opening"}</span><button type="button" class="close-x" aria-label="Close">${ICON.close}</button></div><div class="seal-body"><h2>${kind === "tour" ? "Stand-in for the tour" : "Stand-in for the pack ceremony"}</h2><p>The reminder is waiting. Close this and it appears after a short settle.</p></div>`;
    document.body.append(d);
    setBusy(kind, true);
    d.addEventListener("close", () => setBusy(kind, false));
    $(".close-x", d).addEventListener("click", () => d.close());
    setTimeout(() => d.showModal(), 30);
  }

  // Keep Tab inside an open modal dialog (app/modal-dialog.ts does the same in the app).
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const d = $$("dialog[open]").pop(); if (!d) return;
    const f = $$("a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])", d).filter((el) => el.getClientRects().length && !el.closest("[inert]") && el.getAttribute("tabindex") !== "-1");
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !d.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !d.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  });

  // ---------- Events ----------
  document.addEventListener("click", (e) => {
    if (e.target.closest("#badge")) { agent.open ? agent.close() : openAgent("front", e.target.closest("#badge")); return; }
    const t = e.target.closest("[data-act], [data-sealed], [data-light]");
    if (!t) return;
    if (t.dataset.sealed) { e.preventDefault(); if (agent.open) agent.close(); openSealed(t.dataset.sealed, t); return; }
    if (t.dataset.light) { lighting = t.dataset.light; applyLighting(); $$(`[data-light]`).forEach((b) => { b.setAttribute("aria-checked", String(b.dataset.light === lighting)); b.tabIndex = b.dataset.light === lighting ? 0 : -1; }); return; }
    const a = t.dataset.act;
    if (a === "desk") overlay === "desk" ? closeDesk() : openDesk(t);
    else if (a === "desk-close") closeDesk();
    else if (a === "search") openDesk(t, true);
    else if (a === "agent") openAgent(t.dataset.view || "front", t);
    else if (a === "agent-close") agent.close();
    else if (a === "view") goView(t.dataset.view);
    else if (a === "resend") { startResend(60); toast("Sent again. Check your inbox."); const r = $('[data-act="resend"]', agent); r.disabled = true; r.textContent = "Send it again in 0:60"; }
    else if (a === "provider") goView("linking");
    else if (a === "sync") toast(cloud.sync === "arrived" ? "Refreshing with your other device's progress…" : "Filed. Synced just now.");
    else if (a === "download") toast("Your data is downloading as a JSON file.");
    else if (a === "signout") { cloud.signedIn = false; if (agent.open) agent.close(); refreshAccountUI(); toast("Signed out on this device. Your progress stays here."); }
    else if (a === "shred") { cloud.signedIn = false; refreshAccountUI(); goView("shredded"); }
    else if (a === "sealed-close") sealed.close();
    else if (a === "memo-signin") { hideMemo(); fromMemo = true; openAgent("pitch", $("#badge")); fromMemo = true; }
    else if (a === "memo-later") dismissMemo("later");
    else if (a === "memo-never") dismissMemo("never");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && overlay === "desk" && !agent.open && !sealed.open) {
      const q = $("#desk-q");
      if (q && q.value) { q.value = ""; runSearch(""); q.focus(); return; }
      closeDesk();
    }
    if (e.key === "/" && !e.target.matches("input, textarea") && !$("dialog[open]")) { e.preventDefault(); openDesk(document.activeElement, true); }
    if (e.target.matches?.('[role="radio"][data-light]') && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
      const group = $$("[data-light]", e.target.parentElement); const i = group.indexOf(e.target) + (e.key === "ArrowRight" ? 1 : -1);
      const n = group[(i + group.length) % group.length]; n.click(); n.focus();
    }
  });
  addEventListener("hashchange", () => { if (overlay === "desk") closeDesk(false); if (agent.open) agent.close(); if (sealed.open) sealed.close(); parse(); renderTop(); renderNav(); renderPage(); main.focus({ preventScroll: true }); scrollTo(0, 0); });

  // ---------- Prototype controls (not part of the design) ----------
  const pb = document.createElement("button");
  pb.type = "button"; pb.className = "proto-btn"; pb.textContent = "Prototype";
  const panel = document.createElement("div");
  panel.className = "proto-panel"; panel.hidden = true;
  const link = (k, v) => { const q = new URLSearchParams(location.search); v === null ? q.delete(k) : q.set(k, v); return `?${q}${location.hash}`; };
  panel.innerHTML = `<b>Prototype controls</b>
    <label>ID card <select data-p="card"><option value="a">A · Thumb Tabs card</option><option value="b">B · Case File badge</option><option value="c">C · merged</option></select></label>
    <label>Level <select data-p="level"><option>1</option><option>5</option><option>14</option></select></label>
    <label>Sign-in <select data-p="auth"><option value="out">configured, signed out</option><option value="in">signed in</option><option value="off">not configured</option></select></label>
    <label>Google/Discord <select data-p="providers"><option value="0">off</option><option value="1">on</option></select></label>
    <label>Sync <select data-p="sync"><option value="ok">ok</option><option value="attention">two devices</option><option value="offline">offline</option><option value="toolarge">too large</option><option value="arrived">new progress</option></select></label>
    <label>Auto battle <select data-p="dock"><option value="0">off</option><option value="1">on</option></select></label>
    <label>Reminder delay <select data-p="prompt"><option value="3">3 s (demo)</option><option value="30">30 s (ship)</option><option value="off">off</option></select></label>
    <a href="${link("reset", "1")}">Reset reminder snooze</a><output>Reminder: <span id="proto-why">…</span></output>`;
  document.body.append(pb, panel);
  pb.addEventListener("click", () => { panel.hidden = !panel.hidden; });
  $$("select", panel).forEach((s) => {
    const k = s.dataset.p; const cur = k === "auth" ? (P.get("cloud") === "off" ? "off" : P.get("auth") || "out") : P.get(k) || ({ level: "14", prompt: "30", card: "c", sync: "ok" }[k] || "0");
    s.value = cur;
    s.addEventListener("change", () => {
      const q = new URLSearchParams(location.search);
      if (k === "auth") { if (s.value === "off") { q.set("cloud", "off"); q.delete("auth"); } else { q.delete("cloud"); q.set("auth", s.value); } } else q.set(k, s.value);
      location.search = q.toString();
    });
  });

  // ---------- Boot ----------
  parse(); renderTop(); renderNav(); renderPage();
  const o = P.get("open");
  if (o === "desk") openDesk($('[data-act="desk"]'));
  if (o === "search") openDesk($('[data-act="search"]'), true);
  if (o === "agent") {
    openAgent(P.get("view") || "front", $("#badge"));
    if (P.get("view") === "sent") { emailUsed = cloud.email; startResend(Number(P.get("resend") || 42)); renderAgent(); }
    if (P.get("err")) renderAgent({ error: "That doesn't look like an e-mail address. Check it and try again.", value: "falcon.6611@" });
  }
  if (o?.startsWith("sealed:")) openSealed(o.slice(7), $("#badge"));
  if (o === "prompt") { visibleMs = DELAY; showMemo(); }
  if (o === "hint") showHint(snooze("later"));
})();
