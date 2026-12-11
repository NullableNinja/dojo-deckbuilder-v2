# Recommended app shell (prototype)

Static HTML/CSS/JS. Serve this folder (`python3 -m http.server 4697`) and open `index.html`. The plan is `../plan.md`; the visual summary is `../gallery.html`.

- **Bar:** Thumb Tabs (Home · Story · PLAY · Cards · Desk); a left rail at 1100 px and up.
- **Menu:** the Command Desk, opened by the Desk tab.
- **User menu:** the Field Agent ID card, variant `card=a` (Thumb Tabs card), `b` (Case File flip badge) or `c` (merged, default). Sign-in and account live on and behind the card.

URL switches: `card=a|b|c`, `level=1|5|14`, `auth=in`, `cloud=off`, `framed=1`, `providers=1`, `sync=ok|attention|offline|toolarge|arrived|signedout|ratelimit`, `dock=1`, `prompt=<seconds>|off`, `reset=1`, `dismissals=N`, `busy=tour|pack`, `open=desk|search|agent|prompt|hint|sealed:<id>`, `view=pitch|sent|senderror|linking|merged|welcome|failed|account|delete|shredded`, `err=1`, `q=…`, `tab=play|today|collect|learn`, `theme=light|dark|system`, `rm=1`, `shots=1`; route hashes such as `#settings/account`, `#collection/record`, `#story/act2`, `#match`.

`scripts/shoot.mjs` takes the 112 screenshots in `shots/` (device scale 2, JPEG) and runs the behaviour checks into `shots/checks.json`; `ONLY=<regex>` reshoots a subset.
