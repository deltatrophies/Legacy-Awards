import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "../../services/apiClient.js";
import { withProductName } from "../../utils/productNames.js";
import { optimizedImage } from "../../utils/cloudinaryImage.js";
import "../../styles/pages/admin-inbox.css";

const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value || 0);
const date = (value) => value ? new Date(value).toLocaleString("en-IN") : "—";

function DesignDetails({ value }) {
  if (value == null || value === "") return null;
  if (typeof value !== "object") {
    const text = String(value);
    return /^https?:\/\//i.test(text) ? <a href={text} target="_blank" rel="noreferrer">Open file / link ↗</a> : <span>{text}</span>;
  }
  return <dl className="inbox-design">{Object.entries(value).map(([key, entry]) => <div key={key}><dt>{key.replace(/([A-Z])/g, " $1")}</dt><dd><DesignDetails value={entry} /></dd></div>)}</dl>;
}

function EnquiryProduct({ product, compact = false }) {
  const item = withProductName({ ...product, id: product.slug });
  return <article className={compact ? "inbox-product-summary" : "inbox-product inbox-enquiry-product"}>
    {item.image && <img src={optimizedImage(item.image)} alt={item.name || "Enquired product"} />}
    <div><strong>{item.name}</strong>{item.modelCode && <p>Model: {item.modelCode}</p>}{!compact && <a href={`/products/${encodeURIComponent(item.slug)}`} target="_blank" rel="noreferrer">Open product ↗</a>}</div>
  </article>;
}

export default function SimpleInbox({ kind = "all", refreshKey = 0 }) {
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ records: [], total: 0, limit: 20 });
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const generation = useRef(0);
  const closeDetails = useCallback(() => setSelected(null), []);
  const load = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest(`/admin/inbox?${new URLSearchParams({ kind, status, search, page: String(page) })}`);
      if (generation.current === current) setData(result);
    } catch (err) {
      if (generation.current === current) setError(err.message || "Could not load requests.");
    } finally { if (generation.current === current) setLoading(false); }
  }, [kind, status, search, page]);
  useEffect(() => {
    const timer = window.setTimeout(load, 250);
    return () => { window.clearTimeout(timer); generation.current += 1; };
  }, [load, refreshKey]);
  useEffect(() => {
    const refresh = () => { if (!document.hidden) load(); };
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 30000);
    return () => { window.removeEventListener("focus", refresh); window.clearInterval(timer); };
  }, [load]);

  async function toggle(record) {
    setSaving(true); setError("");
    try {
      const update = await apiRequest(`/admin/inbox/${record.kind}/${record._id}`, {
        method: "PATCH", body: JSON.stringify({ handled: !record.handled }),
      });
      setSelected((current) => current?._id === record._id ? { ...current, ...update } : current);
      await load();
    } catch (err) { setError(err.message || "Could not update this request."); }
    finally { setSaving(false); }
  }

  return <section className="simple-inbox">
    <div className="inbox-intro"><div><h2>Every request, in one place.</h2><p>View customer details and mark a request handled after you have taken action.</p></div><span className="inbox-count">{data.total} requests</span></div>
    <div className="inbox-toolbar">
      <label><span className="inbox-sr">Search requests</span><input type="search" value={search} placeholder="Search customer, product, model or reference" onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></label>
      <label><span className="inbox-sr">Filter by status</span><select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="all">All requests</option><option value="new">New</option><option value="handled">Handled</option></select></label>
    </div>
    {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
    <div aria-live="polite">{loading ? <p className="admin-empty">Loading requests…</p> : data.records.length ? <div className="admin-table-wrap"><table className="admin-table inbox-table"><thead><tr><th>Request</th><th>Customer</th><th>Product</th><th>Received</th><th>Status</th><th>Action</th></tr></thead><tbody>{data.records.map((record) => <tr key={`${record.kind}-${record._id}`}>
      <td><strong>{record.reference}</strong><small>{record.kind === "inquiry" ? "Enquiry" : "Order request"}</small></td>
      <td><strong>{record.customer?.name || "Customer"}</strong><small>{record.customer?.phone || record.customer?.email || "—"}</small></td>
      <td>{record.product ? <EnquiryProduct product={record.product} compact /> : record.items?.length ? <><strong>{record.items[0].name}</strong>{record.items.length > 1 && <small>+{record.items.length - 1} more</small>}</> : <small>See requirement</small>}</td>
      <td>{date(record.createdAt)}</td><td><span className={`inbox-status ${record.handled ? "is-handled" : ""}`}>{record.handled ? "✓ Handled" : "New"}</span></td>
      <td><button className="admin-secondary-button" type="button" onClick={() => setSelected(record)}>View details</button></td>
    </tr>)}</tbody></table></div> : <div className="admin-empty"><h3>No requests found</h3><p>New customer enquiries and order requests will appear here.</p></div>}</div>
    <div className="inbox-pagination"><button className="admin-secondary-button" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {Math.max(1, Math.ceil(data.total / data.limit))}</span><button className="admin-secondary-button" disabled={page * data.limit >= data.total || loading} onClick={() => setPage(page + 1)}>Next</button></div>
    {selected && <div className="inbox-backdrop" onClick={(event) => { if (event.target === event.currentTarget && !saving) closeDetails(); }}><RequestDetails record={selected} saving={saving} error={error} onClose={closeDetails} onToggle={() => toggle(selected)} /></div>}
  </section>;
}

function RequestDetails({ record, saving, error, onClose, onToggle }) {
  const panel = useRef(null);
  const customer = record.customer || {};
  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const keydown = (e) => {
      if (e.key === "Escape" && !saving) onClose();
      if (e.key === "Tab") {
        const elements = [...panel.current.querySelectorAll('a[href],button:not(:disabled),[tabindex="0"]')];
        const first = elements[0], last = elements.at(-1);
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener("keydown", keydown);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("keydown", keydown); before?.focus(); };
  }, [onClose, saving]);
  return <section ref={panel} tabIndex={-1} className="inbox-detail" role="dialog" aria-modal="true" aria-labelledby="inbox-detail-title">
    <header><div><p className="admin-eyebrow">{record.kind === "inquiry" ? "Enquiry" : "Order request"}</p><h2 id="inbox-detail-title">{record.reference}</h2><p>{date(record.createdAt)}</p></div><button type="button" className="admin-secondary-button" disabled={saving} onClick={onClose} aria-label="Close details">✕</button></header>
    <div className="inbox-detail-body">
      <h3>Customer details</h3><dl className="inbox-customer">
        <div><dt>Name</dt><dd>{customer.name || "—"}</dd></div><div><dt>Organization</dt><dd>{customer.organization || "—"}</dd></div>
        <div><dt>Phone</dt><dd>{customer.phone ? <a href={`tel:${customer.phone.replace(/[^+\d]/g, "")}`}>{customer.phone}</a> : "—"}</dd></div>
        <div><dt>Email</dt><dd>{customer.email ? <a href={`mailto:${customer.email}`}>{customer.email}</a> : "—"}</dd></div>
        {customer.preference && <div><dt>Preferred contact</dt><dd>{customer.preference}</dd></div>}
      </dl>
      {record.kind === "inquiry" && record.product && <section aria-label="Product enquired about"><h3>Product enquired about</h3><EnquiryProduct product={record.product} /></section>}
      {record.kind === "inquiry" ? <><h3>Requirement</h3><dl className="inbox-customer"><div><dt>Type</dt><dd>{record.type || "General"}</dd></div><div><dt>Quantity</dt><dd>{record.quantity || "—"}</dd></div><div><dt>Event</dt><dd>{record.event || "—"}</dd></div></dl><p className="inbox-message">{record.message}</p>{record.attachment?.url && <a href={record.attachment.url} target="_blank" rel="noreferrer">View attachment ↗</a>}</> : <><h3>Requested products</h3>{record.items?.map((item, index) => <article className="inbox-product" key={index}>{item.image && <img src={optimizedImage(item.image)} alt={item.name || "Requested product"} />}<div><strong>{item.name}</strong><p>{item.sku ? `${item.sku} · ` : ""}Quantity: {item.quantity}</p><p>{money(item.unitPrice)} each · {money(item.lineTotal)}</p>{item.design && <details><summary>Customization details</summary><DesignDetails value={item.design} /></details>}</div></article>)}<p className="inbox-estimate">Submitted estimate <strong>{money(record.total)}</strong></p></>}
      {(customer.notes || record.customerNotes) && <><h3>Customer notes</h3><p className="inbox-message">{[customer.notes, record.customerNotes].filter(Boolean).join("\n")}</p></>}
      {record.handled && <p className="inbox-handled-note">✓ Handled{record.handledAt ? ` on ${date(record.handledAt)}` : ""}</p>}
      {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
    </div><footer><span className={`inbox-status ${record.handled ? "is-handled" : ""}`}>{record.handled ? "✓ Handled" : "New"}</span><button className="admin-primary-button" disabled={saving} onClick={onToggle}>{saving ? "Saving…" : record.handled ? "Mark as new" : "✓ Mark handled"}</button></footer>
  </section>;
}
