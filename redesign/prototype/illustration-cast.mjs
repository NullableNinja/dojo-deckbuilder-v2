// Illustration performers only. None of these entries is a catalog/game card.
export const illustrationCast = {
  status: 'Concepts for discussion. Alice/Bob are the proposed human pair; full names are working suggestions.',
  frame: 'Retain the hybrid frame the user likes; changing the cast does not change its layout.',
  scope: 'These performers appear only in card illustrations. They have no stats, abilities, rank progression or roster entries. The 41 playable fighters remain unchanged.',
  actors: [
    {
      id: 'ILL-ALICE', name: 'Alice', formalName: 'Alice Reed', namingStatus: 'Working full-name proposal',
      file: 'art/cast/alice-master-v1.png', kind: 'human',
      identity: 'Lean adult woman, warm medium-brown skin, dark curled high puff, ivory gi with slate-teal sleeves and trousers, plain rust-red sash, charcoal training shoes.',
      role: 'Expressive technique and reaction scenes; earnest, agile, occasionally overconfident. Can be attacker or defender.',
    },
    {
      id: 'ILL-BOB', name: 'Bob', formalName: 'Robert “Bob” Ledger', namingStatus: 'Working full-name proposal',
      file: 'art/cast/bob-master-v1.png', kind: 'human',
      identity: 'Broad stocky adult man, warm light-tan skin, short wavy chestnut hair, clean-shaven face, brick-red gi, navy trousers, plain ivory sash, charcoal shoes.',
      role: 'Equipment, defense, and physical-comedy scenes; confident and sturdy. Rotate attacker/defender roles with Alice.',
    },
    {
      id: 'ILL-DUMMY', name: 'Paper dummy', formalName: null, namingStatus: 'Descriptive prop label',
      file: 'art/cast/paper-dummy-master-v1.png', kind: 'training prop',
      identity: 'Blank cream form-stack head with punched-paper eyes and a folded mouth, manila accordion torso, brass binder clips, charcoal post and square base; no arms, legs, costume or belt.',
      role: 'Impact targets, hazards, and reaction gags when the prop should carry the joke.',
    },
    {
      id: 'ILL-FORM', name: 'Anonymous form', formalName: null, namingStatus: 'Descriptive instructional label',
      file: 'art/cast/anonymous-form-master-v1.png', kind: 'instructional figure',
      identity: 'Featureless ivory oval head, pale gray articulated paper body, mitten-like hands and flat feet, no face, hair, costume identity or sash.',
      role: 'Kata, position, and Combo diagrams when a clear body line matters more than personality.',
    },
  ],
  usage: [
    { family: 'Attack / Defense / Reaction Item', mode: 'Alice and Bob for expression and interaction; paper dummy for clear impact demonstrations.' },
    { family: 'Kata / Learned Combo', mode: 'Anonymous form for readable sequence diagrams; human performers when the card’s joke benefits from an expression.' },
    { family: 'Weapon / Gear / Consumable', mode: 'Object-first hero art. Add a human or anonymous hand only when grip, use, or the joke needs it.' },
    { family: 'Armor', mode: 'A human demonstrator when the worn slot or bulk must be shown; object-first otherwise.' },
    { family: 'Location', mode: 'Environment-first. Use a small recurring performer for scale or a background gag only when useful.' },
  ],
};
