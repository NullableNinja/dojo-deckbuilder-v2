"""Validate the supplied content as reference data, without executing archive code."""
from pathlib import Path
from html.parser import HTMLParser
from collections import Counter
import json,hashlib,re,subprocess

ROOT=Path(__file__).resolve().parents[2]
BASE=ROOT/'redesign/reference-inputs/2026-12-02'
OUT=ROOT/'redesign/combat-v2';OUT.mkdir(exist_ok=True)
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
catalog=read(ROOT/'content/cards.json');assert len(catalog['cards'])==597 and 'v2.3' in catalog['version']
cards={c['catalogId']:c for c in catalog['cards']}
models={c['sourceCatalogId']:c for c in read(ROOT/'redesign/full-library/export-models.json')['models']}
personnel=BASE/'personnel-v6';command=BASE/'command-center-v2';roster=read(personnel/'roster.json')
fighters={f['id']:f for f in roster['fighters']};fighter_ids={c['catalogId'] for c in catalog['cards'] if c['subtype']=='Fighter'}
assert set(fighters)==fighter_ids
issues=[];checks=[]
def check(name,ok,detail=None):
 checks.append({'name':name,'pass':bool(ok),'detail':detail})
 if not ok:issues.append({'check':name,'detail':detail})

# Inspect all files and verify all supplied checksums, rather than trusting the archive's own claims.
manifest=read(BASE/'manifest.json')
check('All ingested reference bytes match the ZIP inventory',all(sha(ROOT/f['repositoryPath'])==f['sha256'] for a in manifest['archives'] for f in a['files']))
checksum=[]
for line in (personnel/'SHA256SUMS.txt').read_text(encoding='utf-8').splitlines():
 m=re.match(r'^([a-f0-9]{64})\s+\*?(.+)$',line)
 if not m:continue
 digest,name=m.groups();p=personnel/name
 checksum.append({'file':name,'present':p.is_file(),'matches':p.is_file() and sha(p)==digest})
check('Personnel supplied SHA256 checksums',all(r['matches'] for r in checksum),{'listed':len(checksum),'failures':[r for r in checksum if not r['matches']]})
json_files=list(BASE.rglob('*.json'))
for p in json_files:read(p)
check('Every extracted JSON document parses',True,{'documents':len(json_files)})

class Embedded(HTMLParser):
 def __init__(self):super().__init__();self.data={};self.current=None
 def handle_starttag(self,tag,attrs):
  attrs=dict(attrs)
  if tag=='script' and attrs.get('type')=='application/json':self.current=attrs.get('id');self.data[self.current]=''
 def handle_data(self,data):
  if self.current:self.data[self.current]+=data
 def handle_endtag(self,tag):
  if tag=='script':self.current=None
def embedded(p):
 parser=Embedded();parser.feed(p.read_text(encoding='utf-8'));return {k:json.loads(v) for k,v in parser.data.items()}
cc=embedded(command/'Dojo_Deckbuilder_Command_Center_v2.html');pa=embedded(personnel/'index.html')
assignments=read(command/'Dojo_Deckbuilder_Assignments_v2.json')
check('Command Center embedded tasks match standalone JSON',cc['taskdata']==assignments)
check('Command Center embedded roadmap matches standalone Markdown',cc['mddata']==(command/'Dojo_Deckbuilder_AI_Roadmap_v2.md').read_text(encoding='utf-8'))
check('Personnel embedded roster matches roster.json',pa['data']==roster)
check('Personnel embedded roadmap matches standalone JSON',pa['plan-data']==read(personnel/'implementation-roadmap.json'))
check('Portrait data are not bundled',pa['portrait-data']=={})

projections={
 'relationships.json':{'relationships':'relationships','exchanges':'exchanges','authoredConversations':'authoredConversations'},
 'authored-conversations.json':{'conversations':'authoredConversations'},
 'card-lore-links.json':{'links':'cardLoreLinks'},
}
for filename,fields in projections.items():
 d=read(personnel/filename)
 for key,source in fields.items():check(filename+':'+key+' projection matches',d[key]==roster[source])
check('Runtime contract projection matches',read(personnel/'runtime-contract.json')==roster['runtimeContract'])
check('World bible projection matches',read(personnel/'world-bible.json')==roster['world'])
check('All individual dossiers match the narrative source',all(read(personnel/(fid+'.json'))==f for fid,f in fighters.items()))
campaigns=read(personnel/'campaigns.json')['campaigns']
check('Campaign projection covers every fighter campaign',len(campaigns)==41 and all(any(c.get('fighterId')==f['id'] and {k:v for k,v in c.items() if k!='fighterId'}==f['campaign'] for c in campaigns) for f in fighters.values()))
individual_campaigns=[]
for fid,f in fighters.items():
 p=personnel/'campaigns'/(fid+'-campaign.json');d=read(p)
 individual_campaigns.append({'fighterId':fid,'matches':d==f['campaign'],'keys':list(d)})
check('Individual campaign projections match',all(r['matches'] for r in individual_campaigns),[r for r in individual_campaigns if not r['matches']])
base_lines=[line for f in fighters.values() for line in f['dialogue']]
check('Exactly 100 base dialogue lines per fighter',all(len(f['dialogue'])==100 for f in fighters.values()))
check('Base dialogue IDs are unique',len({x['id'] for x in base_lines})==len(base_lines))
rels=roster['relationships'];conversations=roster['authoredConversations']
check('Relationship endpoints are canonical fighters',all(r['sourceId'] in fighters and r['targetId'] in fighters for r in rels))
pairs={tuple(sorted([r['sourceId'],r['targetId']])) for r in rels}
check('All relationship bonuses are disabled',all(r.get('gameplayBonus') is False for r in rels))
check('Conversation participants/speakers resolve',all(all(fid in fighters for fid in c['fighters']) and all(t['speakerId'] in c['fighters'] for t in c['turns']) for c in conversations))
check('Every documented pair has two authored conversations',all(sum(tuple(sorted(c['fighters']))==p for c in conversations)==2 for p in pairs))
nodes=[n for f in fighters.values() for n in f['campaign']['nodes']]
check('All campaign opponent IDs are canonical',all(n['opponentId'] in fighters for n in nodes))
check('Campaign node IDs are unique',len({n['id'] for n in nodes})==len(nodes))
links=roster['cardLoreLinks'];link_results=[]
git_paths=subprocess.check_output(['git','ls-files','app/assets/cards','app/assets/fighters'],cwd=ROOT,text=True).splitlines()
case_map={p.casefold():p for p in git_paths}
for link in links:
 c=cards.get(link['cardCatalogId']);m=models.get(link['cardCatalogId']);art=link['evidence'].get('artPath');actual=case_map.get((art or '').casefold())
 link_results.append({'linkId':link['id'],'fighterId':link['fighterId'],'catalogId':link['cardCatalogId'],'hint':link['cardNameHint'],'canonicalName':c['name'] if c else None,'proposalName':m['name'] if m else None,'catalogMember':bool(c),'fighterMember':link['fighterId'] in fighters,'artPath':art,'actualArtPath':actual,'artExists':bool(actual),'exactPathCase':actual==art,'hintMatchesCanonicalName':bool(c and c['name'].casefold()==link['cardNameHint'].casefold()),'proposalRenamesCard':bool(c and m and c['name']!=m['name']),'mechanicalEffect':link.get('mechanicalEffect'),'action':'Keep as narrative association by catalogId; reword hint/lore if the redesign changes its identity. Never infer mechanics or force a fighter into general card art.'})
check('Every candidate lore card ID belongs to canonical597',all(r['catalogMember'] for r in link_results))
check('All card lore links are narrative only',all(r['mechanicalEffect'] is False for r in link_results))
check('All linked art paths actually exist',all(r['artExists'] for r in link_results))
portrait_checks=[]
for p in read(personnel/'portrait-manifest.json'):
 source=ROOT/p['repositoryPath'];data=source.read_bytes() if source.is_file() else b''
 blob=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
 portrait_checks.append({'fighterId':p['fighterId'],'path':p['repositoryPath'],'present':source.is_file(),'bytesMatch':len(data)==p['byteLength'],'gitBlobMatches':blob==p['gitBlobSha']})
check('All41 portrait references match actual local bytes',all(r['present'] and r['bytesMatch'] and r['gitBlobMatches'] for r in portrait_checks))

impact=[]
for source in [*catalog['cards'],*read(ROOT/'review/paper-fu-v1.7/new-cards.json')['cards']]:
 cid=source.get('catalogId') or source['id'];subtype=source['subtype'];model=models.get(cid)
 flags=['cross-system-event-and-balance-review']
 if subtype=='Learned Combo':flags+=['replace-sequence-with-equipped-100-Momentum-ultimate','new-acquisition-slot-and-replacement-contract']
 if subtype in ['Weapon','Defense Equipment','Gear']:flags+=['per-instance-durability-classification-and-lifetime-review']
 if subtype in ['Attack','Boss Attack','Starter']:flags+=['severity-and-multi-hit-provenance-review']
 if subtype in ['Defense','Boss Defense','Reaction Item']:flags+=['block-dodge-Guard-Break-and-counter-attribution-review']
 if subtype=='Fighter':flags+=['preserve-identity-stats-printed-ability','compatibility-ruling-only-unless-owner-approved']
 if model and re.search(r'\b(combo|sequence|learn)\b',model['rules'],re.I) and subtype!='Learned Combo':flags+=['inspect-obsolete-combo-learning-or-sequence-reference']
 if model and re.search(r'\b(discard pile|retrieve|return|equip|ready|exhaust)\b',model['rules'],re.I):flags+=['check-Scrap-exclusion-DUR-persistence-and-zone-rules']
 impact.append({'catalogId':cid,'sourceCategory':subtype,'sourceName':source['name'],'proposalName':model['name'] if model else None,'authored':bool(model),'reviewFlags':flags,'currentMechanicsReviewed':False})
report={'version':1,'date':'2026-12-02','role':'Reference reconciliation for the card rebuild; embedded assignments were read as data, not executed instructions.','sourceArchives':[{k:v for k,v in a.items() if k!='files'} for a in manifest['archives']],
 'canonical':{'count':597,'version':catalog['version'],'sha256':sha(ROOT/'content/cards.json'),'latestMainReadOnlyRevision':'a6744179d81c0d84ca58a904f60dd7340dce13f1','productionChanged':False},
 'observedCounts':{'archiveFiles':112,'assignments':len(assignments),'fighters':len(fighters),'baseDialogueLines':len(base_lines),'directionalRelationships':len(rels),'relationshipPairs':len(pairs),'authoredConversations':len(conversations),'authoredConversationTurns':sum(len(c['turns']) for c in conversations),'campaigns':len(campaigns),'campaignEncounters':len(nodes),'reactiveLines':len(read(personnel/'reactive-dialogue.json')['lines']),'loreLinks':len(links),'uniqueLoreCardIds':len({r['catalogId'] for r in link_results}),'renamedLoreAssociationsInSavedDrafts':sum(r['proposalRenamesCard'] for r in link_results),'optionalStoryImagePrompts':len(read(personnel/'campaign-art-prompts.json')['images']),'requiredStoryImages':0},
 'referenceChecksPass':not issues,'checks':checks,'issues':issues,'checksumResults':checksum,'portraitChecks':portrait_checks,'loreCardLinks':link_results,
 'impactCounts':dict(Counter(r['sourceCategory'] for r in impact)),
 'mandatoryMigrations':{'learnedCombos':sum(r['sourceCategory']=='Learned Combo' for r in impact),'equipmentClassification':sum(r['sourceCategory'] in ['Weapon','Defense Equipment','Gear'] for r in impact),'fighterCompatibility':41},
 'scopeBoundary':{'combatDirection':'Command Center COM-01..04; numerical/timing choices remain provisional. User explicitly requested provisional playtest defaults on2026-12-02.','personnel':'Proposed lore/presentation, no factions, no automatic relationship buffs, no new fighters, no required story art; printed fighter abilities remain locked.','notExecuted':'Archive Python/JavaScript/agent assignments; full browser or game integration; paid/cloud/deployment tasks.','notClaimed':'Human line edit of every4100 utterances, fully tested campaigns, live implementation, or full-match balance.'},'cards':impact}
(OUT/'archive-audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({k:report[k] for k in ['referenceChecksPass','observedCounts','mandatoryMigrations','issues']},indent=2))
print('Hint punctuation/name differences:',sum(not r['hintMatchesCanonicalName'] for r in link_results),'Exact art-path case differences:',sum(not r['exactPathCase'] for r in link_results))
