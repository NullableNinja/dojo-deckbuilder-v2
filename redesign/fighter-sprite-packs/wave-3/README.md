# El Pollo Rojo, Flaming Monk Dude Broski and Glitterpunch sprites

This batch follows the 32 named slots in the Sensei Ducktape fighter manifest. Each source PNG is one built-in ImageGen result with adjacent JSON recording its prompt, references, and source hash. A separate review records the approved version and the anatomy, pose, and style findings for light and dark backgrounds.

Approved sprites export as transparent 1147 × 1372 PNGs with numbered WebP counterparts in the game's existing fighter directories. Registration uses the standard Y=1360 ground line. Each completed ZIP contains 32 PNGs, 32 WebPs, and a portable manifest. The package receipts verify image parity and archive members by hash.

Run from the repository root.

```powershell
python redesign/fighter-sprite-packs/wave-3/export_wave.py --inventory-only
python redesign/fighter-sprite-packs/wave-3/export_wave.py
```

The roster receipt lists the numbered slots each playable fighter has and the ones still outstanding.
