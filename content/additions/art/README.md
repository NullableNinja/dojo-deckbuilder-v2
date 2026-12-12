# Art (drop-in)

Art is dropped straight into the folders the game already finds by file name; there is no copy under `content/`.
`npm run content:check` reads every image in these folders (format and size from the file header) and checks the name
and what it points at. PNG masters from a request are converted to WebP before they land here.

| Art | Folder | File name | Format and size |
|---|---|---|---|
| Card art | `app/assets/editions/second-printing/` | the card's catalog ID in lowercase: `ddb-atk-core-001.webp` | WebP, exactly 640x480 (masters 1536x1152) |
| Fighter sprites | `app/assets/fighters/<fighter-slug>/sprites/` | `NN-<pose>.webp` (`01-ready-stance.webp`); the pose must be one `app/fighter-sprites.ts` knows | WebP or PNG, 256 to 2048 px a side, transparent, 2 px paper halo |
| Fighter portrait | `app/assets/fighters/<fighter-slug>/` | `portrait.webp` | WebP, at least 256x256 |
| Location backdrop | `app/assets/locations/backdrops/` | the location's slug: `copy-room.webp`; a variant is `<location>--<variant>.webp` | WebP, about 16:9, at least 1280x720 |

Every file is at most 2.5 MB. Art must read on cream (#fffaf0) and graphite (#202328); no green except guard.

**What is checked:** the real format (a PNG renamed `.webp` is caught), the size rules above, the name pattern, that a
card art file names a card that exists, and that a sprite's pose is known.

[`known-exceptions.json`](known-exceptions.json) lists the few files that sit in these folders but are not game pictures
(a review sheet); each has a reason. Never add a file there to silence a real problem.

Story v2 art requested in `docs/story-mode-asset-requests.md` (boards, event cards, covers, pegs, stamps, vignettes)
has no loader yet: those files would be stored but not shown. Story scenes already show location backdrops and the
sprite poses above.

## Check it

```
npm run content:check
```

Every file is listed with what is wrong, the field and the fix. `ERROR` blocks CI; `WAIT` means the file is fine but
waits for something outside it (an engine rule, a catalog ID, the importer). Ready files are listed with `--verbose`.
