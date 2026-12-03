import React from 'react';
import {conditionArt,momentArt,svgMarkup,splitPresentation} from './art.mjs';
import './director.css';
export {splitPresentation};
export function DirectorFx({conditions,moments,art,motion}){
 if(motion==='off')return null;
 const active=conditions.map(e=>({...e,...conditionArt(e.id,e.stacks)}));
 // Only the latest moment per effect. Keys are stable across unrelated state changes.
 const recent=[...new Map(moments.map(e=>[e.effect,e])).values()];
 const arriving=e=>motion==='full'&&recent.some(m=>m.effect===e.id&&['applied','stacked'].includes(m.kind));
 const style=art?{'--pf-fighter-mask':`url(${JSON.stringify(art)})`}:{};
 return <div className="pf-director-fx" style={style} aria-hidden="true">
  {active.filter(e=>e.masked).map(e=><span key={'masked-'+e.id} className={'pf-ambient'+(art?' pf-masked-holder':'')+(arriving(e)?' is-arriving':'')} dangerouslySetInnerHTML={{__html:svgMarkup(e.masked)}}/>)}
  {active.filter(e=>e.free).map(e=><span key={'free-'+e.id} className={'pf-ambient'+(arriving(e)?' is-arriving':'')} dangerouslySetInnerHTML={{__html:svgMarkup(e.free,'pf-free')}}/>)}
  {motion==='full'&&recent.map(e=><span className="pf-moment" key={`${e.index}:${e.effect}:${e.kind}`} dangerouslySetInnerHTML={{__html:svgMarkup(momentArt(e),'pf-event')}}/>)}
 </div>;
}
