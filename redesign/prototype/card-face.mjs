export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const styles = {
  Attack: {tab:'ATTACK',family:'#bd5b48',heading:'TECHNIQUE'},
  Defense: {tab:'DEFENSE',family:'#638fa6',heading:'TECHNIQUE'},
  Kata: {tab:'KATA',family:'#577f6f',heading:'TECHNIQUE'},
  Weapon: {tab:'WEAPON',family:'#b18b40',heading:'EQUIPMENT'},
  Armor: {tab:'ARMOR',family:'#638fa6',heading:'EQUIPMENT'},
  Gear: {tab:'GEAR',family:'#7a7b60',heading:'EQUIPMENT'},
  Consumable: {tab:'ONE-USE',family:'#b18b40',heading:'CONSUMABLE'},
  'Learned Combo': {tab:'COMBO',family:'#82728f',heading:'LEARNED COMBO'},
};

export const cardStats = c => {
  if(c.type==='Attack')return [{label:'POWER',value:c.powerLabel??c.power,role:'power'},{label:'ZONE',value:c.zone,role:'zone'}];
  if(c.type==='Defense')return [{label:'GUARD',value:c.guard,role:'zone'},{label:'ZONE',value:c.zone,role:'zone'}];
  if(c.type==='Weapon')return [{label:'ATK BONUS',value:'+'+c.attackBonus,role:'power'},{label:'HANDS',value:c.hands,role:'utility'}];
  if(c.type==='Armor')return [{label:'BASE ARMOR',value:'+'+c.armor,role:'zone'},{label:c.slot.toUpperCase(),value:c.zone,role:'zone'}];
  if(c.type==='Gear')return [{label:'COPY',value:'Focus',role:'buy'},{label:'SLOT',value:c.slot,role:'utility'}];
  if(c.type==='Consumable')return [{label:'DRAW',value:3,role:'buy'},{label:'CRASH',value:'-1',role:'utility'}];
  if(c.type==='Learned Combo')return [{label:'STEPS',value:3,role:'power'},{label:'LIMIT',value:'1 / turn',role:'combo'}];
  if(c.id==='PF-P06')return [{label:'LOOK',value:4,role:'buy'},{label:'TAKE MAX',value:2,role:'zone'}];
  return [{label:'RETIRE',value:1,role:'utility'},{label:'PAYOUT',value:'FV + 1',role:'buy'}];
};

export const cardFront = c => {
  const s=styles[c.type];
  if(!s)throw new Error('Unknown prototype family '+c.type);
  if(!c.artFile)throw new Error(c.id+' has no completed illustration');
  const stats=[{label:'BUY',small:'FOCUS',value:c.cost,role:'buy'},...cardStats(c)];
  const classes=['study-card','hybrid',c.name.length>20?'long-title':'',c.rules.length>235?'long-rule':''].filter(Boolean).join(' ');
  return `<article class="${classes}" data-card-id="${c.id}" aria-label="${escapeHtml(c.name)} prototype card" style="--card-family:${s.family}">
  <div class="sheet-back" aria-hidden="true"></div><div class="sheet-front">
  <header class="card-heading"><span class="series">PAPER-FU · ${s.heading}</span><h2>${escapeHtml(c.name)}</h2></header>
  <div class="family-tab">${s.tab}</div>
  <p class="quote">“${escapeHtml(c.flavor)}”</p>
  <div class="art-stage"><img src="art/${escapeHtml(c.artFile)}" alt="${escapeHtml(c.artBrief)}" decoding="async"></div>
  <div class="stats">${stats.map(t=>`<div class="${t.role}"><span>${t.label}${t.small?`<small>${t.small}</small>`:''}</span><strong class="${String(t.value).length>5?'word-value':''}">${escapeHtml(t.value)}</strong></div>`).join('')}</div>
  <section class="rule-sheet"><h3>${escapeHtml(c.triggerLabel)} <span>${escapeHtml(c.limitLabel)}</span></h3><p>${escapeHtml(c.rules)}</p></section>
  <footer><span>${escapeHtml(c.tags.join(' · '))}<br>${c.id} · REVIEW 01</span><span class="focus-value"><small>${c.focus===null?'LEARNED AREA':['Weapon','Armor','Gear'].includes(c.type)?'ON EQUIP':'WHEN PLAYED'}</small><strong>${c.focus===null?'NO FOCUS VALUE':'FOCUS +'+c.focus}</strong></span></footer>
  </div></article>`;
};
