import { Link, Navigate } from "@/compat/navigation";
import { BUSINESS_NAME, createWhatsAppUrl } from "../config/business.js";
import { formatPrice } from "../utils/formatPrice.js";
import { readStorage } from "../utils/storage.js";
import { useAuth } from "../context/AuthContext.jsx";
import "../styles/pages/quote.css";
import "../styles/pages/quote-success.css";

export default function QuoteSuccessPage() {
  const { user, loading } = useAuth();
  const quote = readStorage("lastQuote", null);
  if (!quote?.id || !quote.customer?.name || !Array.isArray(quote.items)) return <Navigate to="/cart" replace />;
  const href = createWhatsAppUrl(`Hi ${BUSINESS_NAME}, I submitted order request ${quote.id} for ${formatPrice(quote.total)}. Please help me with the next steps.`);

  return (
    <main className="success-page">
      <section className="success-card">
        <div className="success-intro">
          <div className="success-kicker">
            <span className="success-mark" aria-hidden="true">✓</span>
            <p className="eyebrow">Request received</p>
          </div>
          <h1>Thank you,<br />{quote.customer.name}</h1>
          <p>Your request is safely submitted. Our team will review the products, quantity and timeline and contact you directly.</p>
          {!loading && (
            <div className="success-next-step">
              {user ? (
                <strong>Track your request from My Orders</strong>
              ) : (
                <>
                  <strong>Keep your quotation history in one place</strong>
                  <p>Sign in to see requests linked to your account on any device. You can view this guest request in My Orders on this browser.</p>
                  <Link className="success-sign-in" to="/login?from=orders">Sign in to My Orders</Link>
                </>
              )}
            </div>
          )}
        </div>

        <div className="success-details">
          <div className="quote-id">
            <span>Your request ID</span>
            <strong>{quote.id}</strong>
            <small>Keep this reference for future communication.</small>
          </div>
          <div className="success-summary">
            <div>
              <span>Items</span>
              <strong>{quote.items.length}</strong>
            </div>
            <div>
              <span>Estimate</span>
              <strong>{formatPrice(quote.total)}</strong>
            </div>
            <div>
              <span>Reply preference</span>
              <strong>{quote.customer.preference}</strong>
            </div>
          </div>
          <div className="success-actions">
            <Link to="/account/orders">Open My Orders</Link>
            <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">Continue on WhatsApp</a>
            <button type="button" onClick={() => window.print()}>Print request</button>
            <Link to="/products">Continue shopping</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
