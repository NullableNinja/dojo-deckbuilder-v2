// Phone page system prototype: the shell, the folder pager, sheets and term slips. Vanilla JS so the study stays
// static. The pager mirrors app/page-tabs.tsx and app/pager-swipe.ts (same swipe numbers, same keys, same focus and
// announcement rules); what is new is the hash per tab and the sticky single-row strip (design.md section 2).
(function () {
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);
  const theme = params.get("theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  root.dataset.theme = theme;
  if (params.has("clean")) root.dataset.hideNotes = "";
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches || root.dataset.motion === "reduced";

  // ---------- Shell ----------
  const icon = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
    dojo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 11 12 4l8 7v9H4z"/></svg>',
    run: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M7 4v16l13-8z"/></svg>',
    cards: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="6" width="12" height="15" rx="1"/><path d="M8 3h11v14"/></svg>',
    forge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m14 4 6 6-3 3-6-6zM11 7l-8 8 3 3 8-8"/></svg>',
  };
  const shell = document.body.dataset;
  if (shell.chrome !== "none") {
  const header = document.createElement("header");
  header.className = "ph-header";
  header.innerHTML = `<a class="ph-brand" href="home.html"><img src="img/brand-emblem.webp" alt=""><span><b>DOJO</b><em>DECKBUILDER</em></span></a>
    <a class="ph-tool" href="manual.html" aria-label="Search the Field Manual">${icon.search}</a>
    <button class="ph-avatar" type="button" aria-label="Field Agent menu, Clearance Level ${shell.level || 1}${shell.badge ? ", 1 Booster Ticket waiting" : ""}"><img src="img/${shell.avatar || "honorable-trash-panda"}.webp" alt="">${shell.badge ? '<i class="dot"></i>' : ""}<span class="lvl">${shell.level || 1}</span></button>
    <button class="ph-menu" type="button" aria-label="Dojo index">${icon.menu}</button>`;
  document.body.prepend(header);
  const nav = document.createElement("nav");
  nav.className = "ph-thumb";
  nav.setAttribute("aria-label", "Main");
  nav.innerHTML = [["dojo", "home.html", "Dojo"], ["run", "#", "Run"], ["cards", "collection.html", "Cards"], ["forge", "#", "Forge"]]
    .map(([key, href, label]) => `<a href="${href}"${shell.nav === key ? ' aria-current="page"' : ""}>${icon[key]}<b>${label}</b></a>`).join("");
  document.body.append(nav);
  }

  // ---------- Folder pager ----------
  const SWIPE = { distance: 50, flickDistance: 20, flickSpeed: 0.5, sideways: 1.5, edge: 24 };
  function swipeDirection(dx, dy, ms, startX) {
    if (startX < SWIPE.edge || startX > innerWidth - SWIPE.edge) return 0;
    const across = Math.abs(dx);
    if (across < SWIPE.sideways * Math.abs(dy)) return 0;
    const flick = across >= SWIPE.flickDistance && across / Math.max(1, ms) >= SWIPE.flickSpeed;
    if (across < SWIPE.distance && !flick) return 0;
    return dx < 0 ? 1 : -1;
  }
  const OWNS_DRAGS = "[data-pager-ignore], input, textarea, select, .chip-rail";

  window.PF = window.PF || {};
  PF.folders = [];
  document.querySelectorAll("[data-folder]").forEach((folder) => {
    const route = folder.dataset.folder;           // e.g. "manual": tabs live at #manual/<tab>
    const label = folder.dataset.label || route;
    const tabs = [...folder.querySelectorAll('[role="tab"]')];
    const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
    const prev = folder.querySelector("[data-step=prev]"), next = folder.querySelector("[data-step=next]");
    const live = document.createElement("span");
    live.className = "sr-only"; live.setAttribute("aria-live", "polite");
    folder.append(live);
    let at = 0;
    const idOf = (tab) => tab.dataset.tab;
    function show(index, how) {
      if (index < 0 || index >= tabs.length) return;
      const from = at; at = index;
      tabs.forEach((tab, i) => { tab.setAttribute("aria-selected", String(i === at)); tab.tabIndex = i === at ? 0 : -1; });
      panels.forEach((panel, i) => { panel.hidden = i !== at; panel.classList.remove("is-from-right", "is-from-left"); });
      const panel = panels[at];
      if (how !== "load" && from !== at && !reduced()) panel.classList.add(at > from ? "is-from-right" : "is-from-left");
      if (prev) prev.disabled = at === 0;
      if (next) next.disabled = at === tabs.length - 1;
      // Keep the chosen tab in view inside the strip without moving the page.
      const strip = tabs[at].parentElement, t = tabs[at].getBoundingClientRect(), s = strip.getBoundingClientRect();
      if (t.left < s.left + 10) strip.scrollLeft += t.left - s.left - 24; else if (t.right > s.right - 14) strip.scrollLeft += t.right - s.right + 24;
      // A tab is an address: #route/tab. Turning a tab replaces the entry (Back leaves the page, not the tab).
      if (how !== "load") history.replaceState(null, "", `#${route}/${idOf(tabs[at])}`);
      if (how === "swipe" || how === "step") {
        live.textContent = `Page ${at + 1} of ${tabs.length}, ${tabs[at].querySelector("b").textContent}`;
        const top = folder.querySelector(".folder-strip").getBoundingClientRect().bottom;
        if (panel.getBoundingClientRect().top < top - 1) scrollTo({ top: scrollY + panel.getBoundingClientRect().top - top, behavior: reduced() ? "auto" : "smooth" });
        panel.focus({ preventScroll: true });
      }
      folder.dispatchEvent(new CustomEvent("folder:turn", { detail: { tab: idOf(tabs[at]) } }));
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => show(i, "click"));
      tab.addEventListener("keydown", (event) => {
        const n = tabs.length;
        const to = event.key === "ArrowRight" ? (at + 1) % n : event.key === "ArrowLeft" ? (at - 1 + n) % n : event.key === "Home" ? 0 : event.key === "End" ? n - 1 : -1;
        if (to < 0) return;
        event.preventDefault(); show(to, "key"); tabs[to].focus();
      });
    });
    prev?.addEventListener("click", () => show(at - 1, "step"));
    next?.addEventListener("click", () => show(at + 1, "step"));
    panels.forEach((panel) => {
      let start = null;
      panel.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" || !e.isPrimary) return; start = { x: e.clientX, y: e.clientY, t: e.timeStamp, ignored: !!e.target.closest(OWNS_DRAGS) }; });
      panel.addEventListener("pointerup", (e) => { const s = start; start = null; if (!s || s.ignored) return; const d = swipeDirection(e.clientX - s.x, e.clientY - s.y, e.timeStamp - s.t, s.x); if (d) show(at + d, "swipe"); });
      panel.addEventListener("pointercancel", () => { start = null; });
    });
    const hash = location.hash.slice(1);
    const wanted = hash.startsWith(route + "/") ? tabs.findIndex((tab) => idOf(tab) === hash.slice(route.length + 1).split("/")[0]) : -1;
    show(wanted >= 0 ? wanted : Math.max(0, tabs.findIndex((t) => t.hasAttribute("data-default"))), "load");
    PF.folders.push({ route, show: (id) => show(tabs.findIndex((t) => idOf(t) === id), "click"), get at() { return idOf(tabs[at]); } });
  });

  // ---------- Sheets ("open the file") ----------
  let opener = null;
  PF.openSheet = function (dialog, trigger) {
    opener = trigger || document.activeElement;
    dialog.showModal();
    dialog.querySelector(".sheet-close")?.focus();
  };
  document.addEventListener("click", (event) => {
    const open = event.target.closest("[data-sheet]");
    if (open) { const d = document.getElementById(open.dataset.sheet); if (d) { event.preventDefault(); PF.openSheet(d, open); } return; }
    if (event.target.closest(".sheet-close")) event.target.closest("dialog").close();
    if (event.target.matches("dialog.sheet")) event.target.close(); // a tap on the scrim
  });
  document.addEventListener("close", (event) => { if (event.target.matches?.("dialog.sheet") && opener?.isConnected) opener.focus(); }, true);

  // ---------- Term slips (tap any term) ----------
  let slip = null, slipOwner = null;
  function closeSlip(restore) { if (!slip) return; slip.remove(); slip = null; if (restore && slipOwner?.isConnected) slipOwner.focus(); slipOwner = null; }
  PF.showSlip = function (button) {
    closeSlip(false);
    const entry = (window.MANUAL || []).find((e) => e.id === button.dataset.term);
    if (!entry) return;
    slipOwner = button;
    slip = document.createElement("div");
    slip.className = "slip"; slip.setAttribute("role", "dialog"); slip.setAttribute("aria-label", entry.term); slip.tabIndex = -1;
    const tabName = { terms: "Rules terms", rewards: "Rewards", mat: "On the mat", modes: "Modes", house: "House rules", rulings: "Rulings" }[entry.tab];
    slip.innerHTML = `<span class="tape" aria-hidden="true"></span><h3>${entry.term}</h3><p>${entry.gist || entry.meaning}</p>
      <div class="slip-actions"><span class="tab-tag">Field Manual · ${tabName}</span><a class="btn" href="manual.html#manual/${entry.tab}/${entry.id}">Open</a></div>`;
    document.body.append(slip);
    const r = button.getBoundingClientRect(), h = slip.offsetHeight, w = slip.offsetWidth;
    const below = r.bottom + 10 + h < innerHeight - 70;
    slip.style.top = `${below ? r.bottom + 12 : Math.max(70, r.top - h - 12)}px`;
    slip.style.left = `${Math.min(innerWidth - 16 - w, Math.max(16, r.left + r.width / 2 - w / 2))}px`;
    slip.focus();
  };
  document.addEventListener("click", (event) => {
    const term = event.target.closest(".term");
    if (term && !term.dataset.entry) { event.preventDefault(); PF.showSlip(term); return; }
    if (slip && !slip.contains(event.target)) closeSlip(false);
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && slip) closeSlip(true); });
})();
