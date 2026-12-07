"""Record six actual visual reviews without modifying earlier reports or assets."""
import hashlib
import json
from datetime import datetime,timezone
from pathlib import Path

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[3]
NOTES={
(20,3):[
 'Native light/dark edge details show a clean upper-left cookie silhouette and tips, with no visible diffuse pale fringe/halo beyond the cut-paper edge. Full composites also show clear space around the long slip and deck, without checkerboard residue or ghost cloud.',
 'Angular cookie, exactly one long blank ivory slip, and one ivory deck capped by two slate cards retain the established composition and muted tactile paper material. All object boundaries remain fully inside the frame; no extra props or cast.'
],
(26,3):[
 'The unrelated left organizer, rust folder, support risers and loose sheets are absent. The retained group contains only the charcoal cup on its small manila tray, one circular dark paper stain, one narrow ivory paper steam ribbon, the ivory/rust fan and one empty navy discard basket.',
 'Group is recentered with complete fan/tray edges and consistent angular cardstock/felt material. Both actual composites show clear outer isolation without haze, checkerboard, floor stage or new props. Previous prop-contamination blocker is resolved.'
],
(50,2):[
 'One continuous old wooden-paper cutter handle has a visible crack bridged by four overlapping ivory wrap turns. A gray rectangular form props it above a compact navy repair pad; no duplicate handle or full filing/cutter assembly appears.',
 'The repaired item retains dry paper grain, worn edges and physical overlap/contact shadows. Both actual composites show full handle/pad/form boundaries, clean outer transparency and no haze, checkerboard, unrelated reference props or human anatomy.'
],
(51,2):[
 'Target identity matches the separately opened paper-dummy master: round dark punched-paper eyes, narrow bent red paper-strip mouth, layered square paper head, manila accordion torso with brass clips, one post and small navy square base. One deliberate diagonal crease crosses the middle; no arched eyes, open smile or human limbs.',
 'Beside the target, the padded practice-mitt prop, blank shield-shaped paper form and meditation fan sit with the small blank deck. These remain constructed equipment/paper cues with no flesh or detached anatomical arm. Both composites preserve muted tactile material, full framing and clear isolation without ghost cloud, checkerboard or unrelated organizer/ruler.'
],
(52,2):[
 'Exactly three folded slate-teal leaves sit in one rust paper pan; one thin orange physical ribbon joins the rust curl above a separate blank manila pad. An ivory padded practice mitt beside the handle has a plainly empty cuff.',
 'All curls are bounded paper, and the mitt is hollow equipment rather than a flesh fist or arm. Both actual composites show crisp cut layers, restrained paper/felt material, complete tips/handles/pad/mitt framing and clear outer transparency without haze, stage, text or unrelated props.'
],
(53,2):[
 'One translucent slate-teal bottle pours one continuous arcing ivory paper stream toward an unmistakably hollow ivory practice mitt; one open empty rust envelope and one blank rectangular card complete the requested grouping.',
 'Stream, nozzle and mitt relationship are physically legible; no human hand/arm or extra folder/tray/ruler appears. Both actual composites preserve complete bottle/envelope/card/mitt edges, tactile angular material and clear isolation without cloud, checkerboard, floor stage or writing.'
],
}

def main():
 validation=[]
 for group in ['correction-v3','con050-053']:
  snapshot=json.loads((OUT/f'{group}-snapshot.json').read_text())
  rows=[]
  for src in snapshot['cards']:
   key=(int(src['catalogId'].split('-')[-1]),src['version'])
   assert key in NOTES
   digest=hashlib.sha256((ROOT/src['file']).read_bytes()).hexdigest()
   assert digest==src['rawSha256']
   proofs=dict(src['proofs'])
   if key==(20,3):
    for theme in ['light','dark']:
     proofs['nativeEdgeDetail'+theme.title()]=(OUT/'proofs-corrections-and-con050-053'/f'DDB-CON-CORE-020-v3-edge-detail-{theme}.png').relative_to(ROOT).as_posix()
   assert all((ROOT/p).exists() for p in proofs.values())
   row={'catalogId':src['catalogId'],'name':src['name'],'file':src['file'],'filename':src['filename'],'version':src['version'],
    'rawSha256':digest,'result':'pass','visuallyInspected':True,'inspectedAt':datetime.now(timezone.utc).isoformat(),
    'inspectionBasis':'Opened each individual actual light/dark alpha-composite pair. Both native cookie-edge details also opened for CON020v3; paper-dummy master light/dark pair opened for CON051. No approval inferred from sidecar metadata.',
    'findings':NOTES[key],'proofs':proofs,'technicalEvidence':src['technical'],
    'checks':{'materialStyle':'pass','transparentIsolation':'pass','fullFraming':'pass','significantUnintendedProps':'pass',
     'humanAdultIdentityWhiteAndIrisEyesAnatomy':'not-applicable: no human actor or flesh limbs; hollow paper equipment where present',
     'paperDummyIdentity':'pass: round punched eyes and bent red strip mouth' if key==(51,2) else 'not-applicable'}}
   if key[1]==3:
    row['supersedesHeldRawVersion']=2
   rows.append(row)
   validation.append({'catalogId':row['catalogId'],'filename':row['filename'],'version':row['version'],'rawSha256':digest,'result':'pass','rawStillMatchesProof':True,'proofPathsExist':True})
  report={'reviewer':'independent visual reviewer02','batch':group,'updatedAt':datetime.now(timezone.utc).isoformat(),'reviewComplete':True,
   'scope':'Art only; separate new report. All writes confined to reviews/new-cards-02/. Previous reports, global metadata/ledgers, raw images, sidecars, card JSON, mechanics and Git untouched.',
   'rendererMethod':snapshot['rendererMethod'],'summary':{'reviewed':len(rows),'pass':len(rows),'hold':0,'pending':0},
   'references':'Previously opened six approved references documented in selection-snapshot.json; additionally con050-053-dummy-reference.json for the actually opened dummy master.',
   'results':rows,'blockers':[]}
  (OUT/f'{group}-results.json').write_text(json.dumps(report,indent=2)+'\n')
  print(json.dumps({'report':f'{group}-results.json','summary':report['summary'],'raws':[{'filename':r['filename'],'rawSha256':r['rawSha256']} for r in rows]}))
 (OUT/'corrections-and-con050-053-validation.json').write_text(json.dumps({'validatedAt':datetime.now(timezone.utc).isoformat(),'cards':validation,'allSixRawHashesAndProofPathsVerified':True},indent=2)+'\n')

if __name__=='__main__': main()
