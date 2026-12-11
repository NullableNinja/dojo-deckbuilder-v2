// Native <dialog> modals with a fallback. Where showModal is missing (older mobile browsers), the dialog is opened
// with its `open` attribute and marked data-fallback, so app/globals.css can lay it over the page with a scrim.
// Without this, a menu on such a phone would never open, and its player could not leave the mat.
import { useEffect, type RefObject } from "react";
import { holdShell } from "./shell-busy";

// Each open dialog holds the shell (app/shell-busy.ts) until it closes, however it closes (Escape, a button, a form).
const releases = new WeakMap<HTMLDialogElement, () => void>();
function holdWhileOpen(dialog: HTMLDialogElement) {
  if (releases.has(dialog)) return;
  const release = holdShell("modal");
  releases.set(dialog, release);
  dialog.addEventListener("close", () => { releases.delete(dialog); release(); }, { once: true });
}

export function openModal(dialog: HTMLDialogElement | null) {
  if (!dialog || dialog.open) return;
  holdWhileOpen(dialog);
  if (typeof dialog.showModal === "function") { try { dialog.showModal(); return; } catch { /* fall through */ } }
  dialog.setAttribute("open", "");
  dialog.dataset.fallback = "";
}

export function closeModal(dialog: HTMLDialogElement | null) {
  if (!dialog || !dialog.open) return;
  if (typeof dialog.close === "function" && !("fallback" in dialog.dataset)) { dialog.close(); return; }
  dialog.removeAttribute("open");
  delete dialog.dataset.fallback;
  // A real close fires "close"; the fallback says the same so onClose handlers still run.
  dialog.dispatchEvent(new Event("close"));
}

/** Keep a <dialog> open while `open` is true. */
export function useModalDialog(ref: RefObject<HTMLDialogElement | null>, open: boolean) {
  useEffect(() => {
    if (open) openModal(ref.current); else closeModal(ref.current);
  }, [open, ref]);
  // Unmounted while open: the dialog leaves without a "close" event, so let go of its hold here.
  useEffect(() => {
    const dialog = ref.current;
    return () => { if (dialog) { releases.get(dialog)?.(); releases.delete(dialog); } };
  }, [ref]);
}
