// The site footer. Wide screens keep the full closing band; phones get one line (docs/design/pages/design.md, B9:
// at most 48px, where the old footer took 190px under every page): the reference, the rules and the version.
import type { ReactNode } from "react";
import { version } from "../package.json";
import type { SiteRoute } from "./routing";

/** The reference every page's foot points to. The Field Manual replaces the Glossary (pages plan, M4). */
export const FOOTER_LINKS: readonly { label: string; route: SiteRoute }[] = [
  { label: "Field Manual", route: { page: "glossary" } },
  { label: "Full Rules", route: { page: "rules" } },
];

export function SiteFooter({ brand, onNavigate }: { brand: ReactNode; onNavigate: (route: SiteRoute) => void }) {
  return <footer className="site-footer">
    <div className="shell footer-inner"><div className="brand footer-brand">{brand}<span><b>DOJO</b><em>PAPER-FU // DECKBUILDER</em></span></div><p>Build your deck. Earn your belt. File the incident.</p><span>Filed with the Department. Probably correctly.</span></div>
    <nav className="footer-line" aria-label="Reference">
      {FOOTER_LINKS.map((link) => <button key={link.label} type="button" onClick={() => onNavigate(link.route)}>{link.label}</button>)}
      <small>Paper-Fu v{version}</small>
    </nav>
  </footer>;
}
