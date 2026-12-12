import { useMemo, useState } from "react";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import { Link } from "@/compat/navigation";
import Seo, { breadcrumbSchema } from "../components/common/Seo.jsx";
import { journalArticles, journalTopics, articlePath, readingTime } from "../data/journal.js";
import "../styles/pages/blogs.css";

export function JournalImage({ article, eager = false, className = "" }) {
  return <img className={className} src={article.image} srcSet={`${article.image.replace("-1536.webp", "-800.webp")} 800w, ${article.image} 1536w`} sizes="(max-width: 640px) 100vw, (max-width: 960px) 50vw, 600px" width="1536" height="1024" alt={article.imageAlt} loading={eager ? "eager" : "lazy"} decoding="async" />;
}

export function JournalCard({ article }) {
  return <article className="journal-card"><Link to={articlePath(article)} className="journal-card-link">
    <div className="journal-card-image"><JournalImage article={article} /></div>
    <div className="journal-card-copy"><div className="journal-card-category"><span>{article.category}</span><ArrowUpRight size={19} strokeWidth={1.4} aria-hidden="true" /></div><h3>{article.title}</h3></div>
  </Link></article>;
}

export default function BlogsPage() {
  const [topic, setTopic] = useState("All stories");
  const featured = journalArticles[0];
  const stories = useMemo(() => journalArticles.slice(1).filter((article) => topic === "All stories" || article.category === topic), [topic]);
  return <main className="journal-page">
    <Seo title="The Journal — Award Arts" description="Considered ideas for recognition. Explore the Award Arts journal on choosing awards, thoughtful personalization, materials and memorable presentations." path="/blogs" image={featured.image} schemas={[breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Journal", path: "/blogs" }]), { "@context": "https://schema.org", "@type": "CollectionPage", name: "The Award Arts Journal", url: "https://www.awardarts.in/blogs" }]} />
    <div className="journal-container">
      <header className="journal-masthead"><div><p className="journal-eyebrow">Award Arts / The journal</p><h1>On the art of<br /><em>recognition.</em></h1></div><p className="journal-deck">Good choices. Thoughtful details.<br />A little inspiration for the moments that matter.</p></header>
      <section className="journal-feature" aria-labelledby="journal-feature-title">
        <Link to={articlePath(featured)} className="journal-feature-image" aria-label={`Read: ${featured.title}`}><JournalImage article={featured} eager /></Link>
        <div className="journal-feature-copy"><p className="journal-eyebrow">The editor’s pick <span>01</span></p><p className="journal-feature-category">{featured.category} <span>·</span> {readingTime(featured)}</p><h2 id="journal-feature-title"><Link to={articlePath(featured)}>{featured.title}</Link></h2><p className="journal-feature-description">{featured.description}</p><Link className="journal-text-link" to={articlePath(featured)}>Read the story <ArrowRight size={18} strokeWidth={1.4} aria-hidden="true" /></Link></div>
      </section>
      <section className="journal-stories" aria-labelledby="journal-stories-title">
        <div className="journal-section-heading"><h2 id="journal-stories-title">Notes & perspectives</h2><div className="journal-filters" role="group" aria-label="Filter journal stories">{journalTopics.map((label) => <button key={label} type="button" aria-pressed={topic === label} onClick={() => setTopic(label)}>{label}</button>)}</div></div>
        <div className="journal-grid" aria-live="polite">{stories.map((article) => <JournalCard key={article.slug} article={article} />)}</div>
      </section>
      <aside className="journal-invitation"><div><p className="journal-eyebrow">Make it meaningful</p><h2>Have a moment in mind?</h2><p>Let’s find the right way to recognise it.</p></div><Link className="journal-text-link" to="/contact#enquiry-form">Talk to our team <ArrowUpRight size={20} strokeWidth={1.4} aria-hidden="true" /></Link></aside>
    </div>
  </main>;
}
