const prefixes={KAT:'K',WPN:'W',DEQ:'E',GEA:'G',CON:'C',RIT:'R',CMB:'M',LOC:'L',STA:'S',BPR:'BP',BST:'BS',BAT:'BA',BDF:'BD',BTQ:'BT'};
export const draft=fields=>{
 const m=fields.sourceCatalogId?.match(/^DDB-([A-Z]+)-(CORE|PPR)-(\d+)$/);
 if(!m||!prefixes[m[1]])throw Error('Unknown design source '+fields.sourceCatalogId);
 return {id:`PF-${prefixes[m[1]]}${m[2]==='PPR'?'P':''}${m[3]}`,artFile:fields.sourceCatalogId.toLowerCase()+'__art-v1.png',reviewStatus:'Individually authored full-library proposal; match balance and runtime unverified',...fields};
};
export const fromPrototype=c=>({...c,approvedPrototype:true,prototypeArtFile:c.artFile,reviewStatus:'Earlier inspected prototype carried forward; match balance and runtime unverified'});
