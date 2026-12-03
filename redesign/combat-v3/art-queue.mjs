import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const data=JSON.parse(fs.readFileSync(path.join(root,'redesign/exports/review-data.json'),'utf8'));
const order=['Attack','Defense','Kata','Weapon','Defense Equipment','Gear','Consumable','Reaction Item','Learned Combo','Location','Starter','Boss Profile','Boss Stage','Boss Attack','Boss Defense','Boss Technique'];
const jobs=data.cards.filter(r=>!r.model.retained&&!r.artwork?.current).map(r=>({catalogId:r.catalogId,category:r.model.sourceCategory,name:r.model.name,action:r.artwork?.sourceUrl?'replace':'generate',ready:!r.model.detailsPending&&!r.model.mechanicsReviewPending,reason:r.model.detailsPending?'replacement effect pending':r.model.mechanicsReviewPending?'current mechanics review pending':'current design ready',rules:r.model.rules,artBrief:r.model.artBrief,cast:r.model.artCastIds,artFile:r.model.artFile})).sort((a,b)=>order.indexOf(a.category)-order.indexOf(b.category)||a.catalogId.localeCompare(b.catalogId));
const report={total:jobs.length,ready:jobs.filter(x=>x.ready).length,awaitingDesign:jobs.filter(x=>!x.ready).length,policy:'One distinct included-tool illustration per card; inspect and register, normalize to1536x1152transparentRGBA, render front/comparison, refresh JSON and live review. Retained fighter images stay unchanged.',jobs};
fs.writeFileSync(path.join(root,'redesign/combat-v3/art-queue.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({total:report.total,ready:report.ready,awaitingDesign:report.awaitingDesign}));
