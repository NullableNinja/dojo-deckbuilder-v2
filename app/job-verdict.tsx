// Under a Job Board bout's result: the client's verdict and, on a win, the contract fee (paid once per contract per
// day). Filed once per result, even when the result screen renders more than once.
import cardsJson from "./data/cards.json";
import { careerStore, type Payroll } from "./career";
import { PayrollReceipt } from "./career-payroll";
import { fileCompletion, parseContractEvent, tierOf } from "./job-board";
import { PUNCHES_PER_CARD, tallyJobs, TRUST_JOBS, jobsForClient } from "./job-progress";
import { navigate } from "./routing";

type Card = { catalogId: string; name: string };
const NAMES = new Map((cardsJson as unknown as { cards: Card[] }).cards.map((card) => [card.catalogId, card.name.split(",")[0]]));
type Filed = { payroll: Payroll | null; punch: Payroll | null; punches: number; filledCard: number; trustedNow: boolean };
const filedResults = new Map<string, Filed>();

function fileResult(eventId: string, won: boolean, resultId: string, fighterId: string): Filed {
  const known = filedResults.get(resultId);
  if (known) return known;
  const parsed = parseContractEvent(eventId);
  const filed: Filed = { payroll: null, punch: null, punches: 0, filledCard: 0, trustedNow: false };
  if (parsed && won) {
    const { before, after } = fileCompletion(parsed.day, parsed.contract, [fighterId]);
    const [was, now] = [tallyJobs(before), tallyJobs(after)];
    const career = careerStore.get().status === "career";
    if (career) filed.payroll = careerStore.recordContract({ day: parsed.day, contractId: parsed.contract.id, tier: parsed.contract.tier });
    filed.punches = now.punches;
    if (now.cardsFilled > was.cardsFilled) { filed.filledCard = now.cardsFilled; if (career) filed.punch = careerStore.recordPunchCard(now.cardsFilled); }
    filed.trustedNow = jobsForClient(before, parsed.contract.client) < TRUST_JOBS && jobsForClient(after, parsed.contract.client) >= TRUST_JOBS;
  }
  filedResults.set(resultId, filed);
  return filed;
}

export function JobVerdict({ eventId, won, resultId, fighterId }: { eventId: string; won: boolean; resultId: string; fighterId: string }) {
  const parsed = parseContractEvent(eventId);
  const { payroll, punch, punches, filledCard, trustedNow } = fileResult(eventId, won, resultId, fighterId);
  if (!parsed) return null;
  const { contract } = parsed;
  const client = NAMES.get(contract.client) ?? "The client";
  return <section className="qr-verdict" aria-label="The Job Board">
    <span className="eyebrow">The Job Board · {tierOf(contract).label}</span>
    <p><b>{contract.title}</b>: {won
      ? `${client} signs off on the job.${payroll?.eligible ? "" : payroll?.reason === "already-paid" ? " The fee for this contract was already paid today." : ""}`
      : `${client} is disappointed, but the contract stays on the board until midnight.`}</p>
    {won && <p className="job-punch-line">{filledCard ? `Punch card #${filledCard} is full!` : `Punch card: ${punches} of ${PUNCHES_PER_CARD}.`}{trustedNow ? ` ${client} trusts you now: a classified record in their Personnel File is open.` : ""}</p>}
    {payroll?.eligible ? <PayrollReceipt payroll={payroll} startDelay={200} /> : null}
    {punch?.eligible ? <PayrollReceipt payroll={punch} startDelay={400} /> : null}
    <button type="button" className="button primary" onClick={() => navigate({ page: "jobs" })}>Back to the Job Board <span aria-hidden="true">→</span></button>
  </section>;
}
