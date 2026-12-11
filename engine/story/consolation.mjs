// What a lost chapter still pays (the M1 review's "a run is never wasted"). The run proposes its consolation when it
// ends in a loss; the Saga files it (saga.mjs): a share of the XP earned becomes a head start on the next try of the
// same chapter, a boss reached earns a Spare Uniform for that try, the chapter's first-clear Forge material earns a
// shard toward the protagonist's next one (a few shards per chapter, until it is cleared), and the chapter's Torn Page,
// when its content has one, goes on the Corkboard. Pure; the numbers are the package's `rules.consolation`.

/** The Forge material a chapter pays on its first clear (content names it; the engine only reads the reward). */
export const forgeMaterialOf = (chapter) => (chapter.rewards?.firstClear ?? []).find((reward) => reward.kind === "forgeMaterial")?.id ?? null;

/** The consolation a lost run proposes: always the XP head start, and whatever else the run earned. */
export function consolationFor(env, state) {
  const rules = env.pkg.rules.consolation;
  const chapter = env.pkg.chapters.get(state.chapterId);
  const reachedBoss = state.bouts.some((bout) => bout.kind === "boss");
  return {
    xp: Math.max(1, Math.min(rules.xpMax, Math.floor(state.xp * rules.xpShare))),
    spareUniforms: reachedBoss ? rules.retryAfterBoss : 0,
    shard: forgeMaterialOf(chapter) ? { material: forgeMaterialOf(chapter), amount: 1 } : null,
    tornPage: chapter.consolation?.tornPage ?? null,
  };
}

/** What a next try of a chapter starts with, from the consolation the Saga kept: XP and extra Spare Uniforms. */
export const retryFrom = (consolation) => (consolation ? { xp: consolation.xp ?? 0, spareUniforms: consolation.spareUniforms ?? 0 } : null);
