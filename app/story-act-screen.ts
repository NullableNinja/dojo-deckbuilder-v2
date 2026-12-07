// Which screen an act shows (#campaigns/story/<act>), decided in one pure place so the page component stays a switch
// and Node tests can check every branch: a locked act, the board of an active run, an Outtake, a run report, a run
// in another act, a ruling due, or the start screen (begin the act, replay a filed act, or one side testimony as a
// one-page run). Also the map's per-page state. Framework-free.
import { actState, nextPage, sideUnlocked, type ActId, type Facts, type StoryRun, type StorySave } from "./story-mode.ts";
import { pathCampaigns } from "./story-mode-data.ts";

export type StartMode = "begin" | "replay" | "one-page";
export type ActScreen =
  | { kind: "locked" }
  | { kind: "board"; run: StoryRun }
  | { kind: "outtake"; run: StoryRun }
  | { kind: "report"; run: StoryRun }
  | { kind: "elsewhere"; run: StoryRun }
  | { kind: "ruling" }
  | { kind: "start"; mode: StartMode; page: string | null };

/** What the page asked for: a side testimony picked on a filed act's map, or a replay picked from its run report. */
export type ActIntent = { side?: string | null; replaying?: boolean };

/**
 * The act's screen. A filed run shows its report until the player asks for a side testimony or a replay; a run in
 * another act blocks a new one here (a run spans one act); a filed act starts a replay or a one-page side run.
 */
export function actScreen(save: StorySave, facts: Facts, act: ActId, intent: ActIntent = {}): ActScreen {
  const state = actState(act, save, facts);
  if (state === "locked") return { kind: "locked" };
  const run = save.run && save.run.act === act ? save.run : null;
  if (run?.status === "active") return { kind: "board", run };
  if (run?.status === "out") return { kind: "outtake", run };
  if (run?.status === "filed" && !intent.side && !intent.replaying) return { kind: "report", run };
  if (save.run && save.run.act !== act && save.run.status === "active") return { kind: "elsewhere", run: save.run };
  if (state === "ruling-due") return { kind: "ruling" };
  if (state !== "filed") return { kind: "start", mode: "begin", page: nextPage(save, facts, act) };
  if (intent.side) return { kind: "start", mode: "one-page", page: intent.side };
  return { kind: "start", mode: "replay", page: pathCampaigns(save.settings.path).find((campaign) => campaign.act === act)?.id ?? null };
}

export type MapPageState = "filed" | "here" | "next" | "ahead" | "locked";

/** A page's place on an act's map. "Next" only in an act being played (open, or with its ruling due). */
export function mapPageState(
  id: string, side: boolean,
  where: { act: ReturnType<typeof actState>; filed: string[]; run: StoryRun | null; upcoming: string | null; facts: Pick<Facts, "complete"> },
): MapPageState {
  if (where.filed.includes(id)) return "filed";
  if (where.run?.status === "active" && where.run.page === id) return "here";
  if (side && !sideUnlocked(id, where.facts)) return "locked";
  return id === where.upcoming && (where.act === "open" || where.act === "ruling-due") ? "next" : "ahead";
}
