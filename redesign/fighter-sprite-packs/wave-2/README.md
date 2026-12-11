# Blurred Monk, Boo-Fu and Coach Karen sprites

This wave follows the 32 named slots in the Sensei Ducktape fighter manifest. Each source PNG is a separate built-in ImageGen result and has adjacent JSON with its exact prompt, references and source hash. Independent reviews record the approved version, movement and anatomy findings, and a composite over both themes.

Each approved sprite exports as a transparent 1147 × 1372 PNG, with a corresponding numbered WebP in the game’s existing fighter directory. Registration uses the standard Y=1360 ground line with the art’s visible pixels intact. The completed set for each fighter includes a ZIP containing 32 PNGs, 32 WebPs and a portable manifest. The archive and its images are hash-checked.

Run from the repository root.

```powershell
python redesign/fighter-sprite-packs/wave-2/export_wave.py --inventory-only
python redesign/fighter-sprite-packs/wave-2/export_wave.py
```

The roster receipt counts each available numbered slot once and lists the remaining keys for each playable fighter.
