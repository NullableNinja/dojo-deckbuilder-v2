// Explicit record of the raw light/dark visual inspection performed for this set.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const corrected=new Set([6,8,9,10,11]);
const checks={
 1:'Four crumpled forms and one outgoing form; clean alpha; no actors.',
 2:'Two connected arms and legs per adult; kick meets the held Mid pad; no extra actor.',
 3:'Two Alice arms, one fresh card and the original articulated-free training target.',
 4:'Two connected legs per actor; Low contact and a crumpled shin; anonymous form remains faceless.',
 5:'Only the faceless form; both hands hold the bellows; no background target.',
 6:'Two adult actors; natural palm-to-folder contact; unintended target removed.',
 7:'Bob has exactly two attached arms; both grips meet the tote flap naturally; one blank card.',
 8:'Two adult actors; intact feet and natural guard hands; unintended target removed.',
 9:'Two adult actors; connected folder grip and padded punch; unintended target removed.',
 10:'Two adult actors and two trays; connected block and kick; unintended form and target removed.',
 11:'Rear arm corrected to a visible shoulder, bent elbow and connected palm at waist height; one disk, forward scroll arm unchanged.'
};
const selected=[];
for(let n=1;n<=11;n++){
 const id='DDB-STA-CORE-'+String(n).padStart(3,'0'),file=id.toLowerCase()+'__art-v'+(corrected.has(n)?3:2)+'.png';
 const p=new URL('../full-library/art/'+file.replace(/\.png$/,'.json'),import.meta.url);
 const provenance=JSON.parse(fs.readFileSync(p,'utf8'));
 provenance.inspection='Approved after actual light and dark raw inspection: '+checks[n]+' Approved cast proportions, tactile paper style and transparent margins retained.';
 provenance.generator='Included image_gen; reference-based '+(corrected.has(n)?'targeted correction':'illustration');
 provenance.publicationGate='Raw visually accepted; independent normalization and matching front verification are checked separately.';
 fs.writeFileSync(p,JSON.stringify(provenance,null,2)+'\n');
 if(corrected.has(n)){
  const old=new URL('../full-library/art/'+id.toLowerCase()+'__art-v2.json',import.meta.url),v=JSON.parse(fs.readFileSync(old,'utf8'));
  v.inspection='Held: '+(n===11?'awkward rear shoulder/hand connection':'unintended background actor(s) copied from references')+'. Superseded by '+file+'; original preserved.';
  fs.writeFileSync(old,JSON.stringify(v,null,2)+'\n');
 }
 execFileSync(process.execPath,['redesign/combat-v3/art-registry.mjs','--id='+id,'--file='+file],{cwd:root,stdio:'inherit'});
 selected.push({catalogId:id,file,inspection:provenance.inspection,provenance:'redesign/full-library/art/'+file.replace(/\.png$/,'.json')});
}
fs.writeFileSync(new URL('../starters-v2/art-selection.json',import.meta.url),JSON.stringify({generator:'Included image_gen',canvas:{width:1536,height:1152,policy:'contain, no crop, preserve alpha'},cards:selected,heldMastersPreserved:5,artFilesDeleted:0},null,2)+'\n');
