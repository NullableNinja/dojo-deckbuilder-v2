# Accounts: services, and the process step by step

Tommy (2026-12-05): "We need to rediscuss the services so that we can have an account, how to go about this and what
the process looks like step by step." Today everything lives in the browser, with save files, transfer codes and QR
codes to move it (owner decision 144). An account would keep a player's progress on every device and unlock turn-based
and online play with friends.

## What an account gives players

- Sign in on any device and find the same career, collection, foils, binder, Ladder records and settings.
- Friends by username; duel invites and "your turn" notifications (`docs/postcard-duels-redesign.md`, Step 2).
- Weekly scores (the Quarterly Review) that can be compared with friends, and later a public board.
- Nothing is lost when a browser clears its storage.

## The options

Prices and free-tier limits are as last known (2025); confirm them on each provider's pricing page before deciding.

| | What it is | Sign-in | Data | Cost at our size | Notes |
|---|---|---|---|---|---|
| **Supabase** (recommended) | Hosted Postgres with auth and realtime | Google, Apple, Discord, e-mail magic link | SQL tables with row-level security | Free tier (50,000 monthly users, 500 MB); Pro $25/month later | Open source, can self-host; SQL suits leaderboards and duels; realtime for live play later |
| Firebase | Google's app backend | Google, Apple, e-mail, anonymous | Firestore documents | Free tier (Spark); pay as you go (Blaze) after | Very mature; document model is fine for saves, clumsier for leaderboards; Google lock-in |
| Cloudflare (Workers + D1) | Edge functions and SQLite | Build it (OAuth libraries) or add Clerk | SQLite at the edge | Workers free tier; very cheap | Most control and lowest cost; most work to build sign-in and security |

**Recommendation: Supabase.** Ready-made sign-in, a database that fits saves, friends, duels and leaderboards, realtime
for live matches later, a generous free tier, and no lock-in (it is open source).

## The process, step by step

### Tommy's part (about an hour, once)
1. **Approve** the provider and the sign-in methods. Suggested: Google, Apple and an e-mail magic link (no passwords to
   store). Apple sign-in needs an Apple Developer account ($99/year) and is only required if we ship an iOS app.
2. **Create the project** at supabase.com with a Department e-mail (not a personal one); choose a region near players.
3. **Add Claude as a developer** or share the project's **public** URL and anon key. Never paste the secret service key
   into a chat: it goes into the hosting settings directly.
4. **Set up each sign-in provider** (Google Cloud console for Google; Apple developer site for Apple). Claude writes the
   exact click-by-click steps when we get there.
5. **Approve the privacy notice and terms** that Claude drafts (what is stored, why, how to delete it).

### Claude's part (in this repository)
1. **Schema:** players (username, avatar), saves (the same bundle the save file holds today, versioned and
   checksummed), friends, duels and turns, weekly scores. Row-level security: each player reads and writes only their
   own rows; duel rows only by their two players.
2. **Sign in and out** behind the Field Agent menu (no new top-level buttons, per the project rules). Playing without an
   account stays fully supported.
3. **First sign-in merge:** the browser's progress is uploaded and merged with anything already on the account, using
   the career merge the transfer codes already use (nothing is ever removed).
4. **Sync:** saves upload after each match and on leaving a page; download on sign-in; conflicts resolved by the same
   merge. Offline play keeps working and syncs later.
5. **Account page:** export everything, delete the account (removes every row), sign out everywhere.
6. **Duels (Step 2 of the postcard plan):** invites, inbox, turn storage with a server-side replay check, notifications.
7. **Tests:** the merge and sync logic is pure and tested like the rest; the service is mocked in tests.

### Then
- Soft launch with a few testers, watch the dashboard, then open it to everyone.
- Leaderboards and live play build on the same tables.

## Things to decide

- Provider (Supabase recommended) and sign-in methods.
- Usernames: free choice with a filter, or generated ("Agent Stapler-482") to avoid moderation.
- Age: if players under 13 are expected, we need parental-consent rules (COPPA) or an age gate. The simplest safe
  choice is an age gate plus no free-text usernames for young players.
- Whether progress earned before an account carries over (recommended: yes, merged on first sign-in).

## What it costs to run

At hobby scale, $0: the free tier covers thousands of players. Pro ($25/month) once there are tens of thousands of
monthly players or when daily backups are wanted. Push notifications are free (web push); e-mail notifications would
use a mail service (free tier, then about $10/month).
