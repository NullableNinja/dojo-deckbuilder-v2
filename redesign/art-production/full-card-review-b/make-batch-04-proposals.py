"""Write unintegrated proposals only inside reviewer B's exclusive folder."""
from pathlib import Path
import json,copy,hashlib,re
OUT=Path(__file__).resolve().parent;ROOT=OUT.parents[2]
INPUT=ROOT/'redesign/art-production/review-inputs'
models=json.loads((INPUT/'redesign__combat-v3__published-models.json').read_text(encoding='utf-8'))['models']
cards={x['catalogId']:x for x in json.loads((INPUT/'content__editions__second-printing__cards.json').read_text(encoding='utf-8'))['cards']}
REV='b8a7de739bdf8304129c917daa30dd3a546d495e'
def save(name,value):(OUT/name).write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
proposals=[]
for ordinal,pid in [(170,'B-CMB001-EXAMPLE'),(173,'B-CMB004-NO-INPUT'),(174,'B-CMB005-STOCK'),(189,'B-CMB020-GUARD'),(196,'B-CMB027-COST'),(200,'B-CMB031-COUNT')]:
 old=models[ordinal-1];m=copy.deepcopy(old);c=copy.deepcopy(cards[old['sourceCatalogId']]);new_rules=False;new_effect=False
 if ordinal==170:
  m['example']='Priority Stamp remains in play after a High Attack. If its original target and all costs remain legal, pay 100 Momentum to replay that physical instance in High with +2 Power on its first strike. Its Rush Order condition resolves normally. The replay grants no Focus or Momentum.'
  reason='The existing example uses Mid and a printed repeat, while current Priority Stamp is High with a Rush Order Power bonus and no repeat. Correct example only.'
  changed=['example'];plan='Keep rules and effectProgram unchanged. Validate the example against current DDB-ATK-CORE-001, then implement the shared actual-card replay host before publication.'
 elif ordinal==173:
  m['rules']='Your next 2 Attack cards this Yell each get +2 Power on their first strike. This creates no extra Attack plays or strikes. Both enhanced Attacks grant no Focus or Momentum.'
  m['requirements']=['At least two distinct legal Attack cards in hand when activating.','No existing unresolved effect from this controller and catalog entry.']
  m['resolutionSteps']=['Preflight the two physical hand Attacks, conscious source, legal window, meter and shared controller-cycle budget before committing. The attacks are not played by activation.','Register one finite original-fighter listener for the next two actual Attack-card declarations this Yell. Consume one charge per declared Attack card, never per strike.','At each qualifying declaration apply +2 Power to strike 1 only and register Combo-root provenance for that whole Attack and its descendants. Preserve ordinary costs, reactions, limits and KO rules.','Expire remaining charges at this controller\'s Hide; tagging does not transfer the original-fighter enhancement and replacement does not refresh it. No new Attack or repeat is created.']
  m['effectProgram']=[{'id':'shared-finite-enhancement','trigger':'activate','action':'choice','target':'self','options':{'kind':'registerFiniteEffect','event':'nextOwnAttackDeclared','sourceFighter':'originalSource','maxTriggers':2,'expires':'currentOwnHide','maxPending':1,'consumeOn':'actualAttackCardDeclaration','bindEventAttackAs':'enhancedAttack','provenance':'comboRoot'},'then':[{'action':'modifyAttackPower','target':'source','amount':2,'duration':'thisStrike','options':{'attackBind':'enhancedAttack','strikeOrdinals':[1],'comboRoot':True}}]}]
  m['complexOperations']=['Shared finite listener with two actual-Attack declaration charges and an explicit event-Attack binding.','First-strike Power and Combo provenance applied to the two enhanced actual Attacks; expire without transfer or refresh.']
  m['effectProgramCoverage']='complete-proposed';m['decision']='Plan two emphatic follow-ups, choosing their zones and targets normally rather than searching for a nonexistent printed multi-strike Attack.'
  m['weakness']='Needs two actual hand Attacks and the full meter. Each strike has normal defenses; unused charges expire at Hide and the enhanced Attacks earn no Focus or Momentum.'
  m['example']='With two legal Attacks in hand, spend 100 Momentum. Play them normally later this Yell; each first strike gets +2 Power. No third Attack or extra strike is granted.'
  m['ruling']='Use the shared finite-effect framework for two event-Attack bindings. This proposed generic parameterization must be validated before use. Both attacks inherit comboMode offensive provenance; activation itself plays no card.'
  reason='No current ordinary Attack has printed bounded repeats, so the old prerequisite has no legal input. Preserve two emphatic impacts through two real upcoming Attack cards rather than a card-specific repeat classifier.'
  changed=['rules','requirements','resolutionSteps','effectProgram','complexOperations','effectProgramCoverage','decision','weakness','example','ruling'];new_rules=True;new_effect=True
  plan='Validate generic registerFiniteEffect with maxTriggers=2, event-Attack binding, source-fighter ownership, first-strike-only modifier, Hide expiry and Combo-root suppression. Reuse/extend the same generic finite framework used for CMB017 delivery and CMB008/018 next-Attack effects. No catalog-specific resolver. Test one/two/three Attacks, repeats, KO, tag, slot replacement, rejected activation and lost hand cards. The cost and 100-Momentum reward are hypotheses, not balanced facts.'
 elif ordinal==174:
  m['rules']='If you have at least 2 unbroken permanent Equipment equipped, draw 2 cards, then gain 2 Barrier.'
  m['requirements']=['At least two unbroken permanent Equipment are attached to the source fighter before activation.']
  m['resolutionSteps']=['Validate the two-item gate and common Combo activation costs atomically. No exhausted target is required.','Draw two cards with ordinary reshuffles, then apply two Barrier to the original conscious source fighter under the shared cap of three.','This is neither an Equipment activation nor a ready/repair/wear event. It plays no card and generates no Focus or Momentum by itself.']
  cond=[{'kind':'equipmentCount','target':'self','operator':'>=','value':2}]
  m['effectProgram']=[{'trigger':'activate','action':'draw','target':'self','amount':2,'conditions':copy.deepcopy(cond)},{'trigger':'activate','action':'applyStatus','target':'self','amount':2,'status':'Barrier','conditions':copy.deepcopy(cond)}]
  m['complexOperations']=['Atomic two-equipped-card preflight followed by existing draw and Barrier operations.'];m['effectProgramCoverage']='complete-proposed'
  m['decision']='Restock the equipped workshop with two fresh options and a bounded protective block.';m['weakness']='Needs two actual equipped items. Existing Barrier caps at three and cannot stop direct/status damage; this supplies no immediate attack.'
  m['example']='With two permanent Equipment attached, spend 100 Momentum to draw two and gain two Barrier, limited by the shared cap.'
  m['ruling']='No ready target or readiness event is created. Preserve the common equipped-ultimate policy, original source fighter, draw ownership, status cap and shared cycle budget.'
  reason='The old mandatory exhausted-item input is not supplied by the ordinary pool, and normal Initiate readying plus single-slot/cycle rules obstruct self-enabling through another ultimate. Retain the equipment identity and draw 2; replace the ready gate/rider with a visible bounded block.'
  changed=['rules','requirements','resolutionSteps','effectProgram','complexOperations','effectProgramCoverage','decision','weakness','example','ruling'];new_rules=True;new_effect=True
  plan='Use only existing equipmentCount, draw and applyStatus Barrier operations. Test gate 0/1/2, original fighter ownership, cap 3, draw exhaustion, KO and atomic cost rejection. Preserve buy 5/100 Momentum pending trials; ordinary one-shot pricing is not an ultimate balance proof.'
 elif ordinal==189:
  m['weakness']='Matching Defense-card Guard and Character DEF still apply. New or remaining Barrier can absorb damage. It never generates a Focus rebate on Hit.'
  reason='Replace ambiguous High Guard wording in the weakness: the ultimate plays a Low Attack, so a High-only Defense is not a normal legal answer.'
  changed=['weakness'];plan='Keep effectProgram and rules unchanged; verify examples distinguish matching Defense Guard from Armor and Character DEF.'
 elif ordinal==196:
  m['weakness']='Requires ready equipped items and a legal Attack. Exhausting preserves passive stats, resets no use limits and repairs nothing. Only the first strike gains up to +3; normal Guard and Barrier remain.'
  reason='Remove the claim that several ordinary exhaust activations are lost: current ordinary Equipment has none. Keep the actual loadout/readiness gate and bounded strike effect.'
  changed=['weakness'];plan='Keep effectProgram and rules unchanged. Validate actual readiness/payment behavior and retain any native fighter interactions; do not invent a numeric repricing from the misleading old explanation.'
 else:
  m['rules']='Destroy 1 or 2 Junk from hand. Draw one more card than the number destroyed, then gain 1 Barrier for each Junk destroyed, maximum 2 from this effect.'
  reason='Disambiguate that many: the existing program gives Barrier equal to destroyed Junk, not the preceding draw count. One Junk means draw 2 and gain 1 Barrier.'
  changed=['rules'];new_rules=True;plan='Keep effectProgram unchanged. Test 1 Junk -> draw 2/Barrier 1 and 2 Junk -> draw 3/Barrier 2 using actual destroyed instances and the shared cap.'
 if new_rules:c['rulesText']=m['rules']
 for key in ['decision','weakness','example','ruling']:
  if key in changed:c[key]=m[key]
 for key in ['id','sourceCatalogId','name','flavor','artFile','artCastIds','artBrief','cost','activationMomentum','activationFocus','comboSlots']:assert m.get(key)==old.get(key),(ordinal,key)
 if new_effect:
  m['reviewStatus']='Reviewer B unintegrated design proposal; generic compiler/host validation and match tests pending.';m['parentReviewPending']=True;m['mechanicsReviewPending']=True
  m['runtimeNotes']=['Reviewer B proposal only; not an implemented or tested action. Use the unchanged shared comboMode policy.','No card-specific resolver is permitted. '+plan]
  m['styleIdentity']=m['name']+': '+m['decision'];m['counterplay']=m['weakness']
 proposals.append({'proposalId':pid,'catalogId':old['sourceCatalogId'],'kind':'remake' if new_effect else 'text-clarification','reason':reason,'changedFields':changed,'replacementModel':m,'replacementEditionCard':c,'replacementEffectProgram':m.get('effectProgram',[]),'newSingleCardCustomResolver':False,'baseVocabularyAdded':[],'genericExtensionRequired':('Existing proposed finite-effect framework: parameter maxTriggers=2 plus event-Attack binding; parent approval/validation required.' if ordinal==173 else None),'buyAndActivationCostsPreserved':True,'pricingNote':'The ordinary-card price list does not establish ultimate value. Existing acquisition and 100-Momentum activation costs are retained pending trials.','artChangeRequested':False,'parentValidationPlan':plan,'testedFun':False,'testedBalance':False,'parentIntegrationOnly':True})
save('batch-04-proposals.json',{'reviewer':'B','sourceRevision':REV,'proposals':proposals,'status':'Unintegrated data; generic parameter/host support must be parent-validated. No source mutations.'})

fighter=models[163]
save('batch-04-locked-questions.json',{'reviewer':'B','sourceRevision':REV,'questions':[{'questionId':'B-CHR036-LOCKED-READINESS','catalogId':fighter['sourceCatalogId'],'name':fighter['name'],'retainedModelUnchanged':fighter,'mechanicalChangesProposed':False,'problem':'Before Green, the exhaust-then-ready action has no clear beneficial current item interaction. All 144 current Weapon/Armor/Gear rules lack exhaust/ready abilities; passives, wear and limits do not reset. Green filtering remains functional.','parentAction':'Confirm any native ready-event benefit and eligibility; preserve the fighter pending an owner-approved legacy migration. Do not create a per-item or per-card exception.','testedRuntime':False,'testedFun':False,'testedBalance':False}]})

attacks=[m for m in models if m['type']=='Attack'];ordinary=[m for m in models if m['type'] in {'Attack','Defense','Kata','Weapon','Armor','Gear','Consumable','Reaction Item'}]
repeat_hits=[m['sourceCatalogId'] for m in attacks if re.search(r'repeat|multi.strike|second strike|two strikes|extra strike',json.dumps({k:m.get(k) for k in ['rules','abilities','effectProgram','tags']}),re.I)]
ready_hits=[m['sourceCatalogId'] for m in ordinary if re.search(r'exhaust|ready',m['rules'],re.I)]
assert len(attacks)==87 and not repeat_hits and len(ordinary)==444 and not ready_hits
save('batch-04-dependency-evidence.json',{'revision':REV,'purpose':'Source dependency checks, not semantic verdicts on unreviewed records.','ordinaryAttacks':87,'ordinaryPrintedRepeatCandidates':repeat_hits,'ordinaryPlayableRecords':444,'ordinaryRulesWithExhaustOrReady':ready_hits,'ultimate005Gate':'Two equipped items including an exhausted readyable target; own exhausting ultimates share one slot/cycle, and normal Initiate readies items before Yell.','ultimate004Gate':'Requires printed bounded repeats. CMB030-granted repeats do not change printed rules or enable simultaneous activation.','snapshotUnchanged':True})

policy=models[169]['comboMode'];policysha=hashlib.sha256(json.dumps(policy,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode('utf-8')).hexdigest()
save('combo-mode-source-context.json',{'revision':REV,'sourceCatalogId':'DDB-CMB-CORE-001','sourcePolicySha256':policysha,'all59PoliciesIdentical':all(m.get('comboMode')==policy for m in models if m['type']=='Learned Combo'),'rawSourcePolicy':policy,'reviewScope':'Design judgments use the embedded ultimate policy: three public offers, one personal equipped slot, no sequence, 100 Momentum, shared controller-cycle action. Source program coverage is reported separately.','crossSourceQuestions':[{'topic':'Rulebook publication','evidence':'content__rules.json teaches face-down Combo attempts, maximum two learned and ordered sequences; embedded comboMode explicitly replaces these for current designs.','parentAction':'Reconcile player-facing rules and the authoritative executor to the active ultimate policy before publication; no ordinary-card or fighter rewrite is implied.'},{'topic':'Durability','evidence':'comboMode and some runtime notes describe hidden wear unconditionally, while current card-writing guide R45/R46 makes it an optional house rule off by default.','proposedSharedPolicyText':'The ultimate slot never wears. Actual participating Weapons and Armor follow the active edition/house-rule setting: permanent by default; hidden initial-100 quality wear only while the Durability house rule is on. Final use, contribution deduplication and no-reset rules apply when wear is enabled. Gear never wears.','parentAction':'Apply a shared policy/host correction after confirming guide precedence, rather than per-card wear code.'},{'topic':'Retained fighter adapters','evidence':'The policy references external compatibility rulings for Librarian Lin, Coupon Carl and Ronin Reroll without spelling out the full procedures in this input set.','parentAction':'Confirm native adapters against the public-three-offer/one-slot policy while preserving fighter abilities.'},{'topic':'Contract reference','evidence':'Later Combo runtime notes reference comboProgramContract, but that field is absent in the inspected record; comboMode, effectProgram and resolutionSteps are present.','parentAction':'Fix the shared reference or include the actual contract in exports; never infer execution from a nativeEffect name.'}],'testedFun':False,'testedBalance':False,'metadataInventoryOnlyForUnreviewedCombos':True})

# Narrow context corrections to two earlier fighter comments; no verdict or ability changes.
path=OUT/'batch-03-notes-part2.json';notes=json.loads(path.read_text(encoding='utf-8'));amend=[]
for n in notes:
 if n['n']==134:
  before=n['clarity'];n['clarity']='The minimum-four clause, other discounts and any Combo-market eligibility use the retained native/external adapter rulings. A discount does not create Focus.';amend.append({'ordinal':134,'oldClarity':before,'newClarity':n['clarity']})
 if n['n']==149:
  before=n['clarity'];n['clarity']='No free learning or extra ultimate slot is granted. Use the embedded Combo-mode acquisition adapter rather than the older rulebook\'s two-known sequence system.';n['watch']='Preserve the fighter; parent must confirm its additional-reveal adapter for the current three-public-offer/one-slot market, including optional house-rule interaction.';amend.append({'ordinal':149,'oldClarity':before,'newClarity':n['clarity']})
save('batch-03-notes-part2.json',notes)
save('source-context-amendments.json',{'basis':'Reading the complete embedded Combo policy later in the same independent first pass; no restart and no other reviewer findings used.','amendments':amend,'verdictChanges':False,'fighterAbilityChanges':False})
print(json.dumps({'proposals':len(proposals),'lockedQuestions':1,'dependencyChecks':True,'sharedPolicyContextSaved':True}))
