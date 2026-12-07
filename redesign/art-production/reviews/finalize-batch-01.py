"""Persist manually observed findings; never writes production assets or approvals."""
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[2]

# These are individual visual observations, not rules or metadata-based verdicts.
# Fields: anatomy, style, actual alpha composite, framing.
NOTES = {
 'DDB-DEQ-CORE-025': [
  'Bob has two connected arms. Raised palm has four fingers and a correctly sided thumb; other hand credibly grips loose cuff. Adult face, hair and white/iris eyes retain Bob identity.',
  'Rust folded gi, navy loose cuff, ivory hoodie and restrained frown fit Bob master and ATK007v3 paper depth.',
  'Light/dark backgrounds remain clean between legs, sleeve and body; shadows stay at folds and overlaps.',
  'Hair, raised fingertips, loose cuff and both shoes are complete; compact full-body framing.'],
 'DDB-DEQ-CORE-026': [
  'Two intentionally anonymous paper forearms cross and end in card-holding hands. Angular finger groups and thumbs form credible opposing grips; no flesh or disconnected wrist.',
  'Rust bracers, ivory paper hands and gold buckles use layered cut geometry consistent with anonymous-form material.',
  'Clean light/dark gaps around crossed cuffs and floating rust strips; no cloudy field.',
  'Card, both cuffs and all bracer edges fit in frame; arm ends are deliberate illustration crops.'],
 'DDB-DEQ-CORE-027': [
  'Bob retains adult master identity and iris-white eyes. Upper hand pinches lid edge; lower palm braces sleeve. Both forearms meet hands naturally; occluded digits remain plausible.',
  'Angular rust gi and navy trousers retain local paper shadows; teal lid and manila sleeve share established tactile rendering.',
  'Light/dark composites are clear around Bob and separate tray; no haze or false floor.',
  'Complete Bob, lid and tray; tray holds three rectangular cards rather than literal hands.'],
 'DDB-DEQ-CORE-028': [
  'Alice retains adult face, skin, hair and iris-white eyes. Zoomed card pinch has thumb/index opposition and three curled fingers. Other wrist connects smoothly to a palm resting on mouthguard; hidden thumb is plausible.',
  'Layered ivory/slate-teal gi and felt hair match Alice master; restrained smile and deep cuff shadows avoid toy drift.',
  'Light/dark gaps under sleeves and around mouthguard are clean; no halo or broad background.',
  'Deliberate waist-up crop; hair, both hands, card, mouthguard and deck are intact.'],
 'DDB-DEQ-CORE-029': [
  'Single intentional anonymous paper presentation forearm ends in a connected angular pinch. No flesh hand or impossible human connection is implied.',
  'Three ivory/teal entry frames, brass rope posts and paper card use muted cardstock geometry and local recess shadows.',
  'Open tall/small arch apertures visibly reveal both backgrounds. Central teal panel is physical material, not haze.',
  'All three entry frames, rope, posts and presentation cuff are complete.'],
 'DDB-DEQ-CORE-031': [
  'Anonymous master retains blank oval head, two connected arms/legs and deliberate paper mitten hands; adult-length limbs remain intact.',
  'Quilted angular ivory pads and slate-teal trim extend approved form rather than introducing a human/doll face.',
  'Clear light/dark silhouette, including inside open cuff and between legs; no backdrop.',
  'Complete head, raised mitten, feet and small ink tray within margins.'],
 'DDB-DEQ-CORE-032': [
  'Bob retains adult scale and master features. Zoomed palm-up gesture shows foreshortened fingers and thumb attached to one continuous forearm; shield grip has four curled digits, with remaining grip hidden behind shield.',
  'Folded rust gi, muted navy shield and manila folded sheet retain tactile angular depth and restrained expression.',
  'Clean actual light/dark composites around palm, trophy and legs; no cloud or stage.',
  'Trophy, open hand, full shield and shoes are entirely visible.'],
 'DDB-DEQ-CORE-033': [
  'Alice identity and adult proportions preserved. Close view confirms right-side card pinch has opposed thumb/index and connected aligned wrist. Other hand lifts flap from attached forearm; no stray digit.',
  'Book cover, worn paper edges, restrained brass fittings and folded gi share approved material; telephone and kick pictograms are object details, not new face construction.',
  'Corrected v3 has no visible black backdrop remnants on actual ivory/dark composites; negative spaces remain clear.',
  'Portrait raw is intentionally contained in landscape proof; hair, book, fingertips, card stack and feet are complete.'],
 'DDB-DEQ-CORE-034': [
  'Anonymous form has two connected arms and plausible paper handle grip. Free hand remains master-style mitten. Dummy retains round punched eyes and bent rust mouth strip.',
  'Teal restrained-felt noodle, ivory ribbon, angular form and manila accordion dummy use established paper depth.',
  'Corrected v3 composites have clear air between ribbon, noodle and dummy; no dark cloudy backdrop or false floor.',
  'Whole ribbon curve, noodle ends, form feet and functional dummy stand fit canvas.'],
 'DDB-DEQ-CORE-035': [
  'Alice and Bob retain master skin, hair, adult scale and white/iris eyes. Alice has two connected guard hands; Bob has two credible edge grips around form.',
  'Teal reflective paper vest, rust/ivory gi layers and single physical plane preserve muted material language.',
  'Corrected v4 shows clean light/dark spaces around both bodies and curled plane trail; no gray background.',
  'One paper airplane, both complete actors and form; no duplicate second plane.'],
 'DDB-DEQ-CORE-036': [
  'Anonymous lower-body study has two continuous knee/shin/ankle chains. Bent and planted feet read naturally; no human hands are involved.',
  'Faceted teal/ivory guards, folded legs and rust motion strip retain cut-cardstock construction.',
  'Clean actual light/dark gaps around straps, feet and motion strip; no floor.',
  'Intentional upper-thigh crop for equipment close-up; guards, boots and loose fastening tab are whole.'],
 'DDB-DEQ-CORE-037': [
  'Bowed anonymous form retains blank face and two connected forearms ending in master-style mittens on tray; no new cartoon eyes on form.',
  'Angular folded figure, physical tray and ink portrait in navy/brass frame fit tactile paper style.',
  'Background under tray and around frame is clear on both themes; local frame/tray shading stays on objects.',
  'Whole figure, tray legs, portrait and easel support remain within native canvas.'],
 'DDB-DEQ-CORE-038': [
  'Props only; two empty shin guards contain no flesh or disembodied legs.',
  'Layered ivory plates, teal polygon rims, navy straps and small tray match accepted prop material.',
  'Both backgrounds show clean surrounding air. Small dark shading stays immediately beside guards/tray as local contact shadows, not a broad floor or cloud.',
  'Both guards, blue card, tray and folded-corner sheet have complete edges.'],
 'DDB-DEQ-CORE-039': [
  'Two empty headguards; no human head or accidental face inside apertures.',
  'Rust and slate-teal layered pads with ivory trim remain tactile rather than shiny toy/plastic.',
  'Face apertures and space under connecting strip reveal both backgrounds cleanly; no haze.',
  'Corrected v3 preserves complete outer curves, tabs and chin straps with substantial clear margins.'],
 'DDB-DEQ-CORE-040': [
  'Anonymous form has two attached arms, one mitten holding card, and two connected legs. Mechanical spring glove is equipment. Dummy round eyes and bent red strip match master.',
  'Ivory angular form and manila accordion dummy retain established paper depth and muted palette.',
  'Clear light/dark air through spring and around figures. Dummy and spring supports are functional objects, not a decorative platform.',
  'Complete dummy sheets, glove, spring, form feet and disposal sleeve.'],
 'DDB-DEQ-CORE-041': [
  'Empty hogu only; no implied human limbs requiring anatomy repair.',
  'Faceted ivory borders, teal paper padding and tied rust straps fit restrained material geometry.',
  'Open strap loops reveal both backgrounds; dark inner edges belong to physical rear lining, not a cloudy backdrop.',
  'Complete shoulder loops, side ties and bottom hem; no cut equipment edge.'],
 'DDB-DEQ-CORE-042': [
  'Empty binder cuirass; no flesh, floating hand or accidental face.',
  'Navy angular covers, three brass rings, rust straps and ivory sheets match tactile cardstock/local overlap shadows.',
  'Clean silhouette and strap-loop openings on actual light/dark composites; no floor.',
  'All three rings, strap curves, tabs, protruding sheets and bottom cover corners are intact.'],
 'DDB-DEQ-CORE-043': [
  'Bob master identity, adult proportions and iris-white eyes persist. Two continuous forearms end in credible inward-facing handle grips; flying spring glove is a mechanical prop.',
  'Rust cone/gi, folded navy trousers and ivory board preserve angular paper depth and controlled expression.',
  'Light/dark spaces around cone, glove, arrow and legs stay clean; no haze.',
  'Full cone tip, glove, curved paper arrow and both shoes fit frame.'],
 'DDB-DEQ-CORE-044': [
  'Alice retains adult master identity and eyes. Visible hand credibly crumples paper; shield-bearing wrist/hand is mostly hidden behind lid and can remain hidden.',
  'Gray layered lid ridges and folded ivory/teal gi match muted tactile materials; expression remains restrained.',
  'Clean actual light/dark background around hair, shield and stance; no halo or floor.',
  'Full lid, paper wad, hair and both shoes remain intact.'],
 'DDB-DEQ-CORE-045': [
  'Alice keeps adult scale and white/iris eyes. Close view shows attached top-edge card pinch and a naturally aligned closed fist emerging from bracer. Hidden pinch thumb is plausible behind card; no reversed thumb or fused extra digit is visible.',
  'Folded gi, physical glove emblems and silver paper-laminate bracer retain approved paper depth and identity.',
  'Clean light/dark gaps at elbow/cuff and around displayed card; no broad halo.',
  'Whole card, bracer, head and shoes; raised wrist is mildly flexed for grip without a dislocated angle.'],
 'DDB-DEQ-CORE-046': [
  'Bob retains adult master identity. Zoom confirms upper card pinch attaches continuously to forearm; lower palm supports tray with visible thumb at near edge and other digits reasonably occluded.',
  'Rolled teal yoga-mat cape, rust gi and paper trays retain angular tactile materials and localized shadows.',
  'Light/dark air is clean between cape, legs and tray; no haze or floor.',
  'Cape roll, rust arrow, transferred rectangular card, both trays and shoes are complete.'],
 'DDB-DEQ-PPR-001': [
  'Anonymous form preserves blank face and connected limbs. One shield arm is naturally occluded; visible mitten rests on hip with intact wrist.',
  'Manila clipboard shield, navy border, brass clip and folded ivory form match approved geometry.',
  'Clean actual light/dark air around figure and shield; local slot shadow stays on shield.',
  'Entire form, shield clip, small card pocket and projecting paper return are intact.'],
 'DDB-DEQ-PPR-002': [
  'Prop only; no hand-like paper accident or face.',
  'Accordion ivory dividers, rust tabs, navy strap and teal shell preserve angular cardstock folds and local layer shadows.',
  'Clear actual light/dark silhouette; dark divider interiors are material recesses, not background haze.',
  'All divider tabs, crumpled side strip and open front pocket are complete.'],
 'DDB-DEQ-PPR-003': [
  'Bob retains adult face/eyes and scale. Visible hand pinches inserted card from attached forearm; supporting shield hand is plausibly hidden, with forearm still visible.',
  'Rust gi and navy/ivory buckler with physical checklist bands remain tactile and muted.',
  'Clean actual light/dark air through hanging curls and around stance; no cloud or floor.',
  'Complete buckler, card, two paper curls, head and shoes.'],
 'DDB-GEA-CORE-001': [
  'Props only; no human anatomy or accidental face.',
  'Navy angular binder clip, brass handles, carbon sheet and two matching blank ivory sheets retain tactile paper thickness.',
  'Handle apertures and exterior composite cleanly on both themes; local shadows remain between sheets.',
  'Complete handles and all sheet corners; current v3 has matching blanks.'],
 'DDB-GEA-CORE-002': [
  'Props only; punch is mechanical, with no fist or face.',
  'Rust belt, ivory clipped-corner card and brass punch preserve paper/felt texture and geometric edges.',
  'Open belt center, hanging hole and punch holes show clean light/dark background or physical punch recess; no cloud.',
  'Entire belt knot, tag, punch, disk and curled scrap remain inside frame.'],
 'DDB-GEA-CORE-003': [
  'Empty trolley with equipment; no human anatomy.',
  'Teal/navy layered trays, brass tool and rust handle are tactile and angular. Blue belt is a deliberate equipment accent, with matte fabric texture.',
  'Open trolley frame reveals both backgrounds; no broad platform, haze or false floor.',
  'Handle, belt ends, visible wheels and separate folder stack are complete.'],
 'DDB-GEA-CORE-004': [
  'Prop-only empty boot, spool and post; boot contains no limb.',
  'Ivory/teal boot and navy post use faceted paper edges; yellow paper tape has simple physical curve and restrained shadows.',
  'Clear light/dark air above/below tape and through boot opening; no haze or stage.',
  'Complete spool stand, uninterrupted tape, post and boot; margins are adequate.'],
 'DDB-GEA-CORE-005': [
  'Empty belt and mechanical meter; no wearer, hand or face.',
  'Teal trapezoid housing, rust face, brass pointer and ivory paper belt retain geometric cardstock language.',
  'Clean actual light/dark spaces around belt and outgoing sheet; shadows stay in meter/slot recesses.',
  'Full belt knot, pointer and two distinct paper slots/sheets; no clipped side attachment.'],
 'DDB-GEA-CORE-006': [
  'Props only. Current v3 stopwatch has a plain face and one pointer, without rejected cartoon eyes/mouth. Chair is empty.',
  'Faceted teal stopwatch, ivory dial and navy miniature chair match muted paper geometry.',
  'Clean actual light/dark air through hanging loop and chair supports; narrow track is an explicit physical prop, not a broad felt display stage.',
  'Complete loop, button, chair, wheels and track endpoints.'],
 'DDB-GEA-CORE-007': [
  'Prop-only box, trays and envelope; no accidental human face.',
  'Teal/navy angular box and three manila trays use thick paper edges and deep localized recess shadows.',
  'Clean actual light/dark exterior; dark slot/tray interiors are contained physical cavities.',
  'Whole crumpled input sheet, three trays and output envelope; no cropped corners.'],
 'DDB-GEA-CORE-008': [
  'Props only; whistle has no cartoon face or human hand.',
  'Rust faceted whistle, ivory folded sound strip and blank paper stack retain tactile cut geometry.',
  'Lanyard loop and gaps between flying sheets composite cleanly on light/dark; no background mist.',
  'Entire loop, connected accordion strip, three upper sheets and single lower tray sheet are visible.'],
 'DDB-GEA-CORE-009': [
  'Empty paper guard equipment; no flesh or detached limb.',
  'Ivory shield/shin-guard layers and navy fastening fit material references. Restrained green strip functions as named guard/safety prop detail.',
  'Clean light/dark silhouette; no cloud, floor or checker residue.',
  'Complete shield, plate edges, green strip and circular seal.'],
 'DDB-GEA-CORE-010': [
  'Props only; no human anatomy.',
  'Teal laminated sheet has tactile paper substrate and angular folded corners; localized clear laminate highlights are appropriate to this prop.',
  'Actual light/dark backgrounds remain clean around the whole sheet; highlights are on laminate, not atmospheric haze.',
  'Complete four corners, lifted flap, rust clip and revealed ivory layers.'],
 'DDB-GEA-CORE-011': [
  'Empty wrist strap; no missing hand or limb implied. Blank display is mechanical and faceless.',
  'Rust/ivory faceted counter, navy band, brass tag and paper envelope match muted tactile materials.',
  'Clean actual light/dark spaces through strap and around cord/tag; no broad haze.',
  'Full strap, counter corners, attached cord/disk and envelope.'],
 'DDB-GEA-CORE-012': [
  'Prop-only market model and empty trolley; no anatomy.',
  'Alternating ivory/teal file stands, rust folders and navy trolley use simple angular paper depth.',
  'Clean light/dark air under file stands and through trolley slats; no continuous decorative floor.',
  'Whole diagonal row, lower folded map, end stack and trolley; narrow but intact endpoint margins.'],
 'DDB-GEA-CORE-013': [
  'Empty faceted harness/frame with hanging pouch; no ghost torso, limbs or face.',
  'Teal folded lanyard, ivory blank badge/frame and rust/brass attachments fit established cardstock geometry.',
  'Lanyard loop and central frame aperture reveal both backgrounds cleanly; local base shading remains adjacent to frame.',
  'Complete badge, loop, harness, navy pouch and brass disk.'],
 'DDB-CON-CORE-002': [
  'Empty caster and folded banana peel; no human anatomy.',
  'Ivory/yellow peel, rust caster and small teal spill use tactile facets rather than photoreal fruit or plastic.',
  'Actual light/dark exterior remains transparent. Small shadows immediately beneath peel/caster are localized contact shadows, without a broad floor plane.',
  'Whole peel tips/stem, caster spindle and small physical spill patch.'],
 'DDB-CON-CORE-003': [
  'Hollow manila practice sleeve, not a flesh forearm; no hands or injury rendered.',
  'Paper sleeve, two ivory bandages and navy tin with curled strip use subdued tactile geometry.',
  'Clean light/dark exterior and gap between sleeve/tin; hollow opening is physical dark interior.',
  'Full sleeve opening, two slits/bandages, tin lid and curled dressing.'],
 'DDB-CON-CORE-004': [
  'Two empty glove props with visible hollow openings; no flesh hands or stray digits.',
  'Faceted ivory knuckle pads, teal cuffs and thin rust rims match cut-cardstock material; toner smudge stays on paper.',
  'Corrected v3 has clean actual light/dark background without copied filing trays, folder or ruler. Smudge is confined to physical sheet.',
  'Both glove silhouettes and single smudged sheet are whole.'],
 'DDB-CON-CORE-005': [
  'Prop-only bubble roll, support and collapsed bubble; no anatomy.',
  'Faceted ivory bubbles and folded gray paper support retain cut-paper treatment rather than glossy plastic spheres.',
  'Clean actual light/dark exterior and support gap; translucent-looking wrap is physical material, not a cloudy background.',
  'Whole roll, three visible inflated bubbles, support and separate flattened disk.'],
 'DDB-CON-CORE-006': [
  'Food prop only: central brown shape is a coffee bean in split mochi, without a human eye/face.',
  'Angular rust carton and gray folded wrapper with ivory faceted mochi match tactile restrained palette.',
  'Light/dark background is clear around wrapper; no steam, haze or broad stage.',
  'Full carton flap, mochi, bean and serrated wrapper edges.'],
 'DDB-CON-CORE-007': [
  'Bottle and paper bubbles only; no face or human anatomy.',
  'Faceted rust bottle, ivory disks/card and small teal coaster preserve paper geometry and local shadows.',
  'Clear actual light/dark air around rising disks and card; small bottle coaster is a discrete functional prop, not a broad display floor.',
  'Entire bottle, stopper rim, rising disks, blank card and coaster fit canvas.'],
 'DDB-CON-CORE-009': [
  'Mechanical confetti cannon only; no human hand or accidental face.',
  'Ivory tube, rust paper spring, teal support and navy case match tactile geometric materials; toner marks remain on target sheet.',
  'Clean actual light/dark gaps around flying disks and burst wedges; no floating smoky toner cloud outside target.',
  'Whole open case, spring, tube, target sheet and individual confetti shapes.'],
}

def main():
    snapshot = json.loads((OUT/'selection-snapshot-01.json').read_text())
    priority = json.loads((OUT/'priority-results-01.json').read_text())['results']
    results_by_id = {e['catalogId']: e for e in priority}
    assert len(NOTES) == 44
    changed = []
    stamp = datetime.now(timezone.utc).isoformat()
    for e in snapshot['batch']:
        cid = e['catalogId']
        digest = hashlib.sha256((ROOT/e['selectedFile']).read_bytes()).hexdigest()
        if digest != e['sha256']:
            changed.append(cid)
        if cid not in results_by_id:
            results_by_id[cid] = {**e, 'status': 'pass',
                'findings': dict(zip(['anatomy','style','alpha','framing'], NOTES[cid])),
                'visualInspection': 'Individually opened actual source alpha composites on ivory and dark navy. No metadata-derived pass.'}
        detail = OUT/'proofs-batch-01'/f'{cid}-detail.png'
        if detail.exists():
            results_by_id[cid]['detailProof'] = str(detail.relative_to(ROOT)).replace('\\','/')
        if cid == 'DDB-DEQ-CORE-033':
            results_by_id[cid]['additionalDetailProof'] = 'redesign/art-production/reviews/proofs-batch-01/DDB-DEQ-CORE-033-pinch.png'
    assert not changed, f'Raw sources changed after visual inspection: {changed}'
    results = [results_by_id[e['catalogId']] for e in snapshot['batch']]
    assert len(results) == len({e['catalogId'] for e in results}) == 50
    holds = [e['catalogId'] for e in results if e['status']=='hold']
    report = {
        'batch': '01', 'role': 'Independent visual review only', 'reviewedAt': stamp,
        'workspace': str(ROOT), 'branchProvided': 'paper-fu-artwork-2026-12-05',
        'baselineProvided': 'a059eaeb1a88b0d70267bdef51d3348557556269',
        'snapshotAt': snapshot['snapshotAt'],
        'scope': 'Fifty illustration raws. No source pixels, sidecars, production manifests, native card JSON, mechanics, engine, layout or Git state changed.',
        'method': {
            'selection': 'Production manifest plus accepted registry, with five user-prioritized unaccepted recovered candidates. File names and SHA-256 values bind every decision.',
            'view': 'Every selected image individually opened as an actual Pillow alpha composite on #f4f0e6 and #16232d. Noncreative contain/downsample only; questionable human hands additionally cropped for close inspection.',
            'alpha': 'Arbitrary RGB below alpha zero is invisible and is not a defect. Holds require visible residue in actual alpha composites.',
            'references': 'Bob/Alice/anonymous-form/paper-dummy masters, approved attack 001/002 and ATK007v3, plus accepted WPN004v2/WPN019v2/CON003v2 material references. DEQ030v2 was opened solely as rejected negative reference.',
            'authority': 'Pass means independent visual recommendation only. Reviewer did not register acceptance or edit raw provenance.',
            'sourceIntegrity': 'All 50 reviewed raw SHA-256 values rechecked unchanged before report finalization.'
        },
        'counts': {'reviewed':50, 'pass':50-len(holds), 'hold':len(holds)},
        'flaggedCatalogIds': holds, 'results': results,
        'referencesFile': 'redesign/art-production/reviews/references-01.json',
        'ledgerFile': 'redesign/art-production/reviews/reviewed-id-ledger.json',
        'remainingQueueFile': 'redesign/art-production/reviews/remaining-queue.json'
    }
    def save(name,data):
        (OUT/name).write_text(json.dumps(data,indent=2)+'\n',encoding='utf-8')
    save('batch-01.json',report)
    save('reviewed-id-ledger.json', {
        'updatedAt':stamp, 'reviewedCatalogIds':[e['catalogId'] for e in results],
        'deduplicationKey':'catalogId + selectedFile + sha256; changed/new selected versions require an explicit recheck, never an inherited pass.',
        'entries':[{'catalogId':e['catalogId'],'selectedFile':e['selectedFile'],'sha256':e['sha256'],
                    'batch':'01','status':e['status'],'report':'redesign/art-production/reviews/batch-01.json'} for e in results]})
    reviewed = set(results_by_id)
    remaining = [e for e in snapshot['currentIllustrations'] if e['catalogId'] not in reviewed]
    remaining.sort(key=lambda e:(0 if e['category'] in ['Gear','Consumable'] else 1 if e['category']=='Defense Equipment' else 3 if e['category']=='Fighter' else 2,e['catalogId']))
    save('remaining-queue.json', {
        'updatedAt':stamp, 'snapshotAt':snapshot['snapshotAt'],
        'policy':'All remaining current/preexisting selected illustration paths discovered from full-library, accepted registry and production manifest. Refresh against live selections before each batch; retain ledger and skip identical reviewed file/hash tuples. Candidate recovery and future generation stay with producer. Cards precede new sprites/bosses.',
        'counts':{'discoveredSelectedOrDirectedCandidate':len(snapshot['currentIllustrations']), 'reviewed':50,'remaining':len(remaining),'heldForProducerRecheck':len(holds)},
        'recheckQueue':[{'catalogId':e['catalogId'],'heldFile':e['selectedFile'],'heldSha256':e['sha256'],
                        'reason':e['findings']['alpha'],'status':'awaiting producer correction; no later raw auto-approved'} for e in results if e['status']=='hold'],
        'remaining':remaining})
    print(json.dumps({'reviewed':50,'pass':50-len(holds),'hold':holds,'remaining':len(remaining),'sourceHashChanges':changed}))

if __name__ == '__main__':
    main()
