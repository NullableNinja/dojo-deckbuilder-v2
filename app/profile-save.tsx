// Personal settings: "Your save". Download or share a save file, copy a transfer code (with a QR when it fits), load
// either one, and restore an automatic backup. Everything stays on the player's devices; nothing is uploaded.
import { useEffect, useRef, useState } from "react";
import { bundleFromFile, bundleToFile, collectBundle, decodeTransfer, describeBundle, encodeTransfer, listBackups, loadBundle, saveBackup, saveFileName, type Backup, type ProfileBundle } from "./profile-bundle";
import type { ToastInput } from "./paper-toast-context";
import { CloudAccount } from "./cloud-account";
import { cloudEnabled, framedPage } from "./cloud-config";
import { DeviceSaveStatus, LegacyRescue } from "./save-status";
import "./profile-save.css";
import { SettingRow, SettingsRows } from "./setting-rows";
import { saveStorage } from "./save-store.ts";

const QR_LIMIT = 2800;
const BACKUP_REASONS: Record<Backup["reason"], string> = { daily: "Daily", "before-load": "Before loading a save", "before-sync": "Before syncing" };
/** A link that opens this site with the code ready to load (what the QR carries). */
const saveLink = (code: string) => `${window.location.origin}${window.location.pathname}#save/${code}`;
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function QrCode({ text }: { text: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let live = true;
    import("qrcode-generator").then(({ default: qrcode }) => {
      const qr = qrcode(0, "L");
      qr.addData(text, "Byte");
      qr.make();
      if (live) setSvg(qr.createSvgTag({ cellSize: 3, margin: 2, scalable: true }));
    });
    return () => { live = false; };
  }, [text]);
  return <div className="save-qr" role="img" aria-label="QR code of your transfer code" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** `initialCode`: a transfer code from a #save/<code> link (a scanned QR): checked at once, ready to load. */
export function ProfileSave({ onToast, initialCode }: { onToast: (toast: ToastInput) => void; initialCode?: string }) {
  const [code, setCode] = useState("");
  const [incoming, setIncoming] = useState("");
  const [pending, setPending] = useState<{ bundle: ProfileBundle; source: string } | null>(null);
  const [backups, setBackups] = useState<Backup[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { listBackups().then(setBackups); }, []);
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!initialCode) return;
    setIncoming(initialCode);
    decodeTransfer(initialCode).then((bundle) => { setPending({ bundle, source: "scanned code" }); window.requestAnimationFrame(() => section.current?.querySelector(".save-confirm")?.scrollIntoView({ block: "center" })); }).catch(fail);
  }, [initialCode]); // eslint-disable-line react-hooks/exhaustive-deps
  const fail = (error: unknown) => onToast({ kind: "warning", eyebrow: "Your saves", title: "That did not load", message: error instanceof Error ? error.message : "Try again.", duration: 4200 });

  const fileOf = () => new File([bundleToFile(collectBundle(saveStorage))], saveFileName(), { type: "application/json" });
  const download = () => {
    const file = fileOf();
    const url = URL.createObjectURL(file);
    const link = Object.assign(document.createElement("a"), { href: url, download: file.name });
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    navigator.storage?.persist?.().catch(() => undefined);
    onToast({ kind: "stamp", eyebrow: "Your saves", title: "Save file filed", message: "Keep it somewhere safe, or load it on another device.", duration: 3200 });
  };
  const canShare = typeof navigator !== "undefined" && typeof navigator.canShare === "function";
  const share = async () => {
    const file = fileOf();
    if (!navigator.canShare?.({ files: [file] })) { download(); return; }
    try { await navigator.share({ files: [file], title: "Paper-Fu save" }); } catch { /* the player closed the share sheet */ }
  };
  const makeCode = async () => {
    setBusy(true);
    try { const next = await encodeTransfer(collectBundle(saveStorage, { light: true })); setCode(next); await navigator.clipboard?.writeText(next).catch(() => undefined); onToast({ kind: "stamp", eyebrow: "Your saves", title: "Transfer code copied", message: "Paste it into Personal settings on your other device.", duration: 3200 }); }
    finally { setBusy(false); }
  };
  const readFile = async (file: File | undefined) => {
    if (!file) return;
    try { setPending({ bundle: bundleFromFile(await file.text()), source: file.name }); } catch (error) { fail(error); }
  };
  const readCode = async () => {
    try { setPending({ bundle: await decodeTransfer(incoming), source: "transfer code" }); } catch (error) { fail(error); }
  };
  const confirmLoad = async () => {
    if (!pending) return;
    setBusy(true);
    // Leave a #save/<code> link behind, so the reload does not offer the same save again.
    try { await loadBundle(pending.bundle); window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#settings`); window.location.reload(); }
    catch (error) { setBusy(false); fail(error); }
  };
  const backupNow = async () => { const made = await saveBackup("daily"); setBackups(await listBackups()); if (made) onToast({ kind: "stamp", eyebrow: "Your saves", title: "Backup filed", message: "Kept on this device.", duration: 2600 }); };
  const summary = pending ? describeBundle(pending.bundle) : null;
  const accountOnOffer = cloudEnabled && !framedPage();
  const withoutAccount = <>
      <SettingRow label="Save file" value="Download, share or load one" eyebrow="Your saves">
        <p>Everything, including replays and matches in progress.</p>
        <div className="save-actions">
          <button type="button" className="button primary" onClick={download}>Download my save</button>
          {canShare && <button type="button" className="button ghost" onClick={share}>Share to another device</button>}
          <label className="button ghost save-file-pick">Load a save file<input type="file" accept="application/json,.json" onChange={(event) => { readFile(event.target.files?.[0]); event.target.value = ""; }} /></label>
        </div>
      </SettingRow>
      <SettingRow label="Transfer code" value={code ? "Code ready to copy" : "Move your progress as one code"} eyebrow="Your saves">
        <p>Your progress without replays, as one code to paste on another device.</p>
        <div className="save-actions"><button type="button" className="button ghost" onClick={makeCode} disabled={busy}>Make and copy a code</button></div>
        {code && <>
          <textarea readOnly value={code} rows={3} aria-label="Your transfer code" onFocus={(event) => event.currentTarget.select()} />
          {saveLink(code).length <= QR_LIMIT ? <><QrCode text={saveLink(code)} /><small>Scan with your phone's camera: it opens Paper-Fu there with this save ready to load.</small></> : <small>This code is too long for a QR code ({code.length.toLocaleString()} characters). Copy it, or use the save file.</small>}
        </>}
        <label className="save-paste"><span>Paste a transfer code</span><textarea value={incoming} onChange={(event) => setIncoming(event.target.value)} rows={3} placeholder="PFP1.…" spellCheck={false} /></label>
        <div className="save-actions"><button type="button" className="button ghost" onClick={readCode} disabled={!incoming.trim()}>Check this code</button></div>
      </SettingRow>
  </>;

  return <section ref={section} className="settings-section paper-stack profile-save" aria-labelledby="profile-save-title">
    <div className="settings-section-heading"><div><span className="eyebrow">Your saves</span><h2 id="profile-save-title">Keep and move your progress</h2><p>Everything you have earned lives in this browser: your career, card stamps and foils, Personnel Files, Story Mode, Kata, Corporate Ladder runs, your Card Forge binder and settings. Pictures you uploaded to forged cards stay on this device. Save it to a file, or copy a transfer code, to move it to another browser or device or to keep it safe if this browser is cleared. {cloudEnabled ? "Nothing is uploaded unless you sign in." : "Nothing is uploaded anywhere."}</p></div></div>

    <div className="save-grid save-grid--status">
      <LegacyRescue onToast={onToast} />
      <DeviceSaveStatus onToast={onToast} />
      <CloudAccount />
    </div>

    {/* Summary first (docs/design/pages/pages-plan.md, M2/M12): the one action anyone needs, "Back up now", then the
        ways to keep and move a save as rows; each opens its sheet. With sign-in on offer, the save file and transfer
        code wait behind one small link (the owner, Dec 12); without it (an offline or local build, or a framed page)
        they are the backup and stay in view. */}
    <div className="save-actions save-actions--lead"><button type="button" className="button primary" onClick={backupNow}>Back up now</button>{!accountOnOffer && <button type="button" className="button ghost" onClick={download}>Download my save</button>}</div>
    <SettingsRows label="Keep and move your save">
      <SettingRow label="Automatic backups" value={backups.length ? `${backups.length} on this device · last ${when(backups[0].at)}` : "None yet"} eyebrow="Your saves">
        <p>Kept on this device: one a day when you visit, and one before every load.</p>
        {backups.length ? <ul className="save-backups">{backups.map((backup) => <li key={backup.id}><span><b>{when(backup.at)}</b><small>{BACKUP_REASONS[backup.reason] ?? "Backup"} · {describeBundle(backup.bundle).level !== null ? `Clearance Level ${describeBundle(backup.bundle).level}` : "no career"}</small></span><button type="button" className="button ghost" onClick={() => setPending({ bundle: backup.bundle, source: `backup from ${when(backup.at)}` })}>Restore</button></li>)}</ul> : <p className="save-empty">No backups yet.</p>}
        <div className="save-actions"><button type="button" className="button ghost" onClick={backupNow}>Back up now</button></div>
      </SettingRow>
    </SettingsRows>
    <details className="save-without-account" open={!accountOnOffer || Boolean(initialCode) || undefined}>
      <summary hidden={!accountOnOffer}>Back up without an account</summary>
      <SettingsRows label={accountOnOffer ? "Back up without an account" : "Save file and transfer code"}>{withoutAccount}</SettingsRows>
    </details>

    {pending && summary && <div className="save-confirm" role="alertdialog" aria-labelledby="save-confirm-title" aria-describedby="save-confirm-copy">
      <h3 id="save-confirm-title">Load this save?</h3>
      <p id="save-confirm-copy">From the {pending.source}, filed {when(summary.savedAt)}: {summary.items} records{summary.level !== null ? `, Clearance Level ${summary.level} (${summary.merit?.toLocaleString()} Merit, ${summary.wins} ${summary.wins === 1 ? "win" : "wins"})` : ""}. Your career is merged, so nothing in it is lost; everything else is replaced. This browser is backed up first, so you can undo it from Automatic backups.</p>
      <div className="save-actions"><button type="button" className="button primary" onClick={confirmLoad} disabled={busy}>{busy ? "Loading…" : "Load it"}</button><button type="button" className="button ghost" onClick={() => setPending(null)} disabled={busy}>Cancel</button></div>
    </div>}
  </section>;
}
