"""Persist independently observed notes; never infer visual approval from files."""
import hashlib
import json
from datetime import datetime,timezone
from pathlib import Path

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[3]
OBSERVED={
30:('pass',[
 'Clear folded sleeve contains one blank manila voucher, brass clip and one blank ivory receipt; its loose end visibly bends around the requested small empty teal tray.',
 'Angular cut paper, restrained felt and local depth match the approved material reference. Light/dark composites show complete sleeve/tray/receipt framing, genuine clear outer space and no haze, checkerboard, unrelated organizer, writing or cast.'
]),
31:('pass',[
 'One blank ivory pep-talk card is enclosed by a glossy folded clear sleeve; one navy stamp rests face-down beside it and one clean blank card slides out underneath.',
 'Gloss belongs to the explicitly requested laminate while the stamp/cards retain tactile paper planes. Both composites isolate the complete composition without ghost cloud, checkerboard, floor stage or unrelated reference props.'
]),
32:('pass',[
 'One depleted teal pouch is propped by two gray folded-paper wrappers, visibly fist-shaped and shield-shaped; exactly two brass drops descend toward the little fare dish beside one rust envelope.',
 'Fist is a faceted paper symbol rather than a detached human hand. Both composites show consistent matte grain/cut edges, complete pouch/envelope/dish framing and clear negative space without haze, checkerboard or unrelated reference props.'
]),
33:('pass',[
 'One faceted ivory dumpling with a crimped seam is visibly fastened by one brass staple; it sits against an openly displayed blank folded card with a shield-like low point.',
 'Paper layers, subdued teal/ivory/brass and contact shadows match the reference. Both composites preserve full staple/dumpling/card boundaries and clean outer transparency, without backdrop, reference furniture, writing or cast.'
]),
34:('pass',[
 'Navy packet contains uniform paper hexagon snacks behind a compact folded teal shell; one brass token sits protected inside and one blank ivory expense slip is pinched by a rust binder clip.',
 'All props remain distinct and physically coherent. Both composites show muted tactile material, complete packet/clip/nut boundaries, clear outer transparency and no unrelated organizer/ruler/glove, writing or cast.'
]),
35:('pass',[
 'Ivory ointment tube visibly extrudes one translucent folded ribbon under the lifting clear laminate; exactly three navy shell tabs lie beside an intact manila folder.',
 'The translucent planes belong to the bounded sleeve/ribbon rather than background haze. Both composites show complete folder/sleeve tip/tube/tabs, dry material grain and clear isolation, with no unrelated reference tray/ruler/glove or cast.'
]),
36:('pass',[
 'One ivory paper capsule sits beside a deck topped by a padded rust paper-fist card; exactly three teal cushions stack in front. The fist has obviously constructed block digits and no flesh or attached human arm.',
 'Cushions preserve angular folded corners and muted paper/felt material. Both composites retain complete capsule/deck/cushion framing and clean isolation, with no ghost cloud, checkerboard, stage or unrelated reference props.'
]),
37:('pass',[
 'One stiff charcoal jerky strip protrudes from one torn manila wrapper, with exactly two heavy black paper droplets attached; one small ivory practice mitten lies separately with a visibly empty cuff.',
 'The mitten is the requested constructed serving prop, not a detached human hand. Both composites preserve full wrapper serrations, strip tip, droplets and mitten, with dry paper texture and clear isolation without haze, checkerboard, writing, stage or imported reference props.'
]),
38:('pass',[
 'One open navy noodle carton contains ivory paper noodle loops; exactly two long rust-orange physical steam ribbons curl into the small opposing tray and one shorter ribbon connects the ivory napkin to the outgoing stream.',
 'Steam is bounded paper rather than diffuse smoke. Both composites show continuous ribbons, complete carton flaps/napkin/tray edges and clear outer transparency, with tactile angular material and no unrelated reference furniture, writing or cast.'
]),
39:('hold',[
 'Rust shaker is wedged between two distinct blank paper-fist cards; exactly two clean ivory cards overflow the open top and one small navy approval clip hangs crookedly on the overfilled pocket. Tactile paper/felt style and clear isolation otherwise match.',
 'Actual full light/dark composites and native top/bottom detail show the raised lid apex against the top edge and the bottle base against the bottom edge, with essentially no transparent breathing room. This fails the approved complete-framing/clear-margin requirement even though the main shapes remain recognizable.',
 'Hold for the same composition recentered with usable transparent margins on all sides; preserve shaker, two appointment-fist cards, two overflow cards and crooked clip. No human anatomy or cloud/checkerboard defect is involved.'
]),
40:('pass',[
 'Small navy espresso cup and saucer support one tall sculpted ivory crema spiral; one blank card rides the saucer and another peeks from the rust envelope, with one charcoal paper drop on the napkin.',
 'All components retain folded cardstock/felt construction; the spiral is a physical object rather than smoke. Both composites show complete tips, napkin and envelope, clear transparent outer space and no writing, HUD, stage or inherited reference furniture. Narrow teal trim remains subordinate to the blank paper props.'
]),
41:('pass',[
 'One ivory tablet spans exactly three flattened dark folded droplets, while two intact descending folded droplets remain above. The shapes are physical papercraft with readable cut facets.',
 'Both composites show complete droplet tips and tablet boundaries, restrained navy/teal/rust/ivory material and clear isolation. Local overlap/contact shading does not form a cloudy backdrop; no extra furniture, writing or cast.'
]),
42:('hold',[
 'Rust cup, one orange folded flame, plum paperweight and hollow ivory practice sleeve are fully visible with appropriate angular paper/felt rendering and clear alpha isolation in both themes.',
 'A complete navy bottle with a tan cork is pressing into the sleeve. The brief and production prompt request one navy cork pressing the crease; the generated full bottle is a substantial additional prop and changes the intended silhouette.',
 'Hold for a reference-preserving correction replacing the complete corked bottle with the single requested navy cork, retaining the cup/flame/plum and empty sleeve. No human limb or transparency defect is implicated.'
]),
43:('pass',[
 'One slate pocket pouch turns its ivory lining outward and spills charcoal paper toner grains over a rust courier envelope flap; one bounded ivory curl forms the protection bubble shape.',
 'No wearer, hand or body part is present. Both composites preserve full pouch/envelope/curl framing, crisp facets, tactile shadows and clean transparent outer space, with no ghost cloud, checkerboard, stage or imported reference props.'
]),
44:('pass',[
 'One navy pocket thermos releases exactly two thick brass paper curls toward a blank ivory meditation fan; one rust cap lies separately with a smooth blank approval slip emerging.',
 'The curls are bounded paper rather than smoke. Both composites show consistent angular paper/felt geometry, complete fan/cap/slip edges and clear negative space; no human cast, writing, backdrop or unrelated filing props.'
]),
45:('pass',[
 'One narrow charcoal ribbon visibly loops around a single battered blank folder-shield and into the tiny navy printer, which releases one long blank ivory receipt. Exactly one deliberate edge notch is visible on the shield.',
 'Printer/ribbon/receipt relationships remain continuous, with restrained tactile material. Both composites preserve complete receipt curl, ribbon and shield framing and clear isolation; no printed text, glyph controls, unrelated furniture or cast.'
]),
46:('pass',[
 'One floppy ivory paper/felt chicken lies across a brass stapler, its rust beak pressing the top toward the low edge of the blank navy pad. One loose old staple is visible nearby.',
 'The chicken is the requested comic prop with constructed paper eyes/beak and attached folded legs, not a new human actor. Both composites show complete feet, comb, pad and staple, consistent dry material and clear isolation without background haze, stage, writing or unrelated reference props.'
]),
47:('pass',[
 'One dark teal seaweed-paper strip peels a sharp ivory seam off a clearly hollow manila practice sleeve; a second ivory band remains on the sleeve and exactly two chunky brass tokens descend into the small rust dish.',
 'No actual limb appears inside the sleeve. Both composites preserve full sleeve mouth, strip/dish/token boundaries and appropriate matte papercraft depth with clear outer transparency and no ghost cloud, checkerboard, stage or unrelated props.'
]),
48:('pass',[
 'Blank ivory fan sits on a compact navy felt cushion; two brass tokens sit beside it. One crumpled gray sheet is visible in the small bin and one blank folded card lifts from the separate rust discard tray.',
 'The bin lid is slightly ajar to reveal the retired sheet, a minor nonblocking staging difference from the closed-bin wording; no extra object is introduced. Both composites show complete fan/cushion/bin/tray framing, muted tactile material and clear isolation without haze, checkerboard or unrelated reference props. No human cast is present.'
]),
49:('pass',[
 'One navy paper capsule splits at its rust seam on a discarded gray sheet. One dense ivory felt cloud overlaps the first of exactly three separate faceted practice-fist props, leaving the other two visible.',
 'The cloud is the explicitly requested sharply bounded felt object, not transparency haze; all fists have block-paper digits rather than skin/anatomical limbs. Both composites preserve complete capsule/cloud/fist/sheet framing, matte material and clear outer isolation without an added stage, writing or unrelated props.'
]),
}

if __name__=='__main__':
 snap=json.loads((OUT/'con030-049-snapshot.json').read_text())
 sources={x['catalogId']:x for x in snap['cards']}
 target=OUT/'con030-049-findings.json'
 notes=json.loads(target.read_text()) if target.exists() else {}
 for n,(result,findings) in OBSERVED.items():
  cid=f'DDB-CON-CORE-{n:03}'
  src=sources[cid]
  assert hashlib.sha256((ROOT/src['file']).read_bytes()).hexdigest()==src['rawSha256']
  if cid in notes:
   assert notes[cid]['rawSha256']==src['rawSha256'],f'Observed version changed: {cid}'
   continue
  notes[cid]={'version':2,'rawSha256':src['rawSha256'],'result':result,
   'inspectedAt':datetime.now(timezone.utc).isoformat(),'findings':findings,
   'checks':{'materialStyle':'pass','transparentIsolation':'pass','fullFraming':'hold-top-and-bottom-frame-contact' if n==39 else 'pass',
    'intendedPropsAndUnrelatedReferences':'hold-full-bottle-instead-of-cork' if n==42 else 'pass',
    'actorIdentityAdultProportionsWhiteAndIrisEyes':'not-applicable: prop-only scene, no human cast',
    'humanLimbWristThumbFingerAnatomy':'not-applicable: no human limbs; explicitly requested paper fists/chicken treated as constructed props'},
   **({'blocker':findings[1]} if result=='hold' else {})}
 target.write_text(json.dumps(notes,indent=2)+'\n')
 print(json.dumps({'savedIndependentFindings':len(notes)}))
