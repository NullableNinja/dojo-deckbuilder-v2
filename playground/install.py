"""Install the opt-in lab hooks against the supplied v2 baseline. Refuse unexpected source."""
from pathlib import Path
import shutil
root=Path(__file__).resolve().parent.parent
changes={}
def edit(rel, replacements):
    p=root/rel
    raw=p.read_bytes(); s=raw.decode('utf-8'); newline='\r\n' if '\r\n' in s else '\n'; s=s.replace('\r\n','\n')
    for old,new in replacements:
        if new in s: continue
        if s.count(old)!=1: raise SystemExit(f'Unexpected source in {rel}: {old[:75]}. No patches written.')
        s=s.replace(old,new,1)
    changes[p]=s.replace('\n',newline).encode('utf-8')
edit('engine/core.mjs',[
 ('const attack = attackPower(card) + attacker.atk + tempo + attacker.nextAttackPower + this.statusValue(attacker, "modifyAttackPower") + (context.attackPowerModifier ?? 0) + reactionAttackModifier; attacker.nextAttackPower = 0;', 'const nativeAttack = attackPower(card) + attacker.atk + tempo + attacker.nextAttackPower + this.statusValue(attacker, "modifyAttackPower") + (context.attackPowerModifier ?? 0) + reactionAttackModifier; const attack = this.trainingAttackPower?.(attacker, card, nativeAttack) ?? nativeAttack; attacker.nextAttackPower = 0;'),
 ('const block = Math.max(0, defender.def + (defenseCard ?', 'const block = Math.max(0, (this.trainingCharacterDefense?.(defender) ?? defender.def) + (defenseCard ?'),
 ('const damage = Math.max(this.definition.combat.damageFloor, attack - block - (defenseContext.damagePrevention ?? 0) - this.statusValue(defender, "preventDamage") - reactionPrevention); defender.hp', 'const nativeDamage = Math.max(this.definition.combat.damageFloor, attack - block - (defenseContext.damagePrevention ?? 0) - this.statusValue(defender, "preventDamage") - reactionPrevention); const damage = this.trainingDamage?.(attacker, defender, card, nativeDamage) ?? nativeDamage; defender.hp'),
 ('(right.speed + right.tempSpeed) - (left.speed + left.tempSpeed) || left.id - right.id', '(this.trainingSpeed?.(right) ?? (right.speed + right.tempSpeed)) - (this.trainingSpeed?.(left) ?? (left.speed + left.tempSpeed)) || left.id - right.id'),
])
edit('app/playtest.tsx', [('function PlayCard({ card, selected, disabled, onClick, onInspect }:', 'export function PlayCard({ card, selected, disabled, onClick, onInspect }:'), ('function fighterIllustrationUrl(card: CardEntry)', 'export function fighterIllustrationUrl(card: CardEntry)'), ('function artistUrl(card: CardEntry)', 'export function artistUrl(card: CardEntry)')])
edit('vite.config.ts', [('rolldownOptions: {\n      output:', 'rolldownOptions: {\n      input: mode === "offline" ? undefined : { main: "index.html", playground: "playground/index.html" },\n      output:')])
backup=root/'playground'/'.install-backup'; backup.mkdir(exist_ok=True)
for p,data in changes.items():
    if p.read_bytes()==data: continue
    dest=backup/p.relative_to(root); dest.parent.mkdir(parents=True,exist_ok=True)
    if not dest.exists(): shutil.copy2(p,dest)
    p.write_bytes(data);print('Updated',p.relative_to(root))
print('Training Lab installed. Backups are in playground/.install-backup (do not commit).')
