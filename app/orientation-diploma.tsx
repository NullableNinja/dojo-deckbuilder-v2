// Orientation Day's graduation: the Certificate of Orientation on the result, and where to go next. The match itself
// is taught by the first-match spotlight tour (app/tour); the engine plays a normal Quick Duel underneath.
import { useEffect } from "react";
import { completeOrientation } from "./orientation-launch.ts";
import { launchDailyBout } from "./daily-launch.ts";
import { navigate } from "./routing";
import "./orientation.css";

/** On the result certificate: the Certificate of Orientation and where to go next. */
export function OrientationDiploma({ won }: { won: boolean }) {
  useEffect(() => completeOrientation(won), [won]);
  return <section className="orientation-diploma" aria-labelledby="orientation-diploma-title">
    <span className="orientation-diploma-seal" aria-hidden="true">ORIENTED</span>
    <div>
      <span className="eyebrow">Department of Competitive Safety · Form OR-1</span>
      <h3 id="orientation-diploma-title">Certificate of Orientation</h3>
      <p>{won ? "You knocked out the Crash Test Dummy on your first day. The literature has advanced." : "The Dummy won, which is what Dummies are for. You know the whole round now, and that is the point of Orientation Day."}</p>
      <div className="orientation-next">
        <button type="button" className="button primary" onClick={() => launchDailyBout()}>Fight today's Daily Bout</button>
        <button type="button" className="button ghost" onClick={() => navigate({ page: "cards" })}>Browse the cards</button>
      </div>
    </div>
  </section>;
}
