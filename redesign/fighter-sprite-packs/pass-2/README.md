# Playable fighter poses

The game uses 32 named poses for each of its 41 playable fighters. The matching slot template is the Sensei Ducktape runtime manifest. This pass begins with Custodian Kwon because his first nine numbered sprites are already in the game. The roster receipt counts each distinct authored slot once and lists the missing keys by fighter.

Kwon’s new poses preserve his costume and shape from the existing ready stance. Each raw ImageGen PNG and its adjacent JSON record the exact prompt and reference hashes. An independent review checks both themes and records the exact approved master SHA-256 before export. The older block-impact sprite already shows an extra hand. Its file is preserved and excluded as a reference for the new poses.

The game loads the numbered PNGs under its existing fighter directory. Kwon’s PNGs match the dimensions and registration of his existing ready stance. The export also produces matching-alpha WebPs and builds the portable archive when the set reaches 32 poses. The nine original runtime PNGs are retained byte for byte.

Run from the repository root.

```powershell
python redesign/fighter-sprite-packs/pass-2/export_fighter_batch.py --inventory-only
python redesign/fighter-sprite-packs/pass-2/export_fighter_batch.py
```
