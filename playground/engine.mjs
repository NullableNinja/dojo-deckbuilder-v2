// Browser-safe, opt-in laboratory host. No changes to ordinary matches.
import { Game } from '../engine/core.mjs';
import { attackPower, guard } from '../engine/bots.mjs';
export const DUMMY = Object.freeze({id:'lab-training-dummy',catalogId:'LAB-DUMMY',name:'Training Dummy',cardType:'Character',subtype:'Fighter',deck:'Character Deck',stats:{ATK:'3',DEF:'2',Speed:'3'},rulesText:'Training fixture. No character ability.',flavorText:'Officially certified to receive complaints.',details:{},tags:[]});
export const STATUS = Object.freeze({
 'Ink Blot':{cap:3,desc:'At Honor: lose HP equal to stacks, then remove one.'},
 Scorch:{cap:3,desc:'Two future Honor ticks; refreshes on application. Removes Laminate.'},
 Laminate:{cap:1,desc:'Speed −2; next Attack −2 Power, or an actual Hit tears it for +1 damage.'},
 'Paper Cut':{cap:2,desc:'Actual Attack play loses HP equal to stacks, then removes one.'},
 'Wet Floor':{cap:1,desc:'Speed −2, Character DEF −1. Does not reorder initiative mid-round.'},
 Barrier:{cap:3,desc:'Absorb one point of strike damage per spent stack.'},
 'Rush Order':{cap:1,desc:'Speed +2; draw one at the next Initiate once.'},
 Crumpled:{cap:2,desc:'Positive strike damage +1 per stack; consume only on an actual Hit.'},
});
export const NOT_WIRED = ['Stagger','Stapled','Denied','Momentum / Ultimate','Automatic equipment wear'];
export const isAttack = c=>attackPower(c)>0;
export const isDefense = c=>guard(c)>0;
export const isFighter = c=>c.cardType==='Character';
export const isCombo = c=>c.deck==='Combo Deck';
export const isLocation = c=>c.cardType==='Location';
export const isBoss = c=>/boss/i.test(c.deck??'')||/boss/i.test(c.cardType??'');
export const playable = c=>!isFighter(c)&&!isCombo(c)&&!isLocation(c)&&!isBoss(c);
export function browserData(definition,catalog,rules,cardEffects,comboRequirements){return {definition,cards:catalog.cards,rules,cardEffects,comboRequirements,byId:new Map(catalog.cards.map(c=>[c.catalogId,c])),cardEffectById:new Map(Object.entries(cardEffects.cards??{}))};}
export function cardZoneMatches(card,zone){return zone==='Any'||card.zone==='Any'||card.zone===zone;}
export class TrainingGame extends Game {
 constructor(data,config={}){super(data,{seed:config.seed??1,characters:[data.byId.get(config.fighterId)??data.cards.find(isFighter),DUMMY]});this.labTokens=[new Map(),new Map()];this.labLocks=[-1,-1];this.labHonor=0;this.labTurns=[0,0];this.labAttackPenalty=new Map();this.labFixtures=[];this.players[1].name='Training Dummy';}
 log(kind,fields={}){const e={type:'training-fixture',kind,...fields};this.labFixtures.push({round:this.round,turn:this.turns,...e});this.emit(e);}
 tokens(p){return this.labTokens[p.id];}
 token(p,n){return this.tokens(p).get(n);}
 amount(p,n){return this.token(p,n)?.stacks??0;}
 applyToken(p,n,stacks=1){if(!STATUS[n])throw Error('Unimplemented effect: '+n);if(n==='Laminate'&&this.labHonor<=this.labLocks[p.id]){this.log('status-resisted',{player:p.id,status:n});return false;}const old=this.token(p,n);if(n==='Scorch')this.removeToken(p,'Laminate','melted');const token={stacks:Math.min(STATUS[n].cap,(old?.stacks??0)+Math.max(1,Math.trunc(stacks))),expiresAt:this.labTurns[p.id]+1,drawn:old?.drawn??false,...(n==='Scorch'?{ticks:2}:{})};this.tokens(p).set(n,token);this.log('status-applied',{player:p.id,status:n,stacks:token.stacks});return true;}
 removeToken(p,n,reason='cleared'){if(!this.tokens(p).delete(n))return false;if(n==='Laminate')this.labLocks[p.id]=this.labHonor;this.log('status-removed',{player:p.id,status:n,reason});return true;}
 reduceToken(p,n,count=1){const t=this.token(p,n);if(!t)return;if(t.stacks<=count)this.removeToken(p,n,'consumed');else{t.stacks-=count;this.log('status-consumed',{player:p.id,status:n,stacks:t.stacks});}}
 statusDamage(p,n,amount){const lost=Math.min(p.hp,amount);p.hp-=lost;this.log('status-damage',{player:p.id,status:n,damage:lost});}
 trainingSpeed(p){return Math.max(0,p.speed+p.tempSpeed-2*this.amount(p,'Laminate')-2*this.amount(p,'Wet Floor')+2*this.amount(p,'Rush Order'));}
 trainingCharacterDefense(p){return Math.max(0,p.def-this.amount(p,'Wet Floor'));}
 trainingAttackPower(attacker,card,amount){return Math.max(0,amount+(this.labAttackPenalty.get(card.instanceId)??0));}
 trainingDamage(attacker,defender,card,base){if(base<=0)return base;let damage=base+this.amount(defender,'Laminate')+this.amount(defender,'Crumpled');const absorbed=Math.min(damage,this.amount(defender,'Barrier'));if(absorbed){damage-=absorbed;this.reduceToken(defender,'Barrier',absorbed);this.log('barrier-absorb',{player:defender.id,amount:absorbed});}if(damage>0){this.removeToken(defender,'Laminate','torn');this.removeToken(defender,'Crumpled','hit');}return damage;}
 beginAttack(playerId,card,action={}){const result=super.beginAttack(playerId,card,action);if(!result||!['reaction','defense'].includes(this.pendingChoice?.kind)||!card)return result;const p=this.players[playerId];if(this.amount(p,'Paper Cut')){this.statusDamage(p,'Paper Cut',this.amount(p,'Paper Cut'));this.reduceToken(p,'Paper Cut');if(p.hp===0){p.hand.splice(p.hand.indexOf(card),1);p.discard.push(card);this.pendingChoice=null;this.checkWinner();this.log('attack-stopped',{player:p.id,card:card.catalogId,reason:'Paper Cut knockout'});return true;}}if(this.amount(p,'Laminate')){this.labAttackPenalty.set(card.instanceId,-2);this.removeToken(p,'Laminate','attack');}return result;}
 resolveAttack(a,d,c,opts={}){try{return super.resolveAttack(a,d,c,opts);}finally{this.labAttackPenalty.delete(c?.instanceId);}}
 startLabTurn(){const p=this.players[this.activePlayer];this.labTurns[p.id]++;const t=this.token(p,'Rush Order');if(t&&!t.drawn){this.draw(p,1);t.drawn=true;this.log('rush-draw',{player:p.id});}}
 advanceAutomaticEvents(){if(this.winner!==null||this.pendingChoice||this.phase!=='Honor')return false;this.labHonor++;for(const p of this.players){if(this.amount(p,'Ink Blot')){this.statusDamage(p,'Ink Blot',this.amount(p,'Ink Blot'));this.reduceToken(p,'Ink Blot');}const burn=this.token(p,'Scorch');if(burn){this.statusDamage(p,'Scorch',burn.stacks);if(--burn.ticks===0)this.removeToken(p,'Scorch','expired');}}if(this.players.every(p=>p.hp===0)){this.winner=-1;this.reason='simultaneous laboratory status knockout';this.status='complete';return true;}if(this.checkWinner())return true;const done=super.advanceAutomaticEvents();if(done&&this.phase==='Initiate')this.startLabTurn();return done;}
 finishTurn(){super.finishTurn();if(this.winner===null&&this.phase==='Initiate')this.startLabTurn();}
 hide(p){super.hide(p);for(const [name,t] of this.tokens(p)){if(name!=='Scorch'&&name!=='Ink Blot'&&t.expiresAt<=this.labTurns[p.id])this.removeToken(p,name,'expired');}}
}
export function addFixture(game,seat,card){if(game.pendingChoice||game.winner!==null)throw Error('Finish the current decision or reset before adding a fixture.');if(!playable(card))throw Error('Use the setup action for this card family.');const instance=game.cardInstance(card);game.players[seat].hand.push(instance);game.log('add-card',{player:seat,card:card.catalogId,instance:instance.instanceId});return instance;}
export function chooseDummyAction(game,config){const p=game.players[1],legal=game.getLegalActions(1);if(config.attack&&game.phase==='Yell'&&p.attackCount<config.count){const a=legal.find(a=>{const c=p.hand.find(c=>c.instanceId===a.cardId);return a.type==='play-attack'&&c&&(!config.attackId||c.catalogId===config.attackId)&&cardZoneMatches(c,config.zone);});if(a){const c=p.hand.find(c=>c.instanceId===a.cardId);return {...a,zone:c.zone==='Any'?(config.zone==='Any'?'Mid':config.zone):c.zone};}}return legal.find(a=>a.type==='pass'||a.type==='hide')??null;}
export function chooseDummyChoice(game,config){const pending=game.pendingChoice,opts=pending.options,p=game.players[1],pass=opts.find(o=>o.id==='pass');if(pending.kind==='reaction')return pass?.id??opts[0]?.id;if(pending.kind==='defense'){if(config.defense==='none')return pass?.id;if(config.defense==='fixed')return opts.find(o=>p.hand.some(c=>c.instanceId===o.id&&c.catalogId===config.defenseId))?.id??pass?.id;}const fallback=game.defaultChoice()?.optionId;return opts.find(o=>o.id===fallback)?.id??opts[0]?.id;}
export function supplyDummyAttack(game,config){const p=game.players[1];if(!config.attack||game.pendingChoice||game.activePlayer!==1||game.phase!=='Yell'||p.attackCount>=config.count)return;const matches=c=>isAttack(c)&&(!config.attackId||c.catalogId===config.attackId)&&cardZoneMatches(c,config.zone);if(p.hand.some(matches))return;const card=game.data.cards.find(c=>matches(c)&&c.cardType==='Starter')??game.data.cards.find(c=>matches(c)&&playable(c));if(card)addFixture(game,1,card);}
export function supplyDummyDefense(game,config){if(config.defense!=='fixed'||!config.defenseId||game.pendingChoice)return;const p=game.players[1],c=game.data.byId.get(config.defenseId);if(c&&isDefense(c)&&!p.hand.some(x=>x.catalogId===c.catalogId))addFixture(game,1,c);}
