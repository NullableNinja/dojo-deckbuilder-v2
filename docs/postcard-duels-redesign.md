# Turn-based play with a friend: what is wrong, and a better way

Tommy (2026-12-05): "Turn-based against a friend (postcard) is currently atrocious." This note says why, then proposes
a fix in two steps: one that needs no server (can start now) and one that needs the account service
(`docs/accounts-plan.md`).

## Why it feels bad today

- **Too many hand-offs.** A postcard goes back every time the other player must decide anything: their turn, and every
  defense, Reaction or Reversal window during yours, unless they set "auto" orders. One round can mean 4–8 links.
- **Links are long and fragile.** Each postcard carries the whole match so far, so links grow every move, wrap badly in
  messaging apps and sometimes get cut off.
- **Nothing tells you it is your turn.** You only find out when your friend sends a link, and you have to keep the
  conversation and the link straight yourself.
- **You do not see what happened.** Opening a postcard drops you at the current state. Your friend's turn (what they
  played, what hit you) is not replayed, so the match feels like a list of numbers.
- **The flow lives outside the game.** Copy, switch apps, paste, find the right duel. Every step is a chance to lose
  track.

## Step 1 (no server): one postcard per turn, with a replay

1. **Whole turns, not decisions.** A postcard is sent once per turn. During your turn, the other player's windows
   (block, Reaction, Reversal) are answered by **standing orders** chosen at the start of the duel, with clearer
   choices than today: "Block with my best card", "Block only when I would lose 4+ HP", "Never Reverse", "Always
   Reverse with my strongest Attack". Orders are shown on both screens, so nobody is surprised.
2. **Watch their turn first.** Opening a postcard plays the other player's turn back on the mat (the bout replay from the
   Corporate Ladder, at 2× with Skip), then hands you control.
3. **Short links.** Send only the moves since the last postcard (plus a checksum of the match so far), not the whole
   match. Each device keeps its copy of the duel. The link stays about the same size all match.
4. **One button to send.** "Send your turn" opens the phone's share sheet with a ready message ("Your turn in our Paper-Fu
   duel, round 4") and the link; on a computer it copies the link. A QR code is offered for sitting side by side.
5. **A duel inbox.** The Friends page lists every duel on this device: whose turn, round, last move, and "Remind them"
   (shares the same link again). A postcard opened twice, or out of order, is recognised and explained instead of
   failing.

Limits that stay: no notification when it is your turn (your friend's message is the notification), and both copies
live on two devices (a lost phone loses that duel unless the save is backed up).

**Size:** about a week of work. No new rules; the engine already replays decisions, so turn packets and standing orders
are presentation and bookkeeping.

## Step 2 (with the account service): a real "your turn" game

Once accounts exist (see `docs/accounts-plan.md`), the same duel is stored on the service instead of in links:

- Invite by username or link; the duel appears in both players' inboxes on every device they sign in on.
- **"Your turn" notifications** (web push; e-mail as a fallback, both opt-in).
- Short links that never change (`#duel/abc123`).
- The server checks each turn by replaying it on the same engine, so a doctored postcard cannot cheat.
- The path to **live online matches** later: the same storage, plus a live connection while both players are on.

Forged cards could join friendly duels here as an opt-in table rule ("Forged cards allowed"), since both players would
see each card's exact menu-built rules.

## Decision needed

- Approve Step 1 now (serverless, about a week)?
- Step 2 waits for the accounts decision.
