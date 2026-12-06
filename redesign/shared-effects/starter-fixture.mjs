// Test-only overlay. The production loader intentionally retains canonical starters.
// This fixture changes no engine code and does not establish live-game integration.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {loadGameData} from '../../engine/rules-loader.mjs';
import {createSecondPrintingData,SecondPrintingGame} from '../../engine/second-printing-game.mjs';
import {validate} from './standard.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const base=await loadGameData();
const pack={cards:read('../../content/editions/second-printing/cards.json').cards,programs:read('../../content/editions/second-printing/effects.json').programs,statuses:read('../../content/editions/second-printing/statuses.json')};
export const data=createSecondPrintingData(base,pack);
export const starters=read('./starter-cards.json');
for(const design of starters){
 const card=data.byId.get(design.catalogId);
 assert.equal(card.cardType,'Starter');
 Object.assign(card,{subtype:design.subtype,designType:design.subtype,focusValue:design.focusValue,stats:{...design.stats},zone:design.zone??'—',tags:[...design.tags],rulesText:validate(design).text});
 card.details={...card.details,Type:design.subtype};
 data.cardEffectById.set(card.catalogId,{name:card.name,effects:[]});
 data.cardEffects.cards[card.catalogId]={name:card.name,effects:[]};
 if(design.abilities.length)data.secondPrinting.programs.set(card.catalogId,validate(design).effectProgram);
}
const fighters=base.cards.filter(c=>c.cardType==='Character');
export function createGame(seed=7){return new SecondPrintingGame(data,{seed,characters:[fighters[0],fighters[1]]});}
export function scenario(seed=7){
 const game=createGame(seed);
 for(const p of game.players)p.deck.push(...p.hand.splice(0));
 for(let i=0;game.phase!=='Yell'&&i<20;i++){if(game.phase==='Honor')game.advanceAutomaticEvents();else game.applyAction({type:'pass',playerId:game.activePlayer});}
 assert.equal(game.phase,'Yell');
 const me=game.players[game.activePlayer],them=game.opponentOf(me);
 me.atk=0;them.def=0;
 return {game,me,them};
}
export function give(game,seat,n){const id=typeof n==='number'?'DDB-STA-CORE-'+String(n).padStart(3,'0'):n;const card=game.cardInstance(data.byId.get(id));game.players[seat].hand.push(card);return card;}
export function settle(game,{defense=null,pick=null}={}){
 for(let i=0;game.pendingChoice&&i<30;i++){
  const p=game.pendingChoice;
  const option=['defense','reaction'].includes(p.kind)?p.options.find(o=>o.id===defense)??p.options.find(o=>o.id==='pass'):p.options.find(o=>pick&&pick.test(o.label??''))??p.options[0];
  assert.ok(option,'An available choice is required');assert.ok(game.resolveChoice({optionId:option.id}));
 }
 assert.equal(game.pendingChoice,null);
}
export function attack(game,card,options={}){assert.ok(game.applyAction({type:'play-attack',playerId:game.activePlayer,cardId:card.instanceId}));settle(game,options);}
export const lastAttack=game=>[...game.events].reverse().find(e=>e.type==='attack');
