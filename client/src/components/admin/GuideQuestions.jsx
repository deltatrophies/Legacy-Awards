import { useEffect, useState } from "react";
import { apiRequest } from "../../services/apiClient.js";

export default function GuideQuestions({ refreshKey }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  useEffect(() => {
    let active = true;
    setData(null);
    apiRequest("/guide-questions?page=" + page).then(result => {
      if (active) setData(result);
    }).catch(() => { if (active) setData({ error: true }); });
    return () => { active = false; };
  }, [page, refreshKey]);
  if (!data) return <p role="status">Loading questions…</p>;
  if (data.error) return <p role="alert">Questions could not load. Try Refresh.</p>;
  return <section className="admin-card">
    <h2>Unanswered questions</h2>
    <p>Shared by visitors for review. Repeated questions are grouped for 90 days after the latest report.</p>
    {!data.rows.length && <p>No questions on this page.</p>}
    {data.rows.map(row => <article key={row._id} style={{ paddingBlock: 16, borderBottom: "1px solid #eee", overflowWrap: "anywhere" }}>
      <strong dir="auto">{row.question}</strong>
      <div><small>Asked {row.count} × · {new Date(row.lastAsked).toLocaleString("en-IN")}</small></div>
    </article>)}
    <button className="admin-secondary-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
    <span> Page {page} </span>
    <button className="admin-secondary-button" disabled={!data.more} onClick={() => setPage(page + 1)}>Next</button>
  </section>;
}
