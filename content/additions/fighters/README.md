# New fighters and Personnel Files (drop-in intake)

**What goes here:** a brand-new fighter (the examiners, request #5): card stats and ability, Personnel File, voice
lines, relationships and art choices, in one folder per fighter: `content/additions/fighters/<slug>/fighter.json`,
with the art next to it (`portrait.webp`, `sprites/NN-<pose>.webp`).

A new fighter touches six places in the game (the Character card, the Second Printing face, the roster, voices,
banter, art), so this folder is an **intake**: content:check validates the file and stages it, and the fighter
importer (`docs/cleanup/content-dropin-study.md`, step 5) adds it. New lines for an **existing** fighter are a true
drop-in: use `content/additions/voice-lines/`.

**Schema:** [`fighters.schema.json`](fighters.schema.json).

```json
{
  "name": "The Dummy",
  "card": { "hp": 20, "atk": 1, "def": 3, "speed": 1, "ability": "Takes the hit. Your first Block each round gives +1 Focus." },
  "personnel": { "title": "Training Dummy, Grade 0", "summary": "Stands in for anyone. Has never once complained." },
  "voice": [{ "context": "victory", "text": "(stands there)" }],
  "relationships": [{ "with": "Auntie Parry", "kind": "trainer" }]
}
```

**What is checked:** the schema; the name is new; relationships name real fighters; a named ability `resolver` exists
(else **needs a new engine rule**). Valid files are reported as staged for the importer.

## Check it

```
npm run content:check
```

Every file is listed with what is wrong, the field and the fix. `ERROR` blocks CI; `WAIT` means the file is fine but
waits for something outside it (an engine rule, a catalog ID, the importer). Ready files are listed with `--verbose`.
