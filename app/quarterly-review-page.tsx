// The Quarterly Review (#review): the weekly boss on its own page in the Today hub, beside the Daily Bout and the
// Job Board. The panel (app/quarterly-review-panel.tsx) holds this week's Manager, milestones and attempts.
import { QuarterlyReview } from "./quarterly-review-panel";
import { HeroIntro } from "./hero-intro";

export default function QuarterlyReviewPage() {
  return <main className="page-shell shell review-page" aria-labelledby="review-title">
    <header className="page-hero">
      <div>
        <span className="eyebrow">Weekly boss · new Manager every Monday</span>
        <h1 id="review-title">The Quarterly Review</h1>
        <HeroIntro>Each week one fighter becomes the Regional Manager: far more HP than anyone can take away, Master difficulty and a piece of Equipment. Nobody wins a review, so you don't fight it by hand: your agent goes in on its own and you coach from the corner, calling the game plan every few rounds. Your score is the damage dealt before your agent goes down; your best attempt of the week counts and milestones pay once a week.</HeroIntro>
      </div>
    </header>
    <QuarterlyReview />
  </main>;
}
