// Your saves: "Keep my progress everywhere". Only rendered when the build has cloud settings (app/cloud-config.ts).
// Signed out: an e-mail link, plus Google or Discord when the build lists them (VITE_AUTH_PROVIDERS). Signed in: last sync, Sync now, Download my data, Sign out, and
// Delete my account and cloud save. Nothing is uploaded before the player signs in.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { cloudConfig, cloudEnabled, framedPage } from "./cloud-config";
import { deleteCloudAccount, downloadCloudData, emailSignInLink, signedInHere, signInWith, signOut, syncNow, useCloudStatus } from "./cloud-runtime";
import type { ToastInput } from "./paper-toast-context";

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const PROVIDER_NAMES: Record<string, string> = { google: "Google", discord: "Discord", email: "an e-mail link" };
const socialProviders = cloudConfig?.providers ?? [];

function saveJson(value: unknown, name: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CloudAccount({ onToast }: { onToast: (toast: ToastInput) => void }) {
  if (!cloudEnabled) return null;
  // GitHub Pages cannot forbid framing, so another site could show this page and trick a tap on Delete or Sign out.
  if (framedPage()) return <article className="save-card cloud-account" aria-labelledby="cloud-account-title">
    <h3 id="cloud-account-title">Keep my progress everywhere</h3>
    <p>Open Paper-Fu in its own tab to sign in or manage your account.</p>
  </article>;
  return <CloudAccountCard onToast={onToast} />;
}

function CloudAccountCard({ onToast }: { onToast: (toast: ToastInput) => void }) {
  const status = useCloudStatus();
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const confirmRef = useRef<HTMLDivElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (confirmDelete) confirmRef.current?.focus(); }, [confirmDelete]);
  const fail = (error: unknown) => onToast({ kind: "warning", eyebrow: "Your saves", title: "That did not work", message: error instanceof Error ? error.message : "Try again.", duration: 5200 });
  const act = async (work: () => Promise<unknown>) => { setBusy(true); try { await work(); } catch (error) { fail(error); } finally { setBusy(false); } };
  const signedIn = status.state !== "signed-out" && signedInHere();

  const sendLink = (event: FormEvent) => { event.preventDefault(); void act(async () => { await emailSignInLink(email); setSent(true); }); };
  const download = () => act(async () => { saveJson(await downloadCloudData(), `paper-fu-cloud-data-${new Date().toISOString().slice(0, 10)}.json`); });
  const remove = () => act(async () => {
    await deleteCloudAccount();
    setConfirmDelete(false);
    onToast({ kind: "stamp", eyebrow: "Your saves", title: "Account and cloud save deleted", message: "This device keeps its own save.", duration: 5200 });
  });
  const cancelDelete = () => { setConfirmDelete(false); window.requestAnimationFrame(() => deleteRef.current?.focus()); };

  if (!signedIn) return <article className="save-card cloud-account" aria-labelledby="cloud-account-title">
    <h3 id="cloud-account-title">Keep my progress everywhere</h3>
    <p>Sign in to keep your save in your account and on every device you sign in on. The sign-in service keeps your e-mail address; the save table keeps only your sign-in id and your save (which includes the agent name you picked). Nothing leaves this device until you sign in.</p>
    {status.message && <p className="cloud-account-note" role="status">{status.message}</p>}
    {socialProviders.length > 0 && <div className="save-actions">
      {socialProviders.map((provider, index) => <button key={provider} type="button" className={index === 0 ? "button primary" : "button ghost"} disabled={busy} onClick={() => act(() => signInWith(provider))}>Continue with {PROVIDER_NAMES[provider]}</button>)}
    </div>}
    {sent
      ? <p className="cloud-account-note" role="status">Check your e-mail and open the link <b>on this device, in this browser</b>. It works once and expires soon.</p>
      : <form className="cloud-email" onSubmit={sendLink}>
        <label htmlFor="cloud-email-input">{socialProviders.length > 0 ? "Or e-mail me a sign-in link" : "E-mail me a sign-in link"}</label>
        <div className="cloud-email-row"><input id="cloud-email-input" type="email" autoComplete="email" inputMode="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /><button type="submit" className="button ghost" disabled={busy || !email.trim()}>Send link</button></div>
      </form>}
  </article>;

  return <article className="save-card cloud-account" aria-labelledby="cloud-account-title" aria-busy={status.state === "working"}>
    <h3 id="cloud-account-title">Synced to your account</h3>
    <p>Signed in{status.provider ? ` with ${PROVIDER_NAMES[status.provider] ?? status.provider}` : ""}{status.email ? ` as ${status.email}` : ""}. Your progress syncs after each change and when you come back to the game.</p>
    <p className="cloud-account-note" role="status">{status.state === "working" ? "Syncing…" : status.message ?? (status.lastSynced ? `Last synced ${when(status.lastSynced)}.` : "Not synced yet.")}</p>
    <div className="save-actions">
      <button type="button" className="button primary" disabled={busy || status.state === "working"} onClick={() => act(() => syncNow())}>Sync now</button>
      <button type="button" className="button ghost" disabled={busy} onClick={download}>Download my data</button>
      <button type="button" className="button ghost" disabled={busy} onClick={() => act(signOut)}>Sign out</button>
    </div>
    {!confirmDelete
      ? <div className="save-actions"><button ref={deleteRef} type="button" className="button ghost cloud-danger" disabled={busy} onClick={() => setConfirmDelete(true)}>Delete my account and cloud save</button></div>
      : <div ref={confirmRef} className="save-confirm" role="alertdialog" aria-labelledby="cloud-delete-title" aria-describedby="cloud-delete-copy" tabIndex={-1} onKeyDown={(event) => { if (event.key === "Escape") cancelDelete(); }}>
        <h3 id="cloud-delete-title">Delete your account?</h3>
        <p id="cloud-delete-copy">This deletes your sign-in and the save kept in the cloud, for good. This device keeps its own save; download a save file first if you want another copy.</p>
        <div className="save-actions"><button type="button" className="button primary cloud-danger" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Delete my account"}</button><button type="button" className="button ghost" onClick={cancelDelete} disabled={busy}>Keep it</button></div>
      </div>}
  </article>;
}
