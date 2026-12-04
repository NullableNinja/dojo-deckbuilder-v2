// What the engine can execute of the combat-v3 effect programs (Second Printing). The build script checks every card
// against this list: a card "runs" only when every trigger, action, target, status, condition kind and custom resolver in its
// program is listed here. Phases 3 and 4 of docs/second-printing-plan.md fill these sets as the interpreter learns
// each piece, always with a test. Nothing is listed until it actually runs.
export const EFFECT_CAPABILITIES = {
  triggers: [],
  actions: [],
  targets: [],
  statuses: [],
  conditions: [],
  resolvers: [],
};
