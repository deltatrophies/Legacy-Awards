import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowUpRight, ArrowRight } from "lucide-react";
import { Link } from "@/compat/navigation";
import Seo, { breadcrumbSchema } from "../components/common/Seo.jsx";
import NotFoundPage from "./NotFoundPage.jsx";
import { JournalCard, JournalImage } from "./BlogsPage.jsx";
import { getJournalArticle, journalArticles, articlePath, readingTime } from "../data/journal.js";
import "../styles/pages/blogs.css";

export default function JournalArticlePage() {
  const pathname = usePathname() || "";
  const article = getJournalArticle(pathname.split("/").filter(Boolean)[1]);
  if (!article) return <NotFoundPage />;
  const related = journalArticles.filter((entry) => entry.slug !== article.slug).sort((a, b) => Number(b.category === article.category) - Number(a.category === article.category)).slice(0, 3);
  return <main className="journal-page journal-article-page">
    <Seo title={`${article.title} — Award Arts Journal`} description={article.description} path={articlePath(article)} image={article.image} type="article" schemas={[breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Journal", path: "/blogs" }, { name: article.title, path: articlePath(article) }]), { "@context": "https://schema.org", "@type": "Article", headline: article.title, description: article.description, image: `https://www.awardarts.in${article.image}`, author: { "@type": "Organization", name: "Award Arts", url: "https://www.awardarts.in" }, publisher: { "@type": "Organization", name: "Award Arts" }, mainEntityOfPage: `https://www.awardarts.in${articlePath(article)}` }]} />
    <div className="journal-container">
      <nav className="journal-breadcrumb" aria-label="Breadcrumb"><Link to="/blogs"><ArrowLeft size={16} strokeWidth={1.4} aria-hidden="true" />The journal</Link><span>/</span><span>{article.category}</span></nav>
      <header className="journal-article-header"><p className="journal-eyebrow">{article.category}</p><h1>{article.title}</h1><p className="journal-article-description">{article.description}</p><div className="journal-byline"><span>By Award Arts</span><span aria-hidden="true">·</span><span>{readingTime(article)}</span></div></header>
      <figure className="journal-article-figure"><JournalImage article={article} eager /><figcaption>{article.caption}</figcaption></figure>
      <div className="journal-reading-layout">
        <aside className="journal-contents"><p className="journal-eyebrow">In this guide</p><nav aria-label="Article sections">{article.sections.map((section, index) => <a key={section.id} href={`#${section.id}`}><span>{String(index + 1).padStart(2, "0")}</span>{section.title}</a>)}</nav><Link className="journal-contents-contact" to="/contact#enquiry-form">Planning an order?<ArrowUpRight size={16} strokeWidth={1.4} aria-hidden="true" /></Link></aside>
        <article className="journal-prose"><p className="journal-article-intro">{article.intro}</p><div className="journal-takeaway"><p className="journal-eyebrow">A note to keep</p><p>{article.takeaway}</p></div>{article.sections.map((section) => <section key={section.id} id={section.id}><h2>{section.title}</h2>{section.paragraphs.map((text, index) => <p key={index}>{text}</p>)}</section>)}<div className="journal-article-signoff"><span>Award Arts</span><p>Thoughtfully made. Meaningfully given.</p><Link className="journal-text-link" to="/contact#enquiry-form">Discuss your requirement <ArrowRight size={18} strokeWidth={1.4} aria-hidden="true" /></Link></div></article>
      </div>
      <section className="journal-related" aria-labelledby="journal-related-title"><div className="journal-section-heading"><h2 id="journal-related-title">A little more to explore</h2><Link className="journal-text-link" to="/blogs">All stories <ArrowRight size={18} strokeWidth={1.4} aria-hidden="true" /></Link></div><div className="journal-grid">{related.map((entry) => <JournalCard key={entry.slug} article={entry} />)}</div></section>
    </div>
  </main>;
}
