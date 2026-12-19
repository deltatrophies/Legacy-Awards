import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, MessageSquare, Plus, RefreshCw, ShieldCheck } from "lucide-react";
import { Link } from "@/compat/navigation";
import { inquiryApi } from "../services/apiClient.js";
import { useAuth } from "../context/AuthContext.jsx";
import { readStorage, writeStorage } from "../utils/storage.js";
import "../styles/pages/account.css";

function formatDate(value) {
  if (!value || !Number.isFinite(new Date(value).getTime())) return "Recently";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function normalizeInquiry(item) {
  return {
    ...item,
    id: item._id || item.reference,
    status: item.handled ? "handled" : "new",
    statusLabel: item.handled ? "Handled" : "New",
    statusNote: item.handled ? "Our team has taken action on your enquiry." : "Your enquiry has been received. Our team will contact you directly.",
  };
}

export default function EnquiriesPage() {
  const { user } = useAuth();
  const [localEntries, setLocalEntries] = useState(() => readStorage("enquiries", []));
  const [remoteEntries, setRemoteEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    if (!silent) setError("");
    const saved = readStorage("enquiries", []);
    setLocalEntries(saved);
    const trackableSaved = saved.filter((item) => item?.reference && item?.accessToken);

    try {
      const requests = [];
      if (trackableSaved.length) {
        requests.push(inquiryApi.publicList(trackableSaved.map(({ reference, accessToken }) => ({ reference, accessToken }))));
      } else {
        requests.push(Promise.resolve([]));
      }
      if (user) requests.push(inquiryApi.mine());

      const [publicItems, mineItems = []] = await Promise.all(requests);
      const freshLocal = publicItems.map((item) => {
        const stored = trackableSaved.find((entry) => entry.reference === item.reference);
        return { ...item, accessToken: stored?.accessToken };
      });
      if (freshLocal.length) {
        if (JSON.stringify(freshLocal) !== JSON.stringify(saved)) writeStorage("enquiries", freshLocal);
        setLocalEntries(freshLocal);
      }
      setRemoteEntries(mineItems);
    } catch (err) {
      if (!silent) setError(err?.message || "We could not refresh your enquiries right now.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      refresh({ silent: true });
    }, 30000);
    const onFocus = () => refresh({ silent: true });
    const onStorage = (event) => {
      if (event.detail?.key === "enquiries") refresh({ silent: true });
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("legacy-storage", onStorage);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("legacy-storage", onStorage);
    };
  }, [refresh]);

  const enquiries = useMemo(() => {
    const merged = new Map();
    [...localEntries, ...remoteEntries].forEach((item) => {
      if (item?.reference) merged.set(item.reference, normalizeInquiry(item));
    });
    return Array.from(merged.values()).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }, [localEntries, remoteEntries]);

  return (
    <main className="account-page enquiries-page">
      <header className="enquiries-header">
        <div>
          <p className="enquiries-eyebrow">Your account / My enquiries</p>
          <h1>Enquiry status</h1>
          <p className="enquiries-intro">All your conversations, in one place. Follow your requests from the first enquiry to the next step.</p>
        </div>
        <Link className="enquiries-new" to="/contact#enquiry-form"><Plus size={16} aria-hidden="true" />New enquiry</Link>
      </header>

      {enquiries.length > 0 && <div className="enquiries-overview" aria-label="Enquiry overview">
        <div><span>Total enquiries</span><strong>{enquiries.length}</strong></div>
        <div><span>New</span><strong>{enquiries.filter(item => item.status === "new").length}</strong></div>
        <div><span>Handled</span><strong>{enquiries.filter(item => item.status === "handled").length}</strong></div>
      </div>}

      <section className="account-card enquiry-card">
        <div className="order-section-head">
          <div>
            <h2><MessageSquare size={19} aria-hidden="true" />Your enquiry history</h2>
            <p>{enquiries.length ? `${enquiries.length} ${enquiries.length === 1 ? "request" : "requests"} · Most recent first` : "Updates from our team will appear here."}</p>
          </div>
          <button type="button" onClick={() => refresh()} disabled={loading}><RefreshCw size={14} aria-hidden="true" className={loading ? "enquiries-refreshing" : ""} />{loading ? "Refreshing..." : "Refresh"}</button>
        </div>

        {error ? <p className="enquiries-error" role="alert">{error}</p> : null}

        {enquiries.length ? (
          <div className="enquiry-list">
            {enquiries.map((inquiry) => (
              <article className="enquiry-history-card" key={inquiry.reference} data-status={inquiry.status}>
                <div className="order-head">
                  <div>
                    <span className="account-label">{inquiry.type || "General"} enquiry</span>
                    <h2>{inquiry.reference}</h2>
                    <small>{formatDate(inquiry.createdAt)}</small>
                  </div>
                  <div className="order-status-wrap">
                    <span>Status</span>
                    <strong className="order-status">{inquiry.statusLabel}</strong>
                  </div>
                </div>

                <p className="order-status-note">{inquiry.statusNote}</p>

                <div className="enquiry-details">
                  {inquiry.product?.name && <div><span>Product</span><strong>{inquiry.product.name}{inquiry.product.modelCode && " (" + inquiry.product.modelCode + ")"}</strong></div>}
                  <div><span>Name</span><strong>{inquiry.name || "Not available"}</strong></div>
                  <div><span>Email</span><strong>{inquiry.email || "Not available"}</strong></div>
                  <div><span>Organization</span><strong>{inquiry.organization || "Not available"}</strong></div>
                  <div><span>Quantity</span><strong>{inquiry.quantity || "Not shared"}</strong></div>
                </div>

                {inquiry.message ? <p className="enquiry-message">{inquiry.message}</p> : null}
              </article>
            ))}
          </div>
        ) : (
          loading ? <div className="enquiries-loading" role="status"><RefreshCw size={22} className="enquiries-refreshing" aria-hidden="true" /><p>Checking your enquiries…</p></div> : <div className="order-tab-empty">
            <div>
              <span className="enquiries-empty-icon" aria-hidden="true"><MessageSquare size={32} strokeWidth={1.4} /></span>
              <h3>No enquiries yet</h3>
              <p>Have an occasion in mind? Tell us what you need and our team will help with the right awards. Track its progress right here.</p>
              <Link to="/contact#enquiry-form">Send your first enquiry<ArrowUpRight size={16} aria-hidden="true" /></Link>
              <Link className="enquiries-browse" to="/products">Or explore the collection</Link>
            </div>
          </div>
        )}
      </section>
      <div className="enquiries-privacy"><ShieldCheck size={16} aria-hidden="true" /><p>{user ? "Your enquiries are securely linked to your account." : "Enquiries sent as a guest are saved on this browser."} {!user && <Link to="/login">Sign in to your account<ArrowUpRight size={12} aria-hidden="true" /></Link>}</p></div>
    </main>
  );
}
