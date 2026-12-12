import { useCallback, useEffect, useState } from "react";
import { Link } from "@/compat/navigation";
import { useAuth } from "../context/AuthContext.jsx";
import { readStorage } from "../utils/storage.js";
import { formatPrice } from "../utils/formatPrice.js";
import { quoteApi, orderApi } from "../services/apiClient.js";
import "../styles/pages/account.css";
import "../styles/pages/order-requests.css";

export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const stored = readStorage("guestQuotes", []);
      const sources = [readStorage("lastQuote", null), ...(Array.isArray(stored) ? stored : [])]
        .filter((entry, index, list) => entry?.accessToken && (entry.reference || entry.id) && list.findIndex((other) => (other?.reference || other?.id) === (entry.reference || entry.id)) === index).slice(0, 20);
      const results = await Promise.allSettled([
        user ? quoteApi.mine() : [], user ? orderApi.mine() : [],
        ...sources.map(async (entry) => {
          const quote = await quoteApi.public(entry.reference || entry.id, entry.accessToken);
          if (quote.orderReference) {
            const order = await orderApi.publicByQuote(quote.reference, entry.accessToken);
            return { ...order, quoteReference: quote.reference };
          }
          return quote;
        }),
      ]);
      const failed = results.filter((result) => result.status === "rejected");
      if (failed.length) setError("Some requests could not be refreshed. Please try again.");
      const values = results.map((result) => result.status === "fulfilled" ? result.value : []);
      const [quotes, orders, ...publicResults] = values;
      const converted = new Set(orders.map((order) => order.reference));
      const byReference = new Map();
      [...quotes.filter((quote) => !converted.has(quote.orderReference)), ...orders, ...publicResults.flat()].forEach((record) => {
        if (record?.reference) byReference.set(record.reference, record);
      });
      const convertedQuotes = new Set([...byReference.values()].map((record) => record.quoteReference).filter(Boolean));
      setRecords([...byReference.values()].filter((record) => !convertedQuotes.has(record.reference)).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    } catch (err) { setError(err.message || "Could not load your requests. Please refresh."); }
    finally { setLoading(false); }
  }, [user]);
  useEffect(() => {
    document.title = "My Orders - Award Arts";
    if (authLoading) return;
    refresh();
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [authLoading, refresh]);
  return <main className="account-page order-requests-page">
    <section className="account-hero"><p>My orders</p><h1>Your order requests</h1><span>View your submitted products and details. Our team will contact you directly.</span></section>
    <section className="request-history"><header><div><h2>Request history</h2><p>Everything you have shared with Award Arts.</p></div><button type="button" onClick={refresh} disabled={loading}>Refresh</button></header>
      {error && <p role="alert" className="request-error">{error}</p>}
      {loading ? <p className="request-empty" role="status">Loading your requests…</p> : records.length ? records.map((record) => <article key={record.reference} className="customer-request">
        <div className="customer-request-heading"><div><h3>{record.reference}</h3><time>{record.createdAt ? new Date(record.createdAt).toLocaleDateString("en-IN", { dateStyle: "medium" }) : "Received"}</time></div><span className={record.handled ? "request-handled" : "request-new"}>{record.handled ? "✓ Handled" : "New"}</span></div>
        <p className="request-status-note">{record.handled ? "Our team has taken action on your request." : "Your request has been received. Our team will contact you directly."}</p>
        <div className="request-items">{record.items?.map((item, index) => <div key={index}>{item.image && <img src={item.image} alt={item.name} />}<div><strong>{item.name}</strong><p>Quantity: {item.quantity}{item.sku ? ` · ${item.sku}` : ""}</p></div><span>{formatPrice(item.lineTotal)}</span></div>)}</div>
        <footer><span>Submitted estimate</span><strong>{formatPrice(record.total)}</strong></footer>
        <details><summary>Your contact details</summary><div className="request-contact"><p><strong>{record.customer?.name}</strong></p><p>{record.customer?.phone}</p><p>{record.customer?.email}</p><p>{record.customer?.organization}</p>{record.customer?.notes && <p>{record.customer.notes}</p>}</div></details>
      </article>) : <div className="request-empty"><span className="request-empty-icon">↗</span><h3>No order requests yet</h3><p>Choose your products and send a request. Your details will appear here.</p><Link to="/products">Explore collections</Link></div>}
    </section>
  </main>;
}
