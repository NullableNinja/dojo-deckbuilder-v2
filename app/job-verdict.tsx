// Under a Job Board bout's result: the client's verdict and, on a win, the contract fee (paid once per contract per
// day). Filed once per result, even when the result screen renders more than once.
import cardsJson from "./data/cards.json";
import { careerStore, type Payroll } from "./career";
import { PayrollReceipt } from "./career-payroll";
import { markCompleted, parseContractEvent, tierOf } from "./job-board";
import { navigate } from "./routing";

type Card = { catalogId: string; name: string };
const NAMES = new Map((cardsJson as unknown as { cards: Card[] }).cards.map((card) => [card.catalogId, card.name.split(",")[0]]));
type Filed = { payroll: Payroll | null };
const filedResults = new Map<string, Filed>();

function fileResult(eventId: string, won: boolean, resultId: string): Filed {
  const known = filedResults.get(resultId);
  if (known) return known;
  const parsed = parseContractEvent(eventId);
  let payroll: Payroll | null = null;
  if (parsed && won) {
    markCompleted(parsed.day, parsed.contract.id);
    if (careerStore.get().status === "career") payroll = careerStore.recordContract({ day: parsed.day, contractId: parsed.contract.id, tier: parsed.contract.tier });
  }
  const filed = { payroll };
  filedResults.set(resultId, filed);
  return filed;
}

export function JobVerdict({ eventId, won, resultId }: { eventId: string; won: boolean; resultId: string }) {
  const parsed = parseContractEvent(eventId);
  const { payroll } = fileResult(eventId, won, resultId);
  if (!parsed) return null;
  const { contract } = parsed;
  const client = NAMES.get(contract.client) ?? "The client";
  return <section className="qr-verdict" aria-label="The Job Board">
    <span className="eyebrow">The Job Board · {tierOf(contract).label}</span>
    <p><b>{contract.title}</b>: {won
      ? `${client} signs off on the job.${payroll?.eligible ? "" : payroll?.reason === "already-paid" ? " The fee for this contract was already paid today." : ""}`
      : `${client} is disappointed, but the contract stays on the board until midnight.`}</p>
    {payroll?.eligible ? <PayrollReceipt payroll={payroll} startDelay={200} /> : null}
    <button type="button" className="button primary" onClick={() => navigate({ page: "jobs" })}>Back to the Job Board <span aria-hidden="true">→</span></button>
  </section>;
}
