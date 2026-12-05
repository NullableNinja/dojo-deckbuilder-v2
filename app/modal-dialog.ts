// Native <dialog> modals with a fallback. Where showModal is missing (older mobile browsers), the dialog is opened
// with its `open` attribute and marked data-fallback, so app/globals.css can lay it over the page with a scrim.
// Without this, a menu on such a phone would never open, and its player could not leave the mat.
import { useEffect, type RefObject } from "react";

export function openModal(dialog: HTMLDialogElement | null) {
  if (!dialog || dialog.open) return;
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
}
