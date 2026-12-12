// The verdict under a special match's result certificate, by event kind (app/match-events.ts names the kinds).
// Each entry turns the finished match into its event's own receipt: the Daily Bout's score, a Case File's verdict,
// a campaign chapter, a Story Mode board bout, a Corporate Ladder bout, the Quarterly Review's damage, a Job Board contract.
import { Suspense, type ReactNode } from "react";
import { matchIdFor } from "./career";
import { CaseVerdict } from "./case-verdict";
import { DailyReceipt } from "./daily-bout-ui";
import { ExamVerdict } from "./exam-verdict";
import { lazyWithRetry } from "./lazy-with-retry";
import type { EngineGame, SessionSetup } from "./engine-session";
import type { FiledMatch } from "./match-filing";
import type { CaseFiling, ContractFiling, LadderFiling } from "./match-kind-filers";
import { FieldTestVerdict } from "./field-test-verdict";
import { knockoutHp } from "./spare-uniform";
import { JobVerdict } from "./job-verdict";
import { OrientationDiploma } from "./orientation-diploma";
import { QuarterlyVerdict } from "./quarterly-review-panel";
import { StoryVerdict } from "./story-runner";

// Story Mode's verdict files the bout into its run, which needs the run module and its data: loaded only when a Story
// Mode bout ends, so the mat's chunk stays light.
const StoryModeVerdict = lazyWithRetry(() => import("./story-mode-verdict"));

/**
 * What a verdict knows: the finished game, its setup, the human seat, a stable id for this result, and what was filed
 * the moment the match ended (app/match-filing.ts), which the verdict shows instead of filing again.
 */
type Finished = { game: EngineGame; setup: SessionSetup; human: number; resultId: string; id: string; held: boolean; assisted: boolean; filed: FiledMatch | null };
const VERDICTS: Record<string, (match: Finished) => ReactNode> = {
  daily: ({ game, setup, assisted, filed }) => <DailyReceipt game={game} setup={setup} assisted={assisted} official={filed?.daily?.official} />,
  orientation: ({ game, human }) => <OrientationDiploma won={game.winner === human} />,
  case: ({ game, human, id, filed }) => <CaseVerdict game={game} caseId={id} won={game.winner === human} filed={filed?.event as CaseFiling | undefined} />,
  story: ({ game, human, id, held }) => <StoryVerdict game={game} eventId={id} won={game.winner === human} held={held} />,
  "story-mode": ({ game, setup, human, id }) => <Suspense fallback={null}><StoryModeVerdict game={game} setup={setup} human={human} eventId={id} /></Suspense>,
  "field-test": ({ game, setup, human, id, filed }) => <FieldTestVerdict eventId={id} opponentId={setup.fighters[1]} won={game.winner === human} hpAfter={game.players[human].hp} opponentHpAfter={knockoutHp(game.players as { hp?: number; isBoss?: boolean }[], human)} filed={filed?.event as LadderFiling | undefined} />,
  weekly: ({ game, setup, resultId, id }) => <QuarterlyVerdict week={id} damage={Math.max(0, game.players[1].maxHp - game.players[1].hp)} fighterId={setup.fighters[0]} resultId={resultId} />,
  exam: ({ game, human, resultId, id }) => <ExamVerdict examinerId={id} won={game.winner === human} resultId={resultId} />,
  contract: ({ game, setup, human, resultId, id, filed }) => <JobVerdict eventId={id} won={game.winner === human} resultId={resultId} fighterId={setup.fighters[0]} filed={filed?.event as ContractFiling | undefined} />,
};
// Kinds whose verdict needs no event id.
const NEEDS_NO_ID = new Set(["daily", "orientation"]);

/**
 * The verdict for a finished special match, or null for an ordinary one. `decisions` makes the result id unique.
 * `held` is true while something else is still on top of the result (the payroll pop-up): scenes wait for it.
 */
/**
 * `assisted`: Auto played some of the player's turns (the Daily Bout marks its score Assisted). `filed`: what the mat
 * filed when the match ended; a verdict files for itself only when it is absent.
 */
export function EventVerdict({ game, setup, human, decisions, held = false, assisted = false, filed = null }: { game: EngineGame; setup: SessionSetup; human: number; decisions: number; held?: boolean; assisted?: boolean; filed?: FiledMatch | null }) {
  const kind = setup.event?.kind;
  // The mat has already noted this result (app/finished-bouts.ts), so it survives a verdict that fails to load.
  const verdict = kind ? VERDICTS[kind] : undefined;
  const id = setup.event?.id ?? "";
  if (!verdict || (!id && !NEEDS_NO_ID.has(kind!))) return null;
  return <>{verdict({ game, setup, human, resultId: `${matchIdFor(setup)}:${decisions}`, id, held, assisted, filed })}</>;
}
