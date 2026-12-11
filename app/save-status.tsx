// Your saves: how safe the save is on this device, and the pre-Dec-3 rescue. Shown above the save file and transfer
// code (app/profile-save.tsx), behind the Field Agent menu.
import { useEffect, useState } from "react";
import { careerStore } from "./career";
import { cloudEnabled } from "./cloud-config";
import type { ToastInput } from "./paper-toast-context";
import { findLegacySave, rescueLegacySave, declineLegacySave, type RescueOffer } from "./save-rescue";
import { protectionStatus, requestProtection, type Protection } from "./save-protection";
import { saveStorage } from "./save-store";

const PROTECTION_COPY: Record<Protection, { stamp: string; line: string }> = {
  protected: { stamp: "Protected", line: "This browser has promised to keep your save, even when space runs low." },
  "best-effort": { stamp: "Not protected yet", line: "Your browser may clear this save if space runs low. Installing the app usually protects it." },
  unsupported: { stamp: "Unknown", line: "This browser does not say whether it will keep your save." },
};

export function DeviceSaveStatus({ onToast }: { onToast: (toast: ToastInput) => void }) {
  const [protection, setProtection] = useState<Protection | null>(null);
  useEffect(() => { let live = true; protectionStatus().then((answer) => { if (live) setProtection(answer); }); return () => { live = false; }; }, []);
  const ask = async () => {
    const answer = await requestProtection();
    setProtection(answer);
    onToast(answer === "protected"
      ? { kind: "stamp", eyebrow: "Your saves", title: "Save protected", message: "This browser will keep it, even when space runs low.", duration: 3200 }
      : { kind: "note", eyebrow: "Your saves", title: "The browser said not yet", message: "Browsers decide by how often you visit. Installing the app, a save file or signing in keeps it safe meanwhile.", duration: 5200 });
  };
  const copy = protection ? PROTECTION_COPY[protection] : null;
  return <article className="save-card save-status" aria-labelledby="save-status-title">
    <h3 id="save-status-title">On this device</h3>
    <p className="save-status-line" aria-live="polite">{copy ? <><b className="save-status-stamp" data-state={protection}>{copy.stamp}</b> {copy.line}</> : "Checking with the browser…"}</p>
    {protection === "best-effort" && <div className="save-actions"><button type="button" className="button ghost" onClick={ask}>Ask the browser to keep it</button></div>}
    <p>A second copy waits in this browser's own database and comes back by itself if the main copy is cleared. Neither copy survives "clear site data", a private window or Safari's seven-day rule: for those, keep a save file{cloudEnabled ? " or sign in" : ""}.</p>
  </article>;
}

const offerSummary = (offer: RescueOffer) => offer.level !== null
  ? `Clearance Level ${offer.level}, ${offer.merit?.toLocaleString()} Merit and ${offer.wins} ${offer.wins === 1 ? "win" : "wins"}, plus ${offer.records.length - 1} other ${offer.records.length === 2 ? "record" : "records"}`
  : `${offer.records.length} ${offer.records.length === 1 ? "record" : "records"} (settings and progress)`;

/** The older save from before the Dec 3 update, offered once; nothing happens without a yes. */
export function LegacyRescue({ onToast }: { onToast: (toast: ToastInput) => void }) {
  const [offer, setOffer] = useState(() => findLegacySave(saveStorage));
  if (!offer) return null;
  const bringBack = () => {
    try {
      rescueLegacySave(saveStorage, (career) => careerStore.importState(career));
      window.location.reload();
    } catch {
      onToast({ kind: "warning", eyebrow: "Your saves", title: "That did not finish", message: "This browser ran out of room. Nothing was removed; try again after making space.", duration: 5200 });
    }
  };
  const decline = () => { try { declineLegacySave(saveStorage); } catch { /* storage blocked: it asks again next visit */ } setOffer(null); };
  return <article className="save-card save-rescue" aria-labelledby="save-rescue-title">
    <span className="save-rescue-stamp" aria-hidden="true">Found</span>
    <h3 id="save-rescue-title">An older save on this browser</h3>
    <p>An update on December 3 stored saves under new names and left the old ones behind. We found one: {offerSummary(offer)}. Bring it back? Your current career is merged with it, so nothing is lost either way, and other records are only filled in where this browser has none.</p>
    <div className="save-actions"><button type="button" className="button primary" onClick={bringBack}>Bring it back</button><button type="button" className="button ghost" onClick={decline}>Leave it</button></div>
  </article>;
}
