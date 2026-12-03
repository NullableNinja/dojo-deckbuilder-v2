export const categories=[
 ['Attack','attacks','Attacks',83,'attacks'],['Defense','defenses','Defenses',53,'defenses'],
 ['Kata','katas','Katas',68,'katas'],['Weapon','weapons','Weapons',69,'weapons'],
 ['Defense Equipment','armor','Armor & Shields',49,'defense-equipment'],['Gear','gear','Gear',26,'gear'],
 ['Consumable','consumables','Consumables',71,'consumables'],['Reaction Item','reactions','Reaction Items',15,'reactions'],
 ['Learned Combo','combos','Learned Combos',59,'combos'],['Location','locations','Locations',56,'locations'],
 ['Starter','starters','Starters',11,'starters'],['Boss Profile','boss-profiles','Boss Profiles',10,'bosses'],
 ['Boss Stage','boss-stages','Boss Stages',3,'bosses'],['Boss Attack','boss-attacks','Boss Attacks',20,'bosses'],
 ['Boss Defense','boss-defenses','Boss Defenses',6,'bosses'],['Boss Technique','boss-techniques','Boss Techniques',6,'bosses'],
 ['Fighter','fighters','Retained Fighters',41,'characters'],
].map(([sourceCategory,folder,label,expected,assetFolder])=>({sourceCategory,folder,label,expected,assetFolder}));
export const categoryFor=category=>categories.find(c=>c.sourceCategory===category);
