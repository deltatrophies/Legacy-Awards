// Preserve an explicit country code while removing display formatting.
export function customerPhone(value) {
  const compact = value.trim().replace(/[ ()-]/g, "");
  return /^(?:\+?91)?\d{10}$/.test(compact) ? compact : "";
}
