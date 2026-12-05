// The Story page: the Paper-Fu world backstory (owner decision 157), read from content/world-story.json.
// Chapters are addressed by their stable section IDs, never by paragraph position.
import worldStory from "../content/world-story.json" with { type: "json" };
import { paperScrollBehavior } from "./paper-toast-context";
import { SectionHeader } from "./section-header";
import "./story-page.css";

type StorySection = { id: string; title: string; paragraphs: string[] };
const CHAPTERS: StorySection[] = worldStory.sections;
const CHAPTER_WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

function chapterNumber(index: number) {
  return String(index + 1).padStart(2, "0");
}

// The hash router owns location.hash, so the contents scroll to a chapter and move focus to its heading.
function openChapter(id: string) {
  const heading = document.getElementById(`${id}-title`);
  heading?.closest("article")?.scrollIntoView({ behavior: paperScrollBehavior(), block: "start" });
  heading?.focus({ preventScroll: true });
}

function StoryContents() {
  return <nav className="story-contents paper-stack" aria-label="Chapters">
    <i className="fastener tape-strip story-tape" aria-hidden="true" />
    <div className="story-contents-head">
      <span className="eyebrow">The case file · {CHAPTERS.length} chapters</span>
      <h2>The earliest Paper&#8209;Fu schools disagreed about almost everything.</h2>
    </div>
    <ol>{CHAPTERS.map((chapter, index) => <li key={chapter.id}>
      <button type="button" onClick={() => openChapter(chapter.id)}><span aria-hidden="true">{chapterNumber(index)}</span>{chapter.title}</button>
    </li>)}</ol>
  </nav>;
}

function StoryChapter({ chapter, index }: { chapter: StorySection; index: number }) {
  return <article className="story-chapter paper-stack" id={chapter.id} aria-labelledby={`${chapter.id}-title`}>
    <header>
      <span className="story-chapter-number" aria-hidden="true">{chapterNumber(index)}</span>
      <span className="eyebrow">Chapter {CHAPTER_WORDS[index] ?? index + 1}</span>
      <h2 id={`${chapter.id}-title`} tabIndex={-1}>{chapter.title}</h2>
    </header>
    <div className="story-chapter-text">{chapter.paragraphs.map((paragraph) => <p key={paragraph.slice(0, 48)}>{paragraph}</p>)}</div>
  </article>;
}

export function StoryPage({ art, goldenRule, onPlay }: { art: string; goldenRule: string; onPlay: () => void }) {
  return <main className="page-shell shell story-page">
    <SectionHeader eyebrow="The Backstory" title="The field test was approved. The filing cabinet was not." intro="How a dozen self-certified schools became a registered art, a Dojo with a leaky roof and a copier with opinions." art={art} />
    <StoryContents />
    <div className="story-chapters">{CHAPTERS.map((chapter, index) => <StoryChapter key={chapter.id} chapter={chapter} index={index} />)}</div>
    <section className="golden-rule-card paper-stack"><div><span className="eyebrow">The Golden Rule</span><h2>The card wins.</h2></div><p>{goldenRule}</p><span className="golden-stamp" aria-hidden="true">!</span></section>
    <section className="story-cta paper-stack"><div><span className="eyebrow">Enough lore?</span><h2>Go make the Department regret funding this.</h2></div><button className="button primary" onClick={onPlay}>Set up the first fight →</button></section>
  </main>;
}
