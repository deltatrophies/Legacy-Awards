import { useState } from "react";
import { apiRequest, submitInquiry } from "../../services/apiClient.js";
import { readStorage, writeStorage } from "../../utils/storage.js";
import { productLabel } from "../../utils/productEnquiry.js";

export function ShareQuestion({ question }) {
  const [status, setStatus] = useState("");
  async function share() {
    setStatus("sending");
    try {
      await apiRequest("/guide-questions", { method: "POST", body: JSON.stringify({ question }) }, false);
      setStatus("sent");
    } catch { setStatus("failed"); }
  }
  return status === "sent" ? <p role="status">Thanks! Our team can now review this question.</p> :
    <div>
      <button type="button" className="aa-chat-more" disabled={status === "sending"} onClick={share}>
        {status === "sending" ? "Sharing…" : "Share this question with our team"}
      </button>
      {status === "failed" && <p role="alert">Couldn’t share. Try again without contact details.</p>}
    </div>;
}

export function GuideEnquiry({ product, quantity, occasion, back }) {
  const [status, setStatus] = useState("");
  const [receipt, setReceipt] = useState("");
  const busy = status === "sending";
  async function send(event) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    data.set("productId", product.id);
    data.set("type", "pricing");
    data.set("message", "Award guide · " + productLabel(product) + "\n" + data.get("message"));
    setStatus("sending");
    try {
      const result = await submitInquiry(data);
      if (!result?.reference) throw new Error("Missing receipt");
      setReceipt(result.reference);
      setStatus("sent");
      if (result.accessToken) {
        const { reference, accessToken, createdAt, status } = result;
        const saved = readStorage("enquiries", []);
        writeStorage("enquiries", [{ reference, accessToken, createdAt, status, type: "pricing", name: data.get("name"), email: data.get("email") },
          ...saved.filter(entry => entry?.reference !== reference)].slice(0, 25));
      }
    } catch { setStatus("failed"); }
  }
  return <div className="aa-chat-log">
    <button type="button" className="aa-chat-more" disabled={busy} onClick={back}>← Back to chat</button>
    <h3>{productLabel(product)}</h3>
    {receipt ? <p role="status">Thank you! Your enquiry {receipt} was received. Our team will get in touch.</p> :
      <form className="aa-quote" onSubmit={send}>
        <label>Quantity<input name="quantity" type="number" min={product.minOrder || 1} max="100000" defaultValue={quantity} required /></label>
        <label>Name<input name="name" autoComplete="name" required minLength={2} maxLength={120} /></label>
        <label>Email<input name="email" autoComplete="email" type="email" required maxLength={254} /></label>
        <label>Phone (optional)<input name="phone" type="tel" autoComplete="tel" pattern="[+]?[0-9]{10,15}" placeholder="10–15 digits" /></label>
        <label>Organisation or “Personal”<input name="organization" autoComplete="organization" minLength={2} maxLength={160} required /></label>
        <label>Event (optional)<input name="event" defaultValue={occasion} maxLength={160} /></label>
        <label>Personalisation (optional)<input name="message" maxLength={500} placeholder="Names, logo, deadline…" /></label>
        {status === "failed" && <p role="alert">We couldn’t confirm your enquiry. Check your details and connection, then try again.</p>}
        <button type="submit" disabled={busy}>{busy ? "Sending…" : "Send enquiry to Award Arts"}</button>
      </form>}
  </div>;
}
