// The Play setup's "My upgrades" row (Step 3, Table), beside the Forge Five: whether the upgrades the player's
// Gold Stars bought (Field Commendations, refined cards) play in this match, as a 44 px switch, with what this
// fighter carries and a link to the Forge's Upgrade a fighter screen. The switch lives in the Workshop record, never in Settings.
import { Switch } from "./play-setup-parts";
import { navigate } from "./routing";
import { fighterCommendation, paidUpgrades, setUpgradesOn } from "./workshop";
import { useCareer } from "./use-career";
import { commitWorkshop, useWorkshop } from "./workshop-store";
import { upgradesSitOut } from "./workshop-table";
import type { Edition } from "./editions";

export function UpgradesRow({ fighterId, edition }: { fighterId: string; edition: Edition }) {
  const workshop = useWorkshop();
  // What a match carries: only the upgrades this career's Gold Stars paid for (app/workshop.ts paidUpgrades).
  const paid = { ...workshop, ...paidUpgrades(workshop, useCareer().state) };
  const commendation = fighterCommendation(paid, fighterId);
  const refined = paid.refinements.length;
  const reason = upgradesSitOut("play", { ...paid, upgradesOn: true });
  const carried = [commendation ? `Field Commendation: ${commendation.label}` : "No Field Commendation for this fighter", refined ? `${refined} refined ${refined === 1 ? "card" : "cards"}${edition === "second-printing" ? " (First Printing matches only)" : ""}` : null].filter(Boolean).join(" · ");
  const description = reason === "none" ? "Spend Gold Stars in the Card Forge's Workshop: a fighter upgrade or a refined card." : `${carried}. Off: a printed-stat match.`;
  return <div className="play-forge-five">
    <Switch label="My upgrades" description={description} checked={workshop.upgradesOn && !reason} disabled={Boolean(reason)} onChange={(on) => commitWorkshop(setUpgradesOn(workshop, on))} />
    <button type="button" className="text-link play-forge-five__edit" onClick={() => navigate({ page: "forge", screen: "fighter", fighterId })}>Upgrade a fighter →</button>
  </div>;
}
