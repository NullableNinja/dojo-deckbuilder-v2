// Checks content/story/story-mode.json (scripts/story-mode-check.mjs). Prints one line per problem; exits 1 on errors.
//   npm run story:check
import { readFileSync } from "node:fs";
import { loadStoryModeContext, storyModeProblems } from "./story-mode-check.mjs";

const data = JSON.parse(readFileSync("content/story/story-mode.json", "utf8"));
const { errors, warnings } = storyModeProblems(data, loadStoryModeContext("."));
for (const line of errors) console.log(`error ${line}`);
for (const line of warnings) console.log(`warning ${line}`);
console.log(`Story Mode data: ${data.campaigns.length} campaigns, ${data.encounters.length} encounters, ${data.specialEvents.length} special events; ${errors.length} error${errors.length === 1 ? "" : "s"}, ${warnings.length} warning${warnings.length === 1 ? "" : "s"}.`);
process.exitCode = errors.length ? 1 : 0;
