"""Persist actual per-image visual decisions for this later queue only."""
import hashlib
import json
from datetime import datetime,timezone
from pathlib import Path

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[3]
OBSERVED={
(42,3):('pass',[
 'The full navy bottle and tan cork are absent. One small standalone navy stopper lies sideways with its end pressing the single crease in the hollow ivory sleeve; cup, single orange paper flame and plum paperweight retain their established material/identity.',
 'Both individually opened actual light/dark composites show consistent angular paper/felt rendering, clear isolation and generous complete framing. Sleeve is empty cardboard, not a limb; no unrelated props, checker residue, ghost cloud, stage or writing.'
]),
(54,2):('hold',[
 'Towel, staple/sleeve, blank fan, deck and two lifting cards retain tactile ivory/slate/navy/brass material, and both actual composites have complete framing and clean isolation.',
 'The towel has become a new anthropomorphic character: large eyes/brows/mouth, sweat-face details, two cuffed teal arms and glove hands performing the actions. These substantial invented anatomical/character additions change the props-only illustration, rather than being a minor variation in prop staging.',
 'Hold for removal of the new face, arms and glove hands while preserving the towel folds/corners doing the staple and fan/card actions. No genuine transparency or impossible-wrist claim is being made; the blocker is the unrequested character and appendages.'
]),
(55,2):('pass',[
 'One rust felt sweatband rings a blank training pad; its ivory seam visibly catches the pad fold and one clean blank card peeks out from the opposite side. No limb wears the band.',
 'Both actual composites show restrained tactile paper/felt construction, fully framed ring/pad/card boundaries and clear outer transparency without cloud, checkerboard, stage, writing or significant unintended props/characters.'
]),
(56,2):('pass',[
 'One open squat rust balm tin sits with three distinct folded-paper applicators: one at a crease, one over a blue paper spill and one lifting a bounded clear sleeve. Only the sleeve applicator carries visible balm.',
 'All tools have constructed paper handles and no human anatomy. Both actual composites preserve full tool/lid/sheet/spill framing and muted tactile material, with clear outer space and only local prop/contact shadows; no broad ghost backdrop, checkerboard, writing or unrelated reference furniture.'
]),
(57,2):('pass',[
 'Exactly four geometric paper vitamin tablets occupy the four-part ivory tray. Nearby are the explicitly requested folded-paper fist, blank meditation fan and tied supply parcel, with one blank replacement card under the tray.',
 'Fist is a flat faceted paper cue with no flesh/attached arm, not a human actor. Both actual composites show clear outer transparency, complete tray/fan/parcel/fist/card framing and consistent muted cardstock/felt texture, without haze, checkerboard, stage or unrelated props.'
]),
(58,2):('hold',[
 'Ice pop, opened manila wrapper, bent binder-clip hinge, tiny paper puddle and compact repair mat are all legible and completely framed. Both actual composites show clear isolation and otherwise consistent paper/felt material.',
 'Two unrequested cartoon faces have been added: a large eye/brow/smile face on the ice pop and closed arched eyes with an open smiling mouth on the binder clip. This turns the two tool/food props into a new character pair and introduces a substantial facial-style/cast change.',
 'Hold for removal of those added facial features while preserving the actual ice pop, bent clip, wrapper, puddle, mat, placement and material shading. No text, anatomy or transparency failure is otherwise observed.'
]),
(59,2):('pass',[
 'One pale-blue layered-paper balloon bursts into bounded paper splash shapes over one flattened orange burn curl on the ivory practice pad; one blank card rides the splash while a second orange curl remains upright.',
 'The pad is the requested physical support, and the splash/drops are constructed paper rather than a cloudy alpha backdrop. Both actual composites retain complete balloon knot, droplets/card/pad/curl boundaries, muted tactile rendering and clear outer isolation, with no extra cast, writing or reference props.'
]),
}

def main():
 validated=[]
 for group in ['con042-v3-recheck','con054-059']:
  snap=json.loads((OUT/f'{group}-snapshot.json').read_text())
  rows=[];pending=[]
  for src in snap['cards']:
   if 'rawSha256' not in src:
    pending.append(src);continue
   key=(int(src['catalogId'].split('-')[-1]),src['version'])
   if key not in OBSERVED:
    pending.append(src);continue
   result,findings=OBSERVED[key]
   digest=hashlib.sha256((ROOT/src['file']).read_bytes()).hexdigest()
   assert digest==src['rawSha256']
   assert all((ROOT/p).exists() for p in src['proofs'].values())
   row={'catalogId':src['catalogId'],'name':src['name'],'file':src['file'],'filename':src['filename'],'version':src['version'],
    'rawSha256':digest,'result':result,'visuallyInspected':True,'inspectedAt':datetime.now(timezone.utc).isoformat(),
    'inspectionBasis':'Opened this individual actual light/dark composite pair; compared visible rendering to approved material/cast references. Sidecar supplies intended context only, never approval. Harmless narrative/staging differences are not blockers.',
    'findings':findings,'checks':{'materialRendering':'pass','transparentIsolation':'pass','fullFraming':'pass',
     'significantUnintendedPropsOrCharacters':'hold-new-anthropomorphic-character' if key==(54,2) else 'hold-new-cartoon-face-pair' if key==(58,2) else 'pass',
     'humanIdentityAndAnatomy':'hold-unrequested-arms-and-glove-hands; no impossible-anatomy finding' if key==(54,2) else 'no human cast or flesh limbs; constructed paper fist where explicitly requested'},
    'proofs':src['proofs'],'technicalEvidence':src['technical']}
   if key==(42,3): row['supersedesHeldRawVersion']=2
   rows.append(row)
   validated.append({'catalogId':row['catalogId'],'filename':row['filename'],'version':row['version'],'rawSha256':digest,'result':result,'rawStillMatchesProof':True,'proofPathsExist':True})
  report={'reviewer':'independent visual reviewer02','batch':group,'updatedAt':datetime.now(timezone.utc).isoformat(),'reviewComplete':not pending,
   'scope':'Art only; separate later-queue report. All writes confined to reviews/new-cards-02/. Prior reports, global metadata/ledgers, raw images, sidecars, card JSON, mechanics and Git untouched.',
   'rendererMethod':snap['rendererMethod'],'summary':{'reviewed':len(rows),'pass':sum(r['result']=='pass' for r in rows),'hold':sum(r['result']=='hold' for r in rows),'pending':len(pending)},
   'references':'Same approved material/cast references actually opened for the prior batches; see selection-snapshot.json and con050-053-dummy-reference.json. No old-library re-audit.',
   'results':rows,'pending':pending,'blockers':[{'catalogId':r['catalogId'],'version':r['version'],'rawSha256':r['rawSha256'],'reason':r['findings'][1]} for r in rows if r['result']=='hold']}
  (OUT/f'{group}-results.json').write_text(json.dumps(report,indent=2)+'\n')
  print(json.dumps({'report':f'{group}-results.json','summary':report['summary'],'holds':[r['catalogId'] for r in rows if r['result']=='hold']}))
 (OUT/'con054-059-and-con042v3-validation.json').write_text(json.dumps({'validatedAt':datetime.now(timezone.utc).isoformat(),'cards':validated,'allSevenRawHashesAndProofPathsVerified':len(validated)==7},indent=2)+'\n')

if __name__=='__main__': main()
