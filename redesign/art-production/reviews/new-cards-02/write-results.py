"""Serialize human/vision-reviewed findings; no image-generation or asset edits."""
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[3]
SNAPSHOT = json.loads((OUT/'selection-snapshot.json').read_text())
FINDINGS = {
14: ('pass', [
    'Folded manila burrito, angular clear sleeve, slate napkin and one escaped rust bean are individually readable; paper grain, layered cut edges and muted palette match the material reference.',
    'Both composites show clean outer isolation, complete sleeve corners and napkin, with no visible cloudy backdrop, checkerboard, stage or unrelated reference organizer/ruler/glove.'
]),
15: ('pass', [
    'Two brass tokens bridge the small blue paper puddle between a canopy with one blank ivory card and a rust envelope; tactile folds and local contact shadows match the approved style.',
    'Light/dark outer backgrounds remain clear; roof, envelope, tokens and puddle are complete. No vehicle scene, reference filing trays, ruler, glove, writing or cast appears.'
]),
16: ('pass', [
    'Layered blue paper ice pack overlaps the cracked ivory guard-folder; compact navy supporting rest and folded gray form match the intended prop grouping.',
    'Cut edges, restrained materials and contact depth remain legible in both composites; complete framing and clean isolation. No person, medical logo, digits, detached anatomy or broad display stage.'
]),
17: ('pass', [
    'Native detail shows a raised navy cutter arm attached at the left pivot, a diagonal blade, a rust inset cutting bed and one compact footed tool body. Shoelace wraps the arm/body and ends in a bow with rust aglet beside the gray sheet.',
    'The teal notched rim and ivory feet resemble the material reference, but the visible assembly reads as the explicitly requested hinged cutter/tool tray. The rust inset has no filing-folder tab; there is no separate organizer stack, ruler or glove. Resemblance alone is not a hold.',
    'Both actual composites show clean isolation, complete lace loops, bow, aglet and sheet; no haze, checkerboard or stage. No human limbs or hands are present.'
]),
18: ('pass', [
    'One rolled teal sachet visibly releases angular charcoal paste onto the requested opposing tray; exactly two ivory cards rise behind it and a folded gray wrapper sits below its rolled end.',
    'Crisp cardstock/felt planes and dry grain match the material reference. Both composites retain complete packet/tray edges and clear outer background; the tray is requested, with no inherited ruler, folder or glove.'
]),
19: ('pass', [
    'Swollen rust carton, lifted blank shaker lid, one orange folded scorch curl and single heavy charcoal droplet form the intended isolated grouping.',
    'Both composites preserve angular paper material, coherent spout/lid relationship and clear background. Lid and low droplet are fully inside the frame; margins are close vertically but neither is clipped. No unrelated reference props or cast.'
]),
20: ('hold', [
    'Cookie, one long blank slip and one ivory deck capped by two slate cards are readable and fully framed; papercraft material and prop selection otherwise match the brief.',
    'Actual dark composite and native detail show a diffuse pale/gray fringe outside the cookie, especially along its upper-left sloping silhouette and around its tips. This creates a visible soft backdrop/glow beyond the cut-paper edge rather than only a crisp antialiased boundary.',
    'The hold is based on that visible composited fringe, not the count of low-alpha pixels or RGB stored at alpha zero. Outer canvas is genuinely transparent and no checkerboard is rendered. Request a reference-preserving alpha correction; retain the cookie, slip and deck.'
]),
21: ('pass', [
    'Empty rust foam-finger prop points at the low corner of the square paper practice pad; ivory edge seam catches one gray fiber. It is visibly an unworn foam prop, with a hollow cuff and layered paper construction.',
    'No human hand/arm is attached, so human wrist/thumb anatomy is not implicated. Both composites have clear isolation, complete cuff and pad corners, and no unrelated material-reference props or text.'
]),
22: ('pass', [
    'Two fortune-cookie halves rest on a folded charcoal card; one continuous ivory slip ends in a folded fist and the second in a shield, with a small brass coin below the smaller half.',
    'The fist is the explicitly requested paper-slip symbol, not a disconnected human limb. Muted folded cardstock and local shadows match the reference; both composites show complete framing and clear background without unrelated props or writing.'
]),
23: ('pass', [
    'Exactly three faceted orange fruit slices sit on an ivory paper plate; gray folded napkin tips a teal cup, with a compact shaped juice spill at the plate edge.',
    'Dry paper grain, crisp faceted cuts and local overlap shadows match the material reference. Both composites show a complete plate/cup/spill silhouette, clear outer background and no reference organizer, ruler, glove, cast or rendered text.'
]),
24: ('pass', [
    'Crisp ivory gi folds into a square in a compact slate laundry basket; a rust belt tucks exactly two blank ivory cards against the gi. One crumpled gray sheet emerges from the old loose ivory sleeve beside it.',
    'The sleeve is empty paper, with no actual arm or wearer. Both composites show restrained paper/felt material, complete basket/gi/scrap framing and clean outer isolation. Basket is the requested laundry prop, with no reference organizer, ruler or glove.'
]),
25: ('pass', [
    'Low slate-teal bowl contains two ivory folded leaves and a limited green tea detail. Folded ivory stirrer leads toward the small ivory deck; one gray rectangular card is visibly beneath the bottom of that stack and one narrow physical ivory curl arches over it.',
    'Card and curl retain their physical paper construction, without graphic arrows, writing or cast. Both composites show full framing, crisp cut edges, local depth and clear outer background; no copied reference filing props.'
]),
26: ('hold', [
    'Requested charcoal tea cup, local circular paper stain on a small manila tray, single ivory steam ribbon, ivory fan and small navy discard basket are present on the right. Material style and transparent isolation otherwise work in both composites.',
    'The entire left half retains an unrelated two-tier filing organizer from the material reference: teal upper tray with large tabbed rust folder, ivory risers, and navy lower tray holding two ivory sheets. These are distinct extra props beyond the requested cup tray and small discard basket.',
    'Hold for removal of that inherited left organizer/folder/sheets while preserving the requested tea, paper stain/ribbon, fan and discard basket. This is a visible prop-selection defect, not an alpha-zero RGB issue.'
]),
27: ('pass', [
    'One faceted pale-blue ice pack straddles black toner staining and a curled rust burn mark on an unmistakably hollow ivory practice sleeve. Exactly two damp ivory scraps peel out below the pack.',
    'The navy rest is compact and sized to the sleeve, functioning as the requested practice support. No real arm, hand or wearer appears. Both composites preserve complete sleeve openings, local paper shadows and clean background without haze, checkerboard or unrelated reference props.'
]),
28: ('pass', [
    'One ivory cup contains folded rust paper broth/noodles with exactly two blank ivory practice cards and narrow paper curls; one rust chopstick lies across the otherwise empty slate-teal desk blotter.',
    'Single steam curl is a bounded physical paper strip rather than diffuse smoke. The blotter is explicitly requested and holds only the cup/chopstick. Both composites show complete steam tip, cards, cup, mat and chopstick with clear outer isolation and no inherited reference props.'
]),
29: ('pass', [
    'One faceted amber-paper bottle visibly contains a folded culture disk. One gray rectangular junk form frays into a small charcoal paper stain at the base, while one pristine ivory card leans against the clean side.',
    'Amber is confined to the bottle; paper folds/grain and muted slate/rust cap preserve the material language. Both composites show clean isolation, complete cap/card/form framing, and only local base shadows, without broad haze, unrelated trays, writing, hands or cast.'
]),
}

def row(n):
    src = next(x for x in SNAPSHOT['cards'] if x['catalogId'] == f'DDB-CON-CORE-{n:03}')
    status, findings = FINDINGS[n]
    digest = hashlib.sha256((ROOT/src['file']).read_bytes()).hexdigest()
    assert digest == src['rawSha256'], f'Raw changed since proof: {src["file"]}'
    proofs = dict(src['proofs'])
    for theme in ['light','dark']:
        p = OUT/'proofs'/f'DDB-CON-CORE-{n:03}-v2-detail-{theme}.png'
        if p.exists():
            proofs[f'nativeDetail{theme.title()}'] = p.relative_to(ROOT).as_posix()
    return {'catalogId':src['catalogId'], 'name':src['name'], 'file':src['file'],
        'rawSha256':digest, 'result':status, 'visuallyInspected':True,
        'inspectionBasis':'Opened this individual actual light/dark alpha-composite proof and compared to the six approved-reference proofs. Native details additionally opened where listed.',
        'proofs':proofs, 'findings':findings,
        'checks': {'materialStyle':'pass', 'transparentIsolation':'hold-visible-fringe' if n==20 else 'pass',
            'fullFraming':'pass', 'unrelatedReferenceProps':'hold-inherited-filing-organizer' if n==26 else 'pass',
            'actorIdentityAdultProportionsWhiteAndIrisEyes':'not-applicable: prop-only art, no human cast',
            'connectedLimbsWristThumbFingerAnatomy':'not-applicable: no human limbs; requested foam finger/paper fist treated as props where present'},
        'technicalEvidence':src['technical']}

def report(nums, complete):
    rows = [row(n) for n in nums if n in FINDINGS]
    return {'reviewer':'independent visual reviewer02', 'updatedAt':datetime.now(timezone.utc).isoformat(),
        'scope':'Art only; CON014–029 v2. Exclusive writes: redesign/art-production/reviews/new-cards-02/. No assets, sidecars, card data, mechanics, global ledger or Git modified.',
        'reviewComplete':complete, 'summary': {'reviewed':len(rows), 'pass':sum(r['result']=='pass' for r in rows), 'hold':sum(r['result']=='hold' for r in rows)},
        'method':SNAPSHOT['method'], 'referencesInspected':SNAPSHOT['references'],
        'browserValidation':{'status':'unavailable','reason':'In-app browser unavailable; Edge security policy rejected local file URL protocol. No bypass attempted. Decisions use individually opened native-resolution saved light/dark alpha composites; not browser screenshots.'},
        'results':rows,
        'pendingCatalogIds':[f'DDB-CON-CORE-{n:03}' for n in nums if n not in FINDINGS],
        'blockers':[{'catalogId':r['catalogId'],'reason':r['findings'][1]} for r in rows if r['result']=='hold'],
        'optionalCON008v4':({'status':'reviewed', 'result':'pass', 'report':'redesign/art-production/reviews/new-cards-02/con008-v4-recheck.json'} if (OUT/'con008-v4-recheck.json').exists() else 'Not explicitly supplied at review time; not reviewed.'),
        'excluded':'CON030–049 and reviewer01 prior-library scope not reviewed.'}

if __name__ == '__main__':
    priority = report(range(14,24), True)
    (OUT/'priority-results.json').write_text(json.dumps(priority,indent=2)+'\n')
    results = report(range(14,30), len(FINDINGS)==16)
    extra = OUT/'con008-v4-recheck.json'
    if extra.exists():
        recheck = json.loads(extra.read_text())
        results['supplementalRechecks'] = recheck['results']
        results['combinedSummary'] = {'reviewed':len(results['results'])+len(recheck['results']),
            'pass':sum(r['result']=='pass' for r in results['results']+recheck['results']),
            'hold':sum(r['result']=='hold' for r in results['results']+recheck['results'])}
    (OUT/'results.json').write_text(json.dumps(results,indent=2)+'\n')
    remaining = report(range(24,30), all(n in FINDINGS for n in range(24,30)))
    (OUT/'remaining-results.json').write_text(json.dumps(remaining,indent=2)+'\n')
    print(json.dumps({'priority':priority['summary'],'all':results['summary'],'pending':results['pendingCatalogIds']}))
