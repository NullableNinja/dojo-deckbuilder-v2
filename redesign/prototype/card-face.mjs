export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export const cardPalettes = {
  Attack: {tab:'ATTACK',family:'#bd5b48',tint:'#f6dfd5',back:'#dcae9e',ink:'#8c382c'},
  Defense: {tab:'DEFENSE',family:'#638fa6',tint:'#dfeaf2',back:'#a9c3d5',ink:'#365a73'},
  Kata: {tab:'KATA',family:'#577f6f',tint:'#e3ebd9',back:'#afc4a3',ink:'#365943'},
  Weapon: {tab:'WEAPON',family:'#b18b40',tint:'#f3e5c3',back:'#d8bd81',ink:'#74531c'},
  Armor: {tab:'ARMOR',family:'#638fa6',tint:'#dce5e9',back:'#a4bcc7',ink:'#365a73'},
  Gear: {tab:'GEAR',family:'#7a7b60',tint:'#e7e6d8',back:'#c1c2a5',ink:'#53573a'},
  Consumable: {tab:'ONE-USE',family:'#b18b40',tint:'#f6e1cf',back:'#dfb598',ink:'#74531c'},
  'Learned Combo': {tab:'COMBO',family:'#82728f',tint:'#e9e0ef',back:'#c1afd0',ink:'#5f456f'},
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
  const s=cardPalettes[c.type];
  if(!s)throw new Error('Unknown prototype family '+c.type);
  if(!c.artFile)throw new Error(c.id+' has no completed illustration');
  const stats=[{label:'BUY',small:'FOCUS',value:c.cost,role:'buy'},...cardStats(c)];
  const classes=['study-card','hybrid',c.name.length>20?'long-title':'',c.rules.length>235?'long-rule':''].filter(Boolean).join(' ');
  return `<article class="${classes}" data-card-id="${c.id}" data-card-type="${escapeHtml(c.type)}" aria-label="${escapeHtml(c.name)} ${escapeHtml(c.type)} prototype card" style="--card-family:${s.family};--card-tint:${s.tint};--card-back:${s.back};--card-ink:${s.ink}">
  <div class="sheet-back" aria-hidden="true"></div><div class="sheet-front">
  <header class="card-heading"><span class="series">PAPER-FU · ${escapeHtml(c.type).toUpperCase()}</span><h2>${escapeHtml(c.name)}</h2></header>
  <div class="family-tab">${s.tab}</div>
  <p class="quote">“${escapeHtml(c.flavor)}”</p>
  <div class="art-stage"><img src="art/${escapeHtml(c.artFile)}" alt="${escapeHtml(c.artBrief)}" decoding="async"></div>
  <div class="stats">${stats.map(t=>`<div class="${t.role}"><span>${t.label}${t.small?`<small>${t.small}</small>`:''}</span><strong class="${String(t.value).length>5?'word-value':''}">${escapeHtml(t.value)}</strong></div>`).join('')}</div>
  <section class="rule-sheet"><h3>${escapeHtml(c.triggerLabel)} <span>${escapeHtml(c.limitLabel)}</span></h3><p>${escapeHtml(c.rules)}</p></section>
  <footer><span>${escapeHtml(c.tags.join(' · '))}<br>${c.id} · ${c.artReused?'REUSED ART':'REVIEW 01'}</span><span class="focus-value"><small>${c.focus===null?'LEARNED AREA':['Weapon','Armor','Gear'].includes(c.type)?'ON EQUIP':'WHEN PLAYED'}</small><strong>${c.focus===null?'NO FOCUS VALUE':'FOCUS +'+c.focus}</strong></span></footer>
  </div></article>`;
};
