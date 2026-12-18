export const BUSINESS_NAME = "Award Arts";
export const BUSINESS_WHATSAPP = "91XXXXXXXXXX";
export const BUSINESS_EMAIL = "orders@awardarts.in";
export const BUSINESS_PHONE = "+91 99719 37207";
export { BUSINESS_ADDRESS, BUSINESS_MAP_URL, resolveBusinessLocation } from "../../../shared/business/location.js";

export function createWhatsAppUrl(message, number = BUSINESS_WHATSAPP) {
  if (!/^\d{10,15}$/.test(number)) return "/contact";
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
