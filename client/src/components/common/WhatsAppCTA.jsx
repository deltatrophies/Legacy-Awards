import { useEffect, useMemo, useState } from "react";
import { useLocation } from "@/compat/navigation";
import { BUSINESS_NAME, BUSINESS_WHATSAPP, createWhatsAppUrl } from "../../config/business.js";
import { settingsApi } from "../../services/apiClient.js";
import "../../styles/components/whatsapp-cta.css";

export default function WhatsAppCTA() {
  const location = useLocation();
  const [number, setNumber] = useState(BUSINESS_WHATSAPP);
  useEffect(() => {
    let active = true;
    settingsApi.get().then(settings => { if (active && settings?.whatsapp) setNumber(settings.whatsapp); }).catch(() => {});
    return () => { active = false; };
  }, []);

  const href = useMemo(() => {
    const message = [
      `Hi ${BUSINESS_NAME}, I want a quote for trophies/awards.`,
      `Page: ${location.pathname}`,
    ].join(" ");

    return createWhatsAppUrl(message, number);
  }, [location.pathname, number]);

  if (["/login", "/cart"].includes(location.pathname)) return null;

  return (
    <a
      className="whatsapp-cta"
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label="Get a quote on WhatsApp"
    >
      <span className="whatsapp-cta-icon" aria-hidden="true">WA</span>
      <span className="whatsapp-cta-text">
        <strong>WhatsApp</strong>
        <small>Get quick quote</small>
      </span>
    </a>
  );
}
