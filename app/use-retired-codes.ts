// Which of a list's stored match codes (Incident Archive entries, Highlight Binder entries, postcard duels) hold a
// retired First Printing match (app/retired-match.ts). Reading a code is async (it may be compressed), so the answer
// arrives a moment after the list renders; until then every entry shows as it was filed.
import { useEffect, useState } from "react";
import { matchCodeRetired } from "./replay-code.ts";
import { decodeInvite, INVITE_PREFIX, inviteRetired } from "./friend-duel.ts";

/** Whether one stored code is retired: a match code by its setup, a Fight a Friend invite by its printing. */
async function codeRetired(code: string) {
  if (code.startsWith(`${INVITE_PREFIX}.`)) { const invite = await decodeInvite(code); return Boolean(invite && inviteRetired(invite)); }
  return matchCodeRetired(code);
}

const known = new Map<string, boolean>();

/** The retired codes among `codes`. A code is read once per visit. */
export function useRetiredCodes(codes: readonly string[]): ReadonlySet<string> {
  const key = codes.join("\n");
  const [retired, setRetired] = useState<ReadonlySet<string>>(() => new Set(codes.filter((code) => known.get(code))));
  useEffect(() => {
    let live = true;
    void Promise.all(codes.map(async (code) => {
      if (!known.has(code)) known.set(code, await codeRetired(code));
      return known.get(code) ? code : null;
    })).then((found) => { if (live) setRetired(new Set(found.filter((code): code is string => code !== null))); });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return retired;
}
