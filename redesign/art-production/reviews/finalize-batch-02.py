"""Persist fifty manual visual findings and append the review-only ledger."""
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[2]

# anatomy, style/cast, actual alpha composites, framing
NOTES={
'DDB-CON-CORE-001':[
 'Alice has two naturally connected hands: four-finger guard and thumb/index cup pinch with three curled fingers. Seated inset retains connected legs and hands.',
 'Ivory/teal gi, rust sash, felt hair and white/iris eyes retain Alice identity. Coffee excitement is more animated than the restrained master; adult body scale remains.',
 'Both backgrounds remain clear around coffee splash and actors; shadows stay near shoes, seated inset and cup.',
 'Complete standing figure, cup, splash and seated inset; this legacy visual pass is not current-mechanics acceptance.'],
'DDB-DEQ-CORE-001':[
 'Bob has two attached top-edge card grips; hidden thumbs can sit behind cards. Alice has a connected pointing index hand and closed guard fist.',
 'Both master faces, skin, hair and iris-white eyes persist. Angular rust/ivory/teal gi and manila accordion armor remain tactile.',
 'Actual light/dark spaces between cards, arms and armor remain clear; no cloudy backdrop.',
 'Intentional lower-body crop; heads, hands, cards and armor are complete.'],
'DDB-DEQ-CORE-002':[
 'Bob has credible connected cup-handle and card-edge grips; wrist alignment is natural and other digits are plausibly hidden by props.',
 'Adult Bob identity, ivory belt, rust gi and navy trousers match master. Apron and attached tray use angular paper layers.',
 'Clean light/dark exterior, cup opening and tray recess; no haze or broad stage.',
 'Full hair, shoes, cup, blue card and side tray fit the frame.'],
'DDB-DEQ-CORE-003':[
 'Alice has two continuous arm/hand chains. Forward flat hand is foreshortened with plausible tucked thumb; guard hand has distinct digits.',
 'Alice identity and adult scale persist. Bubble surfaces are restrained, faceted paper padding rather than rounded toy anatomy.',
 'Torn chest opening and spaces between flaps reveal both backgrounds; local shoe/tray shadows do not form a filled floor.',
 'Complete hair, hands, feet, sash and three-dimensional bubble flaps.'],
'DDB-DEQ-CORE-007':[
 'Bob pinches one real blue rectangular card with an attached wrist. Other human hand is naturally hidden behind cutout; cardboard hands are intentional prop silhouettes.',
 'Adult Bob face, hair, eyes and folded costume match master. Corrugated cutout and glove retain tactile material.',
 'Clean actual light/dark gaps through torn cutout; no gray cloud or floor plane.',
 'Bob, cutout feet, raised cardboard palm and external glove are intact.'],
'DDB-DEQ-CORE-008':[
 'Alice has two connected arms, one five-digit guard and one flat chest contact. Hidden thumb against protector is plausible.',
 'Alice master hair/eyes, adult proportions and restrained smile persist. Navy padding and ivory rim use angular cut layers.',
 'Actual light/dark air around flying sheets, tray and stance is clear; shadows stay local to props/shoes.',
 'Complete actor, protector, sheets, curl and two trays.'],
'DDB-DEQ-CORE-009':[
 'Bob fists and braced forearm connect naturally. Native close-up shows Alice mallet grip wraps handle with curled digits and opposed underside thumb; wrist stays aligned.',
 'Both adult master identities and iris-white eyes persist; bracer, folded sleeves and restrained felt mallets match tactile style.',
 'Both composites remain clear around actors and spare mallet; no atmospheric residue.',
 'Intentional waist-up scene; all fists, mallet ends and bracer edges remain whole.'],
'DDB-DEQ-CORE-010':[
 'Bob has two plausible handle grips. Near wrist is continuous; far forearm is reasonably occluded behind door.',
 'Bob adult face, white/iris eyes, hair and rust/navy costume match master. Door padding has angular paper seams.',
 'Lower door aperture reveals both backgrounds cleanly; no haze or floor plane.',
 'Entire door, both shoes and visible hands remain inside frame.'],
'DDB-DEQ-CORE-012':[
 'Alice top grip connects behind sign edge. Lower hand rests naturally on armor insert; both legs and forearms are continuous.',
 'Alice master identity and adult scale remain. Torn green safety prop, ivory border and rust spring glove retain cut-paper depth.',
 'Torn sign gaps and surrounding air composite cleanly on light/dark; no cloud.',
 'Complete Alice, sign, tray and insert. Incoming anonymous cuff is intentionally cropped at scene boundary.'],
'DDB-DEQ-CORE-014':[
 'Bob has two connected flat chest hands with credible finger lengths; thumbs can be tucked against vest.',
 'Master Bob identity, adult scale and white/iris eyes preserved. Ivory quilted vest and navy edging retain angular paper depth.',
 'Actual light/dark air between legs and paper stack is clean; shadows remain adjacent to physical objects.',
 'Full figure, vest, tray and lifted sheets remain complete.'],
'DDB-DEQ-CORE-017':[
 'Bob near hand wraps guard rim with connected forearm. Far hand credibly grasps crumpled rust sheet; hidden thumb is plausible behind paper.',
 'Bob adult features and stern closed expression match master. Ivory/navy guard and crumpled cardstock remain tactile.',
 'Both composites are clear through guard opening and around body; no diffuse haze.',
 'Whole guard, paper wad, head and shoes fit inside margins.'],
'DDB-DEQ-CORE-019':[
 'Bob has two naturally connected master-style open palms. Inflated torso is explicitly costume volume; adult face and leg construction remain intact.',
 'Bob identity persists in layered ivory inflatable suit. Faceted folds, teal valve and restrained navy pump avoid plastic-toy finish.',
 'Both backgrounds remain clean between hose, pump and loose sleeve; no cloudy field.',
 'Full suit, both palms, shoes, valve lid and connected hose/pump are visible.'],
'DDB-DEQ-CORE-023':[
 'Alice kneeling and raised kicking legs connect through natural knees/hips. Both guard hands remain attached and have plausible thumbs/digits.',
 'Adult Alice and round-eye/bent-strip dummy match masters. Knee pad and folded teal trousers retain tactile angular depth.',
 'Actual light/dark gaps around flying card and curl remain clear; shadows are near knee, shoes, cards and dummy stand.',
 'Whole kneeling shoe, knee pad, kicking foot, dummy and paper stack.'],
'DDB-DEQ-CORE-024':[
 'HOLD: native detail of exposed releasing hand resolves into three long finger strips with unclear thumb/fourth-finger construction and a sharply downward-flexed wrist. Other grips are connected.',
 'Both characters retain adult master faces, iris-white eyes and folded costumes. Navy/ivory kote material itself matches style.',
 'Actual light/dark background is clean around ruler, pad and falling card; no haze.',
 'Intentional waist-up crop; problematic hand is fully exposed rather than hidden by prop.'],
'DDB-ATK-CORE-001':[
 'Alice stamp grip and guard hand connect naturally, with credible thumb opposition and adult limb proportions.',
 'Alice identity, iris-white eyes and angular gi match approved anchor. Dummy retains punched eyes and bent red strip.',
 'HOLD: native actual dark composite shows broad pale smoky alpha residue above/around three flying ivory sheets, extending through negative space.',
 'Complete Alice, stamp, dummy and flying sheets; no object-edge crop.'],
'DDB-ATK-CORE-002':[
 'Alice open/claw guard hands have distinct digits and continuous wrists. Bob low stance and two folder grips remain naturally connected.',
 'Both adult master identities and tactile ivory/teal/rust/navy folds remain intact; surprised face retains iris-white eye construction.',
 'Actual light/dark background is clear around hands/folder. Soft shadows remain under the low stance and shoes, without a filled floor plane.',
 'Complete actors, feet, knee padding and folder corners.'],
'DDB-ATK-CORE-003':[
 'Alice elbow and free guard hand are connected; struck arm is plausibly folded behind pad. Bob two pad grips have natural wrists and hidden thumb placement.',
 'Both master faces, adult scale and muted folded gi persist. Envelope and curling paper ribbon remain physical layers.',
 'Light/dark air around paper curl and sleeves is clean; no cloud.',
 'Intentional upper-body crop; heads, hands, pad and envelope are whole.'],
'DDB-ATK-CORE-004':[
 'Alice raised axe-kick leg connects naturally at knee/hip; two guard palms and lowered leg remain continuous.',
 'Alice adult identity and iris-white eyes persist. Angular gi and dummy punched eyes/bent strip match approved material/cast.',
 'No diffuse backdrop on actual composites. Small shoe/stand shadow accents remain bounded; no broad floor plane.',
 'Whole raised shoe, both palms, airborne trailing foot and split dummy shoulder.'],
'DDB-ATK-CORE-005':[
 'Bob planted leg and back-kick chain are continuous. Envelope support has plausible curled fingers; other arm can remain hidden behind torso.',
 'Bob adult identity and round-eye/bent-strip dummy match masters; rust gi and folded navy trousers retain material depth.',
 'Clean actual light/dark air around kick and envelope; local shoe/calendar/stand shadows remain bounded.',
 'Complete actor, envelope, calendar and dummy stand.'],
'DDB-ATK-CORE-006':[
 'Alice striking fist, paper hand and both legs connect naturally. Bob open guard palm and padded raised forearm are anatomically plausible.',
 'Both adult identities and iris-white eyes remain recognizable; Bob surprise changes expression without changing eye construction.',
 'Light/dark gaps under functional table and between actors remain clear; no cloudy backdrop.',
 'Whole actors, shoes, table, tray and sheets.'],
'DDB-ATK-CORE-007':[
 'Bob has two connected master-style guard palms and a natural chair-supported side-kick chain; fingers and thumbs remain plausible.',
 'Approved ATK007v3 style anchor retains adult Bob identity, paper folds, restrained expression and correct dummy face.',
 'Actual light/dark air around chair arrow, actor and dummy is clean; localized wheel/stand shadows and physical spill remain.',
 'Complete actor, chair, arrow, dummy, cup and small spill. Style-anchor status does not override current-design readiness mismatch.'],
'DDB-ATK-CORE-008':[
 'Bob card pinch, strike hand and wrists are connected; leg stance is credible.',
 'HOLD: dummy has chevron squeezed eyes and an open jagged mouth instead of master round punched eyes and bent red strip. Bob material/identity remain faithful.',
 'Actual light/dark exterior is clear, with shadows concentrated beneath feet/stand; no broad cloudy backdrop.',
 'Full actor, struck paper stack, pouch and dummy.'],
'DDB-ATK-CORE-009':[
 'Alice has two connected mechanical-punch grips with credible finger wraps and wrist alignment; legs remain adult and continuous.',
 'HOLD: dummy mouth becomes an open triangular red shape, departing from approved bent-strip construction. Alice and paper material retain identity.',
 'Actual light/dark air through punch handle and around flying disks is clean; no atmospheric haze.',
 'Complete punch, all disks, Alice and dummy stand.'],
'DDB-ATK-CORE-010':[
 'Bob straight-palm strike and guard arm attach naturally. Alice has connected certificate grips with plausible hidden digits.',
 'Adult Bob/Alice faces and iris-white eyes persist; dummy retains round eyes/bent strip and ink stays on material.',
 'Clear light/dark exterior around hands/certificate; no cloudy backdrop or decorative stage.',
 'Complete actors, certificate, ink blot and dummy.'],
'DDB-ATK-CORE-011':[
 'Alice knee and planted leg connect naturally; receipt pinch and guard fingers remain plausible. Bob two pad grips have aligned wrists.',
 'Both adult identities and tactile gi remain. Bob shock/blush is heightened, but hair, face, skin and iris-white construction persist.',
 'Actual light/dark gaps around raised knee and counter are clean; no cloud.',
 'Full actors and pad; counter segment is an intentional scene prop with complete top/tray.'],
'DDB-ATK-CORE-012':[
 'Bob raised knee, support leg and envelope grips remain continuous. Alice card hand and padded receiving arm are naturally connected.',
 'Both adult master identities, iris-white eyes and layered gi remain; sealed ivory envelope retains tactile geometric construction.',
 'Clean actual light/dark air between knee, bodies and paper; no haze.',
 'Complete actors, envelope, seal, pad and small card.'],
'DDB-ATK-CORE-013':[
 'Alice kick, planted knee and wrist chains are continuous. Folder grip and five-digit upright guard are plausible.',
 'Adult Alice identity, muted angular gi and round-eye/bent-strip dummy remain faithful.',
 'Both backgrounds are clear around kick and folder; foot/folder/stand shadows remain local.',
 'Complete actor, folder, doorstop and dummy stand.'],
'DDB-ATK-CORE-014':[
 'Bob side-kick and planted leg connect naturally; both guard palms retain credible thumbs/digits.',
 'Adult Bob and all three paper dummies retain approved face construction and angular layered material.',
 'Actual composites show no pale haze. Low soft ground-shadow accents sit beneath shoe/stands without a filled floor; surrounding air remains transparent.',
 'Complete main actor/dummy and two miniature notification scenes.'],
'DDB-ATK-CORE-015':[
 'Native close-up shows four extended fingers contacting three badges; thumb can remain tucked behind palm. Wrist is continuous. Bob guard palms remain natural.',
 'Both adult master faces and iris-white eyes persist; muted gi folds and small physical badge disks match tactile material.',
 'Light/dark air around hands and badge strip is clean; no atmospheric residue.',
 'Complete two figures, visible hands, feet and badge strip.'],
'DDB-ATK-CORE-016':[
 'Bob two fists connect to natural wrists. Alice has a credible ticket pinch and folder-support hand; partly hidden legs remain connected.',
 'Both adult master identities and correct dummy punched-eye/bent-strip face persist; material stays angular and muted.',
 'Actual light/dark gaps around ticket, impact wedges and actors are clear; no cloud.',
 'Full actors, ticket, folders and dummy stand.'],
'DDB-ATK-CORE-017':[
 'Alice low stance, extended leg, open guard hand and wrapped cable grip connect naturally with neutral-looking wrist alignment.',
 'Adult Alice and correct dummy face match masters. Folded gi, physical cable/USB and small hardware retain paper/felt depth.',
 'Actual light/dark gaps through cable loop are clean; local shadows sit by cable, feet and stand.',
 'Complete actor, continuous cable, connector, dummy base and attached hardware.'],
'DDB-ATK-CORE-018':[
 'Bob pad-hugging hand and both legs connect naturally; other hand is hidden by pad. Alice open presenting palm and fist have credible digit construction.',
 'Adult identities remain faithful; Bob closed eyes are a pose expression. Correct dummy face and physical folded blue ribbon retain tactile style.',
 'Light/dark air around bodies/ribbon is clear; blue translucency is confined to the physical ribbon rather than a background cloud.',
 'Whole actors, pad, ribbon and dummy stand.'],
'DDB-ATK-CORE-019':[
 'Alice two tucked fists, foreshortened legs and separate shoes connect plausibly for airborne double kick.',
 'Alice remains recognizable with adult limbs and iris-white eyes, though grin is broader than master. Dummy retains round eyes/bent strip.',
 'HOLD: native detail shows pale diffuse alpha haze around flying sheets and impact wedges, extending beyond tight material edges.',
 'Complete airborne actor, both shoes, ladder and dummy; flying sheets are intact.'],
'DDB-ATK-CORE-020':[
 'Bob has connected pointing index and open striking palm with credible thumb placement; adult stance remains natural.',
 'Bob master identity and correct dummy face persist. Alarm and paper arrows use tactile angular layers.',
 'HOLD: actual dark composite retains diffuse pale glow outside pointing hand, extended palm, arrows and dummy edge. Native detail confirms visible alpha residue.',
 'Entire actor, alarm, arrows and dummy stand remain inside frame.'],
'DDB-ATK-CORE-021':[
 'Alice elbow-strike arm, fist and guard hand connect naturally; hips/knees support credible adult stance.',
 'Alice iris-white eyes, master face and folded gi remain. Dummy face, safety sign and miniature door use approved paper construction.',
 'Clean actual light/dark air around elbow and door; no cloudy field.',
 'Whole actor, dummy, sign and complete door prop.'],
'DDB-ATK-CORE-022':[
 'Alice airborne kick leg, tucked trailing leg and two fists connect continuously through natural joints.',
 'Adult Alice identity, angular ivory/teal gi and correct dummy face persist; airmail envelope is a physical paper prop.',
 'Actual light/dark air around flight ribbons and envelope is clear; small bounded shoe/stand shadow accents do not create a filled floor.',
 'Complete actor, shoes, envelope/ribbon, dummy and tray.'],
'DDB-ATK-CORE-023':[
 'Bob raised knee, trailing leg and both fists are continuously connected with plausible wrist alignment.',
 'Adult Bob face, iris-white eyes, angular gi and correct dummy face match approved identities/material.',
 'Both backgrounds remain clear around floating broken tile and actor; no cloudy halo.',
 'Whole actor, both shoes, broken ceiling tile pieces and dummy stand.'],
'DDB-ATK-CORE-025':[
 'Alice upper pinch and lower sheet grip connect naturally; wrists and adult stance remain credible.',
 'Alice master features/eyes and correct dummy face persist. Sketch is on a physical sheet; tear bead is a separate small prop detail.',
 'Actual light/dark exterior is clear around lifted paper corner, hands and impact wedges; no broad haze.',
 'Entire actor, sketch sheet, lifted dummy corner and two small trays.'],
'DDB-ATK-CORE-026':[
 'Bob flat striking hand and free guard hand attach naturally; grouped fingers and hidden thumb at contact are plausible.',
 'Bob adult identity, white/iris eyes and correct dummy face persist; teal clipped tab and gi retain paper thickness/local folds.',
 'Both backgrounds are clear around tab, fingers and actor; low soft shadows remain beneath physical figure/stand.',
 'Complete actor, tab, clips and dummy stand.'],
'DDB-ATK-CORE-027':[
 'Alice hammerfist, free fist and wrists connect naturally; planted legs have plausible adult joints.',
 'Adult Alice, correct dummy face, rust stapler and ivory paper stack match muted tactile geometry.',
 'Actual light/dark gaps around swing strips and stapler are clear; no cloud.',
 'Complete actor, fists, stapler, oversized staple and dummy.'],
'DDB-ATK-CORE-028':[
 'Bob helmet-contact fist and open guard palm are connected. Alice two folder grips have plausible occluded thumbs; knees and feet remain natural.',
 'Both adult identities and iris-white eye construction persist. Oversized helmet is a prop, not an enlarged head.',
 'Actual light/dark background stays clear around helmet and impact wedges; no haze.',
 'Whole actors, helmet, paper safety stripe and folder.'],
'DDB-ATK-CORE-029':[
 'Alice high kicking leg and planted leg remain connected; all four visible guard hands have credible thumbs and wrists.',
 'Both adult master identities persist. Bob has a broader open grin, while iris-white eyes and tactile folds remain; physical binder clip/pad fit style.',
 'Light/dark gaps through binder handle and around feet are clear; no pale cloud.',
 'Complete actors, raised shoe, binder clip, pad and swing strips.'],
'DDB-ATK-CORE-030':[
 'Bob hook fist attaches to continuous forearm with plausible thumb curl; lower card grip and adult stance are natural.',
 'Adult Bob identity persists. Dummy uses round eyes and a narrow red strip; telephone, coiled cord and paper swing arc retain tactile geometry.',
 'Actual light/dark air through phone coil and around arc is clear; no cloudy background.',
 'Whole actor, phone, connected cord, marked sheet, tray and dummy stand.'],
'DDB-ATK-CORE-031':[
 'Alice elbow-strike fist, free guard hand and wrists attach naturally; planted adult stance is continuous.',
 'Alice master face/eyes, folded gi and correct dummy face persist. Flying folders and pencils remain physical props.',
 'Actual light/dark gaps around paper swing strips, folders and functional desk are clear; dark shadows remain local to feet/desk/stand.',
 'Complete actor, three folders, pencil cup, desk and dummy.'],
'DDB-ATK-CORE-032':[
 'Alice high crescent-kick leg joins naturally at hip/knee. Raised envelope pinch and free palm connect to aligned forearms.',
 'Adult Alice identity, white/iris eyes and angular gi persist; paper swing arc and tray stand match tactile materials.',
 'Actual light/dark air within broad arc and under tray is clear; no cloudy field.',
 'Complete actor, high shoe, envelope, full swing arc and tray stand.'],
'DDB-ATK-CORE-033':[
 'HOLD: native open release hand shows two extended finger forms plus thumb; remaining digits are neither distinctly curled nor clearly occluded. It reads as a simplified three-digit claw.',
 'Bob adult identity, iris-white eyes and folded gi remain. Correct dummy face and physical desk/pad retain tactile style.',
 'Actual light/dark air around released envelope and hand is clean; no haze.',
 'Whole actor, raised knee, desk, envelope/tray and dummy. Problem hand is exposed and needs clearer anatomy.'],
'DDB-ATK-CORE-034':[
 'Alice flat knife-edge hand and free guard hand connect naturally; grouped fingers and tucked thumb are plausible at side-on angle.',
 'Adult Alice identity and correct dummy face persist. Gold paper opener and split sealed envelopes retain angular tactile layering.',
 'Both backgrounds are clear between split envelopes and opener; no diffuse haze.',
 'Complete actor, opener, envelope pieces and dummy stand.'],
'DDB-ATK-CORE-035':[
 'Bob punch fist and receipt pinch connect to credible wrists; crouched adult stance is natural.',
 'Bob master face/eyes and correct dummy face persist. Folded paper helmet, receipts and rust/ivory gi match tactile style.',
 'Actual light/dark receipt detail shows a tight pale edge fringe, not a broad cloud. Surrounding air remains clean; shadows stay adjacent to physical props.',
 'Complete helmet receipt, hand receipt, lower clipped receipt, actor and dummy stand.'],
'DDB-ATK-CORE-036':[
 'Alice two top-handle grips connect naturally with fingers wrapped over bar and hidden thumbs plausibly behind; adult lunge joints remain continuous.',
 'Alice master identity, iris-white eyes and correct dummy face persist. Crate, packing paper and rust tool share angular paper material.',
 'HOLD: native checklist detail shows pale diffuse bloom outside loose page edges on actual dark composite, distinct from the dark local contact shadow under paper.',
 'Complete actor, crate, tool, loose checklist and dummy; no clipped hands or shoe.'],
'DDB-ATK-CORE-037':[
 'Bob two ruler grips and both airborne legs connect naturally; wrists and thumb placement are plausible.',
 'HOLD: dummy has half-lidded semicircle eyes with horizontal lids instead of round punched master eyes. Bob remains recognizable but has a broad open grin.',
 'Actual light/dark background remains largely clear; slight rim softness appears at tag/ruler edges without a broad cloudy field.',
 'Full actor, ruler, tied tag and dummy stand. The isolated low soft shadow is bounded rather than a filled floor plane.'],
}

def main():
    snap=json.loads((OUT/'selection-snapshot-02.json').read_text())
    early=json.loads((OUT/'priority-results-02.json').read_text())
    issues={e['catalogId']:e['issue'] for e in early['results']}
    assert len(NOTES)==50 and len(issues)==9
    stamp=datetime.now(timezone.utc).isoformat()
    results=[]
    for e in snap['batchSelections']:
        cid=e['catalogId']
        digest=hashlib.sha256((ROOT/e['selectedFile']).read_bytes()).hexdigest()
        assert digest==e['sha256'],f'Reviewed raw changed: {cid}'
        issue=issues.get(cid)
        kind=issue['type'] if issue else None
        status='hold' if issue else 'pass'
        item={**e,'status':status,'visualStatus':status,
              'anatomyStatus':'hold' if kind=='anatomy-clarity' else 'pass',
              'styleAndCastStatus':'hold' if kind=='cast-fidelity' else 'pass',
              'alphaStatus':'hold' if kind=='alpha' else 'pass',
              'framingStatus':'pass',
              'findings':dict(zip(['anatomy','styleAndCast','alpha','framing'],NOTES[cid])),
              'visualInspection':'Individually opened actual raw alpha composites on ivory and dark navy; native detail crops inspected where anatomy/alpha was questionable. No metadata-based visual passes.',
              'approvalEffect':'None. Visual/style status is independent of selection readiness and does not accept this illustration for current mechanics.'}
        if issue:item['repairRequest']=issue['repair']
        detail=OUT/'proofs-batch-02'/f'{cid}-detail.png'
        if detail.exists():item['detailProof']=str(detail.relative_to(ROOT)).replace('\\','/')
        assert (ROOT/item['proof']).exists()
        results.append(item)
    holds=[e for e in results if e['visualStatus']=='hold']
    readiness={s:sum(e['selectionReadiness']['status']==s for e in results) for s in sorted({e['selectionReadiness']['status'] for e in results})}
    report={'batch':'02','role':'Independent visual review only','reviewedAt':stamp,'snapshotAt':snap['snapshotAt'],
      'workspace':str(ROOT),'branchProvided':'paper-fu-artwork-2026-12-05','baselineProvided':'a059eaeb1a88b0d70267bdef51d3348557556269',
      'scope':'Fifty existing selected files from saved remaining queue, human scenes prioritized. No CON008v3 recheck, no newly generated CON014-029 inserted, no pixel edits or production approvals.',
      'method':{'selection':snap['selectionPolicy'],'view':'Every selected raw individually opened as genuine alpha composites on #f4f0e6 and #16232d; noncreative contain/resample and detail crops only.',
                'identityReferences':'Approved Bob/Alice masters, approved ATK007v3 and attack 001/002 material identity anchors; paper-dummy master and corrected DEQ040 facial construction. Prior style-anchor status does not exempt a raw from alpha checks.',
                'alpha':'RGB below alpha zero is invisible. Holds here identify visible diffuse residue in actual composites; tight material-edge antialiasing and localized object shadows alone are not treated as cloudy background.',
                'selectionReadiness':'Separate from visual/style status. Registry file/hash and current modelArtIdentity are compared at snapshot time. Legacy v1 and outdated registry selections receive no new-mechanics approval.',
                'sourceIntegrity':'All fifty raw SHA-256 values rechecked unchanged at finalization. No identical previously reviewed hashes selected.'},
      'counts':{'reviewed':50,'visualPass':50-len(holds),'visualHold':len(holds),'selectionReadiness':readiness},
      'flaggedCatalogIds':[e['catalogId'] for e in holds],
      'results':results,'ledgerFile':'redesign/art-production/reviews/reviewed-id-ledger.json','remainingQueueFile':'redesign/art-production/reviews/remaining-queue.json'}
    ledger=json.loads((OUT/'reviewed-id-ledger.json').read_text())
    assert not any(e.get('batch')=='02' for e in ledger['entries']),'Batch 02 already appended; do not duplicate.'
    old_keys={(e['catalogId'],e['selectedFile'],e['sha256']) for e in ledger['entries']}
    old_hashes={e['sha256'] for e in ledger['entries']}
    assert len({e['sha256'] for e in results})==50
    assert all((e['catalogId'],e['selectedFile'],e['sha256']) not in old_keys and e['sha256'] not in old_hashes for e in results)
    ledger['entries'] += [{'catalogId':e['catalogId'],'selectedFile':e['selectedFile'],'sha256':e['sha256'],'batch':'02','status':e['status'],'visualStatus':e['visualStatus'],'selectionReadiness':e['selectionReadiness']['status'],'report':'redesign/art-production/reviews/batch-02.json'} for e in results]
    ledger['reviewedCatalogIds']=list(dict.fromkeys(e['catalogId'] for e in ledger['entries']))
    ledger['updatedAt']=stamp
    ledger['statusMeaning']='All status/pass entries are independent visual findings only, never publication approvals. Batch 02 records current-selection readiness separately. Preserve earlier batch findings without rechecking held hashes.'
    queue=json.loads((OUT/'remaining-queue.json').read_text())
    reviewed_ids={e['catalogId'] for e in results}
    queue['remaining']=[e for e in queue['remaining'] if e['catalogId'] not in reviewed_ids]
    for e in holds:
        queue['recheckQueue'].append({'catalogId':e['catalogId'],'heldFile':e['selectedFile'],'heldSha256':e['sha256'],'reason':issues[e['catalogId']]['finding'],'status':'producer correction required; recheck a new replacement hash only','report':'redesign/art-production/reviews/batch-02.json'})
    queue['counts']['reviewed']=len(ledger['entries'])
    queue['counts']['remaining']=len(queue['remaining'])
    queue['counts']['heldForProducerRecheck']=len(queue['recheckQueue'])
    queue['updatedAt']=stamp
    queue['batchHistory']=['01','02']
    queue['nextPriority']='Continue human scenes and cast fidelity from remaining existing queue; keep visual style and current-design selection readiness separate.'
    queue['recheckPolicy']='Producer owns corrections. Never recheck unchanged held hashes. CON008v3 remains held and is expressly excluded from recheck; only a new replacement may be independently reviewed when requested.'
    queue['liveRefreshNote']='Counts cover the original 416 selected/raw-candidate snapshot. Newly produced CON014-029 are owned elsewhere and not silently inserted. Refresh live selections before future batches while preserving reviewed hash deduplication.'
    assert len(ledger['entries'])==100 and len(queue['remaining'])==316
    assert not set(ledger['reviewedCatalogIds']) & {e['catalogId'] for e in queue['remaining']}
    def save(name,data):(OUT/name).write_text(json.dumps(data,indent=2)+'\n',encoding='utf-8')
    save('batch-02.json',report)
    save('reviewed-id-ledger.json',ledger)
    save('remaining-queue.json',queue)
    print(json.dumps({'reviewed':50,'visualPass':41,'visualHold':len(holds),'holds':[e['catalogId'] for e in holds],'selectionReadiness':readiness,'ledgerEntries':len(ledger['entries']),'remaining':len(queue['remaining']),'sourceHashesUnchanged':True},indent=2))

if __name__=='__main__':main()
