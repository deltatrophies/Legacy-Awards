import { withProductSearchTerms } from "../../../shared/seo/seo.js";
import { withProductName } from "../utils/productNames.js";
import { writeStorage } from "../utils/storage.js";
import { withCdnImages } from "../../../shared/media/assets.js";
import { apiCatalogMode, readPublicCatalog, refreshPublicCatalog, onPublicCatalogChanged } from "./publicCatalog.js";

const API_BASE = `${process.env.NEXT_PUBLIC_API_URL || ""}/api/v1`;
const AUTH_SESSION_KEY = "legacyHasAuthSession";
export const CATALOG_CHANGED_EVENT = "legacy-catalog-changed";
export const CATALOG_CHANGED_STORAGE_KEY = "legacyCatalogChangedAt";
export const ORDER_STATUS_CHANGED_EVENT = "legacy-order-status-changed";
export const ORDER_STATUS_CHANGED_STORAGE_KEY = "legacyOrderStatusChangedAt";
let accessToken = "";
if (typeof window !== "undefined") {
  try { accessToken = sessionStorage.getItem("legacyAccessToken") || ""; } catch { /* Browser storage may be disabled. */ }
}
let refreshPromise;
const namedProduct = item => withCdnImages(withProductSearchTerms(withProductName(item)));
const loadLiveCatalog = async () => {
  const [products, categories] = await Promise.all([apiRequest("/products?limit=1000"), apiRequest("/categories")]);
  return { products, categories };
};
onPublicCatalogChanged(() => {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(CATALOG_CHANGED_EVENT));
});
async function publicCatalog() {
  const value = await readPublicCatalog();
  refreshPublicCatalog(loadLiveCatalog);
  return value;
}
const authRoutesWithoutRefresh = new Set(["/auth/register", "/auth/login", "/auth/refresh", "/auth/logout"]);

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function setAccessToken(token) {
  accessToken = token || "";
  if (typeof window === "undefined") return;
  try {
    if (token) sessionStorage.setItem("legacyAccessToken", token);
    else sessionStorage.removeItem("legacyAccessToken");
  } catch { /* The access token remains in memory for this tab. */ }
  try {
    if (token) localStorage.setItem(AUTH_SESSION_KEY, "true");
    else localStorage.removeItem(AUTH_SESSION_KEY);
  } catch { /* A storage restriction must not turn a successful login into an error. */ }
}

export function hasStoredAuthSession() {
  if (typeof window === "undefined") return false;
  if (accessToken) return true;
  try { return Boolean(localStorage.getItem(AUTH_SESSION_KEY)); } catch { return false; }
}

async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh`, { method: "POST", credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Session refresh failed");
        const payload = await response.json();
        setAccessToken(payload.data.accessToken);
        return payload.data;
      })
      .catch((error) => {
        setAccessToken("");
        throw error;
      })
      .finally(() => { refreshPromise = undefined; });
  }
  return refreshPromise;
}

export async function apiRequest(path, options = {}, allowRefresh = true, includeMeta = false) {
  const headers = new Headers(options.headers);
  const isForm = options.body instanceof FormData;
  if (options.body && !isForm) headers.set("content-type", "application/json");
  if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: "include" });
  if (response.status === 401 && allowRefresh && !authRoutesWithoutRefresh.has(path)) {
    try {
      await refreshSession();
      return apiRequest(path, options, false, includeMeta);
    } catch {
      setAccessToken("");
    }
  }
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const details = Array.isArray(payload?.error?.details) ? payload.error.details : [];
    const detailMessage = details
      .map((detail) => `${detail.field ? `${detail.field}: ` : ""}${detail.message}`)
      .filter(Boolean)
      .join(" · ");
    throw new ApiError(detailMessage || payload?.error?.message || "The request could not be completed", response.status, payload?.error?.code, details);
  }
  return includeMeta ? { data: payload.data, meta: payload.meta || {} } : payload.data;
}

function notifyCatalogChanged() {
  if (!apiCatalogMode) refreshPublicCatalog(loadLiveCatalog, { force: true });
  const changedAt = String(Date.now());
  writeStorage(CATALOG_CHANGED_STORAGE_KEY, changedAt);
  window.dispatchEvent(new CustomEvent(CATALOG_CHANGED_EVENT, { detail: { changedAt } }));
}

function notifyOrderStatusChanged() {
  const changedAt = String(Date.now());
  writeStorage(ORDER_STATUS_CHANGED_STORAGE_KEY, changedAt);
  window.dispatchEvent(new CustomEvent(ORDER_STATUS_CHANGED_EVENT, { detail: { changedAt } }));
}

export const authApi = {
  async restore() {
    const data = await refreshSession();
    return data.user;
  },
  async register(input) {
    const data = await apiRequest("/auth/register", { method: "POST", body: JSON.stringify(input) }, false);
    setAccessToken(data.accessToken);
    return data.user;
  },
  async login(input) {
    const data = await apiRequest("/auth/login", { method: "POST", body: JSON.stringify(input) }, false);
    setAccessToken(data.accessToken);
    return data.user;
  },
  updateProfile: (input) => apiRequest("/auth/me", { method: "PATCH", body: JSON.stringify(input) }),
  updateAvatar(file) {
    const body = new FormData();
    body.append("file", file);
    return apiRequest("/auth/me/avatar", { method: "PATCH", body });
  },
  async logout() {
    await apiRequest("/auth/logout", { method: "POST" }, false);
    setAccessToken("");
  },
};

export const catalogApi = {
  list: async () => (apiCatalogMode ? await apiRequest("/products?limit=1000") : (await publicCatalog()).products).map(namedProduct),
  get: async (slug) => {
    if (!apiCatalogMode) {
      const item = (await publicCatalog()).products.find(product => product.id === slug);
      if (item) return namedProduct(item);
    }
    return namedProduct(await apiRequest(`/products/${encodeURIComponent(slug)}`));
  },
  refreshPublic: () => apiCatalogMode ? Promise.resolve() : refreshPublicCatalog(loadLiveCatalog, { force: true }),
  adminList: ({ page = 1, limit = 50, category = "all", search = "" } = {}) => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      includeInactive: "true",
      adminList: "true",
    });
    if (category && category !== "all") params.set("category", category);
    if (search.trim()) params.set("search", search.trim());
    return apiRequest(`/products?${params.toString()}`, {}, true, true);
  },
  async create(input) {
    const product = await apiRequest("/products", { method: "POST", body: JSON.stringify(input) });
    notifyCatalogChanged();
    return product;
  },
  async update(slug, input) {
    const product = await apiRequest(`/products/${encodeURIComponent(slug)}`, { method: "PATCH", body: JSON.stringify(input) });
    notifyCatalogChanged();
    return product;
  },
  async restore(slug) {
    const product = await apiRequest(`/products/${encodeURIComponent(slug)}/restore`, { method: "PATCH" });
    notifyCatalogChanged();
    return product;
  },
  async remove(slug) {
    const result = await apiRequest(`/products/${encodeURIComponent(slug)}`, { method: "DELETE" });
    notifyCatalogChanged();
    return result;
  },
};

export const categoryApi = {
  list: async () => apiCatalogMode ? apiRequest("/categories") : (await publicCatalog()).categories,
  adminList: () => apiRequest("/categories?includeInactive=true"),
  async create(input) {
    const category = await apiRequest("/categories", { method: "POST", body: JSON.stringify(input) });
    notifyCatalogChanged();
    return category;
  },
  async update(slug, input) {
    const category = await apiRequest(`/categories/${encodeURIComponent(slug)}`, { method: "PATCH", body: JSON.stringify(input) });
    notifyCatalogChanged();
    return category;
  },
  async remove(slug) {
    const result = await apiRequest(`/categories/${encodeURIComponent(slug)}`, { method: "DELETE" });
    notifyCatalogChanged();
    return result;
  },
  async restore(slug) {
    const category = await apiRequest(`/categories/${encodeURIComponent(slug)}/restore`, { method: "PATCH" });
    notifyCatalogChanged();
    return category;
  },
};

export const quoteApi = {
  create: (input) => apiRequest("/quotes", { method: "POST", body: JSON.stringify(input) }),
  validateCoupon: (input) => apiRequest("/quotes/coupons/validate", { method: "POST", body: JSON.stringify(input) }, false),
  track: (input) => apiRequest("/quotes/track", { method: "POST", body: JSON.stringify(input) }, false),
  mine: () => apiRequest("/quotes/mine?limit=100"),
  getMine: (id) => apiRequest(`/quotes/mine/${encodeURIComponent(id)}`),
  acceptMine: (id) => apiRequest(`/quotes/mine/${encodeURIComponent(id)}/accept`, { method: "POST" }),
  contactSalesMine: (id, channel) => apiRequest(`/quotes/mine/${encodeURIComponent(id)}/contact-sales`, { method: "POST", body: JSON.stringify(channel ? { channel } : {}) }),
  public: (reference, accessToken) => apiRequest(`/quotes/public/${encodeURIComponent(reference)}`, { headers: { "x-quote-token": accessToken || "" } }, false),
  accept: (reference, accessToken) => apiRequest(`/quotes/public/${encodeURIComponent(reference)}/accept`, { method: "POST", headers: { "x-quote-token": accessToken || "" } }, false),
  contactSales: (reference, accessToken, channel) => apiRequest(`/quotes/public/${encodeURIComponent(reference)}/contact-sales`, {
    method: "POST",
    headers: { "x-quote-token": accessToken || "" },
    body: JSON.stringify(channel ? { channel } : {}),
  }, false),
  customPricing: () => apiRequest("/quotes/custom-pricing", {}, false),
};

export const orderApi = {
  mine: () => apiRequest("/orders/mine?limit=100"),
  getMine: (id) => apiRequest(`/orders/mine/${encodeURIComponent(id)}`),
  publicByQuote: (reference, accessToken) => apiRequest(`/orders/public/by-quote/${encodeURIComponent(reference)}`, {
    headers: { "x-quote-token": accessToken || "" },
  }, false),
};

export const paymentApi = {
  createOrder: (quoteReference, quoteToken) => apiRequest("/payments/orders", {
    method: "POST",
    headers: { "x-quote-token": quoteToken || "" },
    body: JSON.stringify({ quoteReference }),
  }),
  async verify(input, quoteToken) {
    const result = await apiRequest("/payments/verify", {
      method: "POST",
      headers: { "x-quote-token": quoteToken || "" },
      body: JSON.stringify(input),
    });
    notifyOrderStatusChanged();
    return result;
  },
  reconcile: (quoteReference, quoteToken) => apiRequest("/payments/reconcile", {
    method: "POST",
    headers: { "x-quote-token": quoteToken || "" },
    body: JSON.stringify({ quoteReference }),
  }),
  async confirmManual(quoteId) {
    const result = await apiRequest(`/payments/manual/${encodeURIComponent(quoteId)}/confirm`, { method: "POST" });
    notifyOrderStatusChanged();
    return result;
  },
};

export const adminApi = {
  summary: () => apiRequest("/admin/summary"),
  listTeam: () => apiRequest("/admin/team"),
  createTeamMember: (input) => apiRequest("/admin/team", { method: "POST", body: JSON.stringify(input) }),
  updateTeamMember: (id, input) => apiRequest(`/admin/team/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) }),
  deleteTeamMember: (id) => apiRequest(`/admin/team/${encodeURIComponent(id)}`, { method: "DELETE" }),
  listInquiries: () => apiRequest("/inquiries?limit=100"),
  getInquiry: (id) => apiRequest(`/inquiries/${encodeURIComponent(id)}`),
  async updateInquiry(id, input) {
    const inquiry = await apiRequest(`/inquiries/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
    notifyOrderStatusChanged();
    return inquiry;
  },
  async assignInquiry(id, assigneeId) {
    const inquiry = await apiRequest(`/inquiries/${encodeURIComponent(id)}/assignment`, { method: "PATCH", body: JSON.stringify({ assigneeId: assigneeId || null }) });
    notifyOrderStatusChanged();
    return inquiry;
  },
  listQuotes: () => apiRequest("/quotes?limit=100"),
  getQuote: (id) => apiRequest(`/quotes/${encodeURIComponent(id)}`),
  async updateQuote(id, input) {
    const quote = await apiRequest(`/quotes/${encodeURIComponent(id)}/status`, { method: "PATCH", body: JSON.stringify(input) });
    notifyOrderStatusChanged();
    return quote;
  },
  async assignQuote(id, assigneeId) {
    const quote = await apiRequest(`/quotes/${encodeURIComponent(id)}/assignment`, { method: "PATCH", body: JSON.stringify({ assigneeId: assigneeId || null }) });
    notifyOrderStatusChanged();
    return quote;
  },
  listOrders: () => apiRequest("/orders?limit=100"),
  getOrder: (id) => apiRequest(`/orders/${encodeURIComponent(id)}`),
  async updateOrder(id, input) {
    const order = await apiRequest(`/orders/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
    notifyOrderStatusChanged();
    return order;
  },
  async assignOrder(id, assigneeId) {
    const order = await apiRequest(`/orders/${encodeURIComponent(id)}/assignment`, { method: "PATCH", body: JSON.stringify({ assigneeId: assigneeId || null }) });
    notifyOrderStatusChanged();
    return order;
  },
  getSettings: () => apiRequest("/settings"),
  updateSettings: (input) => apiRequest("/settings", { method: "PATCH", body: JSON.stringify(input) }),
  listCoupons: () => apiRequest("/quotes/coupons?limit=100"),
  createCoupon: (input) => apiRequest("/quotes/coupons", { method: "POST", body: JSON.stringify(input) }),
  updateCoupon: (id, input) => apiRequest(`/quotes/coupons/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) }),
};

export const salesApi = {
  revision: () => apiRequest("/sales/revision"),
  summary: () => apiRequest("/sales/summary"),
  team: () => apiRequest("/sales/team"),
  listInquiries: () => apiRequest("/inquiries?limit=100"),
  getInquiry: (id) => apiRequest(`/inquiries/${encodeURIComponent(id)}`),
  async updateInquiry(id, input) {
    const inquiry = await apiRequest(`/inquiries/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
    notifyOrderStatusChanged();
    return inquiry;
  },
  async markLeadViewed(kind, id) {
    return apiRequest(`/sales/leads/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/viewed`, { method: "POST" });
  },
  listQuotes: (view = "all") => apiRequest(`/quotes?limit=100&pipeline=open&view=${encodeURIComponent(view)}`),
  getQuote: (id) => apiRequest(`/quotes/${encodeURIComponent(id)}`),
  async claimQuote(id) {
    const quote = await apiRequest(`/quotes/${encodeURIComponent(id)}/claim`, { method: "POST" });
    notifyOrderStatusChanged();
    return quote;
  },
  async assignQuote(id, assigneeId) {
    const quote = await apiRequest(`/quotes/${encodeURIComponent(id)}/assignment`, { method: "PATCH", body: JSON.stringify({ assigneeId: assigneeId || null }) });
    notifyOrderStatusChanged();
    return quote;
  },
  async updateQuote(id, input) {
    const quote = await apiRequest(`/quotes/${encodeURIComponent(id)}/status`, { method: "PATCH", body: JSON.stringify(input) });
    notifyOrderStatusChanged();
    return quote;
  },
  listOrders: (view = "all") => apiRequest(`/orders?limit=100&view=${encodeURIComponent(view)}`),
  getOrder: (id) => apiRequest(`/orders/${encodeURIComponent(id)}`),
  async claimOrder(id) {
    const order = await apiRequest(`/orders/${encodeURIComponent(id)}/claim`, { method: "POST" });
    notifyOrderStatusChanged();
    return order;
  },
  async assignOrder(id, assigneeId) {
    const order = await apiRequest(`/orders/${encodeURIComponent(id)}/assignment`, { method: "PATCH", body: JSON.stringify({ assigneeId: assigneeId || null }) });
    notifyOrderStatusChanged();
    return order;
  },
  async updateOrder(id, input) {
    const order = await apiRequest(`/orders/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
    notifyOrderStatusChanged();
    return order;
  },
};

export const inquiryApi = {
  mine: () => apiRequest("/inquiries/mine"),
  publicList: (inquiries) => apiRequest("/inquiries/public", { method: "POST", body: JSON.stringify({ inquiries }) }, false),
};

export const settingsApi = {
  get: () => apiRequest("/settings"),
};

export async function uploadArtwork(file) {
  const body = new FormData();
  body.append("file", file);
  return apiRequest("/uploads/image", { method: "POST", body });
}

export async function uploadProductImage(file) {
  const body = new FormData();
  body.append("file", file);
  return apiRequest("/uploads/product-image", { method: "POST", body });
}

export async function submitInquiry(formData) {
  return apiRequest("/inquiries", { method: "POST", body: formData }, false);
}
