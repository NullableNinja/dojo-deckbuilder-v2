// Story Mode's words as scenes: Box[] (content/story/story-mode.json) to the StoryScript the existing scene player
// plays (app/story-runner.tsx StoryScene). Text only (decision 205): the narrator's two registers are labelled "The
// Night Book" and "The Minutes" by the scene player; printed transcripts carry their "Cassette transcript" label as
// the speaker line; spoken lines name their speaker. Pure.
import speakers from "../content/story/speakers.json" with { type: "json" };
import type { Beat } from "./living-dojo.ts";
import type { Box } from "./story-mode-data.ts";

/** Speakers who are not fighters (no Character card), by the speaker id the data uses: the story's own cast list, and the Auditor. */
const SPEAKER_NAMES: Record<string, string> = {
  ...Object.fromEntries((speakers as { speakers: { id: string; name: string }[] }).speakers.map((entry) => [entry.id, entry.name])),
  "NPC-TEMP-AUDITOR": "The Temporary Auditor",
};
/** A speaker's printed name, when they are not a fighter. */
export const speakerName = (id: string) => SPEAKER_NAMES[id] ?? null;
const TRANSCRIPT = /^(Cassette transcript|Phone transcript|Transcript)\s*:\s*/i;

/** One box as a beat: narration (no speaker) in its register, or a line with its speaker. */
export function boxToBeat(box: Box, index: number, sceneId: string): Beat {
  const id = `${sceneId}:${index}`;
  if (box.delivery === "transcript") {
    const label = box.text.match(TRANSCRIPT)?.[1] ?? "Transcript";
    return { id, kind: "line", text: box.text.replace(TRANSCRIPT, ""), speakerId: null, speakerName: label, delivery: "transcript" };
  }
  if (box.speakerId) return { id, kind: "line", text: box.text, speakerId: box.speakerId, speakerName: SPEAKER_NAMES[box.speakerId] ?? null, delivery: box.delivery ?? "spoken" };
  return { id, kind: "narration", text: box.text, speakerId: null, delivery: box.delivery ?? "night_book" };
}

/** A scene from boxes: an intertitle (optional) and one beat per box. Drafts and unmet conditions are already filtered. */
export function boxesToScript(boxes: Box[], { sceneId, title, kicker }: { sceneId: string; title?: string; kicker?: string }) {
  return { ...(title ? { intertitle: title, kicker } : {}), beats: boxes.map((box, index) => boxToBeat(box, index, sceneId)) };
}

/** Whether a scene would show anything (an empty scene is skipped, never shown blank). */
export const hasWords = (boxes: Box[]) => boxes.some((box) => box.text.trim().length > 0);
