# data+engine
All are ES modules under engine/run/. An rng is anything with next() and pick() (engine/rng.mjs Rng, or app stepRng).

seeds.mjs:
- hashText(text) -> uint32 (the same FNV-1a as seedFromText)
- hashShare(text) -> share in [0,1)
- stepRng(seed, step, salt=0) -> Rng (identical to app/run-seeds.ts stepRng)
- pickByWeight(rng, items, weightOf) -> item or null

effects.mjs:
- Constants: NUMERIC_KINDS [hp, maxHp, focus, spare, rerolls, cash]; CARD_KINDS {card:'market', equipment:'random', shred:'starter', copy:'added'}; EDGE_KINDS {'bout.next':'next', 'bout.boss':'boss'}; SEAT_FIELDS [hp, focus, equipment]; EFFECT_KINDS (the above plus 'flag.set', 'flag.clear', 'gamble'); KIT_FLOORS {hp:1, maxHp:10}.
- validateEffects(effects, path?) -> string[]
- twistErrors(twist, path?) -> string[]
- describeTwist(twist) -> string
- describeEffects(effects, names?) -> string. `names` is a fn, Map or object mapping a dealt cardId to its name; without it, card words are generic ("Add a card from your printing's Market").
- fromLegacyEffects(obj) -> Effect[]. Converts today's {hp, card:'market', gamble{chance, win, lose}} form, plus flag/unflag/edge/nextBout.
- dealRunEffects(kit, effects, rng, pools {market:string[], equipment:string[], starter:string[]}) -> dealt list. Card effects gain cardId; copy picks from kit.added, else the market; gamble branches are dealt too.
- sumEffects(list) -> list with numerics summed and edges merged
- mergeTwists(a, b)
- settleGamble(dealt, lucky, names?) -> {effects, outcome}. The plain list, with every numeric kind summed.
- applyRunEffects(kit, plainDealt) -> kit. Updates hp (min 1), maxHp (min 10; gains heal), focus, spares, rerolls, cash (min 0), added, equipment, removed, flags[], edges {next, boss}. Throws on an unsettled gamble.
- takeEdge(kit, {boss?}) -> {twist, kit}. A boss bout takes next and boss together.
- cashCost(effects), hpCost(effects) -> up-front costs

events.mjs:
- DEFAULT_RARITY_WEIGHTS
- dealEvent({events, deck, band?, place?, flags=[], worldFlags=[], seen=[], fresh=[], runsFinished=0, rarityWeights, unseenWeight=1, pacing=null}, rng) -> event or null
  - Filters by deck, bands, places and requires {flag, worldFlag}, and excludes `seen`.
  - Held-back events wait for runsFinished, but if nothing is open the deal falls back to them.
  - Weight = rarity weight x unseenWeight for an id in `fresh`.
  - Pass `pacing` only for decks in config.incidentDeck.pacedDecks.
- unlockAfter(event, pacing) -> finished runs needed
- eventFits(event, ctx)
- flagsSetBy(event) -> string[]
- duePayoff({events, flags, seen, at:'door'|'next-landing'}) -> payoff event or null. Call it first at any stop carrying `payoffs` (the head landing and the tail door), and deal from the stop's own deck only if it returns null.
- secondBeat(event, optionIndex) -> the option's `then` or null

twists.mjs:
- SEAT_OF {you:0, them:1}
- applyTwist(seats [you, them], twist {you?, them?}, {dealEquipment?(seatIndex) -> cardId}) -> new seats. HP stays at least 1 and maxHp rises to fit; focus stays at least 0; Equipment is appended via the dealer, which is required when an equipment count is above 0.
- bandOf(config, floor)
- eliteTwistFor(config, floor, rng) -> twist {id, name, text, you?, them?, prize?: Effect[], rewardOffers?, noReward?, difficultyStep?}
- bossCaseFor(config, floor, rng) -> Case {id, name, text, bands?, you?, them?, prize} or null below bossCasesFrom (2)
- reputationHp(config, floor, maxHpGained) -> extra opponent HP (0 by default)
- noticeFor(dateKey, notices) -> notice event {id, title, line, text, twist}
- localDateKey(date) -> 'YYYY-MM-DD' (the caller passes the date)

ladder-path.mjs:
- LAYOUT_STEP = 9000; MAX_PER_TRADE = 2
- buildStops(config, layouts=[]) -> flat list
  - Floor stop: {kind, floor, index, segment:'floor'}. Floor event stops carry no deck; use 'office'.
  - Half stop: {kind, ...shape fields (payoffs, twist), floor: after+1, segment:'half', half, part:'head'|'fork'|'lane'|'tail', lane?, deck?, slot}.
  - The fork stop is {kind:'fork', layout, trade}.
  - Each half floor contributes 9 stops: head, fork, a, a, b, b, shop, coffee-break, door. 7 of them are walked.
- nextStopIndex(stops, index, lanes {[half]: 'a'|'b'}) -> next index, or stops.length at the end
- dealLayouts(config, seedOrRngFor, {maxPerTrade}?) -> layout objects, one per half floor. Pass the run seed (it uses stepRng(seed, 9000+half)) or a function half => rng. The app's stepRng gives an identical deal. Store layout.id values in FieldRun.layouts.
- forkTradeStats(config, seedsOrCount) -> {runs, pairs, sameTradePairs, maxPerTradeInRun, trades, layouts}
- lanesAt(stops, half) -> [{lane:'a', stops}, {lane:'b', stops}]

scripts/ladder-check.mjs exports:
- ladderCheck(config, events) -> {ok, sections, stats}
- walkRuns(config, events, walks)
- deckDemand(config)
- oneSentence(line)
- constants DECKS, LANE_STOP_KINDS, LANE_DECKS, STAMPS, PAYOFF_AT

Data notes for integration:
- Rival variant shape: {id, title, text, opponent:'beaten-this-run'|'next-boss'|'random', them?, difficultyStep, bossHp?, win: Effect[]}.
- shops[].stock[].effects and infirmary.choices[].effects are effect lists.
- eliteTwists.summary and the other `summary` keys are strings; skip them when iterating bands.
- The route stamp vocabulary is fight, quiet and risk. Read routes by tags, never by id.

Open issues:
1. tests/run-kit.test.mjs "Ladder parity" now fails because Floor 1 opponentHp is 12 instead of 14, as the contract requires. The integration agent owns tests/fixtures/ladder-offers.json and needs to refresh the Floor 1 opponentHp values there.
2. The office deck has 50 events: 49 open plus today's world-gated world-falling-class-audit (requires worldFlag), which I kept so the world-flag event still deals. The dealer filters it out unless the world flag is passed. The content/field-test.json `events` list is unchanged, because the Story package-check reads it.
3. I added one effect kind beyond the contract's list, `flag.clear`. Story v2 already has it; payoffs use it to close their errand.
4. Two other extensions to the contract's shapes:
   - Twist knobs that are not seat fields: rewardOffers (Employee of the Month), noReward (Off the Clock), and difficultyStep (The Union Rep, and the rival variants).
   - Stop fields: `payoffs` on half-floor stops, `twist:'elite'` on one rival route stop, and `part` on every half stop.
5. Notice changes to keep every Notice seat-only:
   - Wellness Week became "you start every bout with 2 extra HP"; it was a Break Room heal rule.
   - Fire Drill lost its breakHeal rule.
   - Quiet Floor has an empty twist.
6. ladder:check's walks model a new player with random options. Second-beat effects are followed, but gamble outcomes are not rolled; only flags matter for reachability.
7. The one-off generator I used to assemble the data lives only in the session scratchpad and is not committed; the JSON files are now the source. The Rest/Stretch/Tidy labels and route prize strings are placeholder copy for the content review (L7).

# ui
Everything below is exported from app/ladder-stops-ui.tsx, which imports ./ladder-stops.css itself.

Types:
- `RouteStamp = "fight"|"quiet"|"risk"`
- `RouteStop = { label: string; chip?: string; text?: string; kind?: string }`. `text` is the sentence shown in the Details sheet; `kind` picks the icon.
- `RouteLane = { id: string; name: string; stamp: RouteStamp; stops: readonly RouteStop[]; prize: string }`
- `MerchantOffer = { label: string; text: string; price: number; affordable: boolean; sold?: boolean }`
- `StopChoice = { label: string; summary: string; disabled?: boolean }`
- `MapState = "done"|"here"|"ahead"`
- `PathStop = { kind: string; label: string; state: MapState; chip?: string }`
- `PathLane = { id: string; name: string; stamp: RouteStamp; stops: readonly PathStop[] }`

Components:
- `NoticeSlip({ title: string; line: string; compact?: boolean })`
- `RouteCards({ lanes: readonly RouteLane[]; onChoose: (id: string) => void; chosen?: string | null; label?: string })`. `label` defaults to "Choose a route". The component manages its own Details sheet.
- `RouteDetailsSheet({ lane: RouteLane | null; open: boolean; onClose: () => void; onChoose?: () => void })`
- `CashChip({ amount: number })`. For the kit row: `rows=[{ term: "Petty Cash", text: <CashChip amount={n} /> }]`, or just `cashWords(n)`.
- `cashWords(n: number): string` returns "n Petty Cash".
- `MerchantPanel({ name: string; keeper: string; text: string; cash: number; offers: readonly MerchantOffer[]; onBuy: (index: number) => void; onLeave: () => void; leaveLabel?: string })`. The "Need N more" note uses price minus cash, so pass the real cash.
- `GRUDGE_STAKES`: the constant "No Merit. Off the clock. A loss costs HP, not the run."
- `GrudgeSheet({ open: boolean; title: string; text: string; opponentName: string; stakes?: string; onWatch: () => void; onTakeOver: () => void; onSkip?: () => void; onClose: () => void })`. The page controls `open`. Escape, the close button and a backdrop click all call onClose. Focus returns to whatever had it before the sheet opened.
- `GrudgeResult({ won: boolean; text: string; onContinue: () => void; headingRef?: RefObject<HTMLHeadingElement|null>; continueLabel?: string })`. `continueLabel` defaults to "Carry on". The heading has tabIndex -1, so the page can focus it.
- `ChoicePanel({ eyebrow: string; title: string; text: string; choices: readonly StopChoice[]; onChoose: (index: number) => void; headingRef?: RefObject<HTMLHeadingElement|null> })`
- `TwistChip({ name: string; text: string; kind: "twist"|"case" })`. Maps directly from twistFor(run, i), which returns { name, text }.
- `HalfStep({ number: string; name: string; state: MapState })`. Renders an `li.ladder-rung.ladder-rung--half` for LadderMap's `ol.ladder-rungs`. Add the class `ladder-rungs--with-halves` to that ol so the phone strip lays out 13 columns.
- `HalfFloorPath({ number: string; name: string; head: readonly PathStop[]; lanes: readonly PathLane[]; tail: readonly PathStop[]; chosen?: string | null; icon?: (kind: string) => ReactNode })`. Pass `icon={(k) => <StopIcon kind={k} />}` from ladder-map.tsx to match the floor map's icons; the default uses this file's own icons.
- `HALF_FLOOR_ICONS`: the icon map, covering landing, fork, rival, shop, coffee-break, door, errand, wager, infirmary, boon and event.

Open issues:
1. The design mockup (recommended/mockup/floor-1-5.html and shoot.cjs) is not in origin/ladder-design, so I designed from plan.md §2.2 and §6 and the existing ladder, orders and run-kit styles instead.
2. app/ladder-map.tsx is not wired up. The integration agent needs to insert HalfStep between floors, add `ladder-rungs--with-halves`, and render HalfFloorPath when the run is on a half floor. The desktop vertical rung CSS for half steps is in ladder-stops.css.
3. The CSS uses global `.button`, `.eyebrow` and `.sr-only` from globals.css.
4. The test writes a compiled copy under node_modules/.cache/, so node_modules must exist (it does wherever npm test runs).
5. I did not run `npm run build` (vite build) or the full suite; only the new test and tsc. The integration agent should run both after wiring.
6. The committed screenshots total about 790KB; drop the 200KB dark-1280-details-sheet.png if the repo should stay lighter.