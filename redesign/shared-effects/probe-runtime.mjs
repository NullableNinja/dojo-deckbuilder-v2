import {inspectProgram} from '../../engine/effect-program.mjs';
const limit={per:'turn',count:1,scope:'playerAndCatalog'};
const cases={
 followup:[{trigger:'onAttackDeclared',action:'modifyAttackPower',amount:1,target:'self',duration:'thisStrike',conditions:[{kind:'firstAttack',value:false}],limit}],
 jab:[{trigger:'onHit',action:'draw',amount:1,target:'self',limit}],
 shin:[{trigger:'onHit',action:'applyStatus',status:'Crumpled',amount:1,target:'opponent',limit}],
 breath:[{trigger:'onPlay',action:'heal',amount:1,target:'self',limit},{trigger:'onPlay',action:'modifyAttackPower',amount:1,target:'self',duration:'nextAttackThisTurnFirstStrike',limit}],
 center:[{trigger:'onBlock',action:'modifyAttackPower',amount:1,target:'self',duration:'nextAttackThisTurnFirstStrike',limit}],
 cover:[{trigger:'onDefenseDeclared',action:'choice',target:'self',options:[{label:'Brace',costs:[],effects:[{action:'modifyGuard',target:'self',amount:1,duration:'thisStrike'}]},{label:'Find an opening',costs:[],effects:[{action:'draw',target:'self',amount:1}]}],limit}],
 footwork:[{trigger:'onPlay',action:'applyStatus',status:'Rush Order',amount:1,target:'self',limit}],
 high:[{trigger:'onBlock',action:'loseHP',amount:1,target:'opponent',limit}],
 low:[{trigger:'onBlock',action:'conditional',then:[{action:'discard',amount:1,target:'self',options:{from:'hand',controllerChooses:true,ifAble:true}},{action:'draw',amount:1,target:'self'}],limit:{per:'round',count:1,scope:'playerAndCatalog'}}],
 wild:[{trigger:'onAttackDeclared',action:'choice',target:'self',options:[{label:'Buying power',costs:[],effects:[{action:'gainFocus',target:'self',amount:1}]},{label:'Swing power',costs:[],effects:[{action:'modifyAttackPower',target:'self',amount:1,duration:'thisStrike'}]}],limit}],
};
for(const [name,p]of Object.entries(cases))console.log(JSON.stringify({name,blockers:inspectProgram(p)}));
