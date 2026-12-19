import { BUSINESS_ADDRESS, BUSINESS_MAP_URL } from "../config/business.js";
import { BrandLockup } from "../components/layout/BrandMark.jsx";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, NavLink, useLocation, useParams } from "@/compat/navigation";
import { useAuth } from "../context/AuthContext.jsx";
import { adminApi, catalogApi, categoryApi, uploadProductImage } from "../services/apiClient.js";
import { squareThumbnail } from "../utils/cloudinaryImage.js";
import "../styles/pages/admin.css";
import SimpleInbox from "../components/admin/SimpleInbox.jsx";
import GuideQuestions from "../components/admin/GuideQuestions.jsx";

const productTemplate = {
  slug: "",
  sku: "",
  name: "",
  category: "trophies",
  price: "",
  tag: "",
  description: "",
  badge: "",
  imageUrls: "",
  material: "",
  size: "",
  delivery: "",
  useCase: "",
  minOrder: 1,
  isActive: true,
};

const categoryTemplate = {
  slug: "",
  name: "",
  description: "",
  imageUrl: "",
  sortOrder: 0,
  isActive: true,
};

const couponTemplate = {
  code: "",
  type: "percentage",
  value: "",
  minimumSubtotal: 0,
  maximumDiscount: "",
  active: true,
  startsAt: "",
  expiresAt: "",
};

const settingsTemplate = {
  businessName: "Award Arts",
  email: "orders@awardarts.in",
  phone: "",
  whatsapp: "91XXXXXXXXXX",
  address: BUSINESS_ADDRESS,
  timings: "Mon-Sat, 10:00 AM - 7:00 PM",
  mapUrl: BUSINESS_MAP_URL,
  instagramUrl: "",
  facebookUrl: "",
};

const sections = [
  ["dashboard", "Inbox"],
  ["products", "Products"],
  ["categories", "Categories"],
  ["coupons", "Coupons"],
  ["inquiries", "Inquiries"],
  ["orders", "Orders"],
  ["questions", "Chat questions"],
  ["settings", "Settings"],
];

const adminProductPageSize = 50;

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function formatMoney(value) {
  return `Rs. ${Number(value || 0).toLocaleString("en-IN")}`;
}

function getId(item) {
  return item?._id || item?.id || item?.databaseId;
}

function AdminGuard({ children }) {
  const location = useLocation();
  const { user, loading } = useAuth();
  if (loading) return <main className="admin-loading">Loading admin...</main>;
  if (!user || user.role !== "admin") {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}

export { AdminGuard };

export default function AdminPanelPage() {
  const { section = "dashboard" } = useParams();
  const activeSection = sections.some(([key]) => key === section) ? section : "dashboard";
  const { user, logout } = useAuth();
  const [categories, setCategories] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [settings, setSettings] = useState(settingsTemplate);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const isInbox = ["dashboard", "inquiries", "orders"].includes(activeSection);
  const categoryOptions = categories.filter((item) => item.isActive !== false);
  const refreshAll = useCallback(async () => {
    setRefreshKey((key) => key + 1);
    if (isInbox || activeSection === "questions") return;
    setLoading(true); setError("");
    try {
      const [categoryData, couponData, settingsData] = await Promise.all([categoryApi.adminList(), adminApi.listCoupons(), adminApi.getSettings()]);
      setCategories(categoryData || []); setCoupons(couponData || []);
      setSettings({ ...settingsTemplate, ...(settingsData || {}) });
    } catch (err) { setError(err.message || "Could not load admin data."); }
    finally { setLoading(false); }
  }, [isInbox, activeSection]);
  useEffect(() => { refreshAll(); }, [refreshAll]);
  useEffect(() => { document.title = "Admin " + sections.find(([key]) => key === activeSection)?.[1] + " - Award Arts"; }, [activeSection]);
  const announce = (message) => { setNotice(message); window.setTimeout(() => setNotice(""), 3200); };
  const fail = (err) => setError(err.message || "The action could not be completed.");
  return <AdminGuard><main className="admin-shell">
    <aside className="admin-sidebar"><Link className="admin-brand" to="/admin/dashboard" aria-label="Award Arts admin"><BrandLockup /><span>Admin workspace</span></Link>
      <nav className="admin-nav" aria-label="Admin sections">{sections.map(([key, label]) => <NavLink key={key} to={"/admin/" + key} className={activeSection === key ? "active" : ""}>{label}</NavLink>)}</nav>
      <div className="admin-user-box"><span>{user?.firstName} {user?.lastName}</span><small>{user?.email}</small><button type="button" onClick={logout}>Logout</button></div>
    </aside>
    <section className="admin-main"><header className="admin-topbar"><div><p className="admin-eyebrow">Admin panel</p><h1>{sections.find(([key]) => key === activeSection)?.[1]}</h1></div><button className="admin-secondary-button" type="button" onClick={refreshAll}>Refresh</button></header>
      {notice && <p className="admin-alert admin-alert-success" role="status">{notice}</p>}{error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
      {activeSection === "questions" ? <GuideQuestions refreshKey={refreshKey} /> : isInbox ? <SimpleInbox key={activeSection} kind={activeSection === "inquiries" ? "inquiry" : activeSection === "orders" ? "order" : "all"} refreshKey={refreshKey} /> : loading ? <p className="admin-empty">Loading…</p> : <>
        {activeSection === "products" && <ProductManager categories={categoryOptions.length ? categoryOptions : [{ slug: "trophies", name: "Trophies" }]} onError={fail} onSaved={() => { announce("Product saved."); refreshAll(); }} />}
        {activeSection === "categories" && <CategoryManager categories={categories} onError={fail} onSaved={() => { announce("Category saved."); refreshAll(); }} />}
        {activeSection === "coupons" && <CouponManager coupons={coupons} onError={fail} onSaved={() => { announce("Coupon saved."); refreshAll(); }} />}
        {activeSection === "settings" && <SettingsManager settings={settings} onError={fail} onSaved={(value) => { setSettings(value); announce("Settings saved."); }} />}
      </>}
    </section>
  </main></AdminGuard>;
}

function ProductManager({ categories, onSaved, onError }) {
  const [form, setForm] = useState(productTemplate);
  const [editingSlug, setEditingSlug] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingEditSlug, setLoadingEditSlug] = useState("");
  const [uploadingImages, setUploadingImages] = useState(false);
  const [activeView, setActiveView] = useState("list");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [products, setProducts] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listMeta, setListMeta] = useState({
    page: 1,
    pages: 1,
    total: 0,
    activeTotal: 0,
    categoryCounts: {},
  });
  const categoryNames = useMemo(() => new Map(categories.map((category) => [category.slug || category.id, category.name])), [categories]);

  useEffect(() => {
    let active = true;
    setListLoading(true);
    catalogApi.adminList({ page, limit: adminProductPageSize, category: categoryFilter })
      .then((result) => {
        if (!active) return;
        setProducts(result.data || []);
        setListMeta((current) => ({ ...current, ...(result.meta || {}) }));
      })
      .catch((requestError) => {
        if (active) onError(requestError);
      })
      .finally(() => {
        if (active) setListLoading(false);
      });
    return () => { active = false; };
  }, [categoryFilter, page]);

  const groupedProducts = useMemo(() => {
    const groups = new Map();
    products.forEach((product) => {
      const key = product.category || "uncategorized";
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          name: categoryNames.get(key) || key.replaceAll("-", " "),
          products: [],
        });
      }
      groups.get(key).products.push(product);
    });
    return [...groups.values()]
      .map((group) => ({
        ...group,
        products: group.products.sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [categoryNames, products]);
  const categoryFilters = useMemo(() => {
    const counts = listMeta.categoryCounts || {};
    const allCount = Object.values(counts).reduce((sum, item) => sum + (item.total || 0), 0);
    const knownKeys = new Set(categories.map((category) => category.slug || category.id));
    const known = categories
      .map((category) => {
        const key = category.slug || category.id;
        return { key, name: category.name, count: counts[key]?.total || 0 };
      })
      .filter((category) => category.count > 0);
    const unknown = Object.entries(counts)
      .filter(([key, item]) => !knownKeys.has(key) && item.total > 0)
      .map(([key, item]) => ({ key, name: key.replaceAll("-", " "), count: item.total }));
    return [{ key: "all", name: "All", count: allCount }, ...known, ...unknown];
  }, [categories, listMeta.categoryCounts]);
  const visibleGroups = groupedProducts;
  const activeCount = listMeta.activeTotal || 0;

  const selectCategory = (key) => {
    setCategoryFilter(key);
    setPage(1);
  };

  const set = (key, value) => setForm((current) => {
    const next = { ...current, [key]: value };
    if (key === "name" && !editingSlug) next.slug = slugify(value);
    return next;
  });

  const imageUrls = useMemo(() => form.imageUrls.split("\n").map((url) => url.trim()).filter(Boolean).slice(0, 4), [form.imageUrls]);

  const setImageUrls = (urls) => set("imageUrls", urls.filter(Boolean).slice(0, 4).join("\n"));

  const editProduct = async (summaryProduct) => {
    const slug = summaryProduct.id || summaryProduct.slug;
    setLoadingEditSlug(slug);
    try {
      const product = await catalogApi.get(slug);
      setEditingSlug(slug);
      setForm({
        ...productTemplate,
        slug,
        sku: product.sku || "",
        name: product.name || "",
        category: product.category || categories[0]?.slug || "trophies",
        price: product.price || "",
        tag: product.tag || "",
        description: product.description || "",
        badge: product.badge || "",
        imageUrls: (product.images?.length ? product.images.map((image) => image.url) : [product.image]).filter(Boolean).join("\n"),
        material: product.material || "",
        size: product.size || "",
        delivery: product.delivery || "",
        useCase: product.useCase || "",
        minOrder: product.minOrder || 1,
        isActive: product.isActive !== false,
      });
      setActiveView("form");
    } catch (requestError) {
      onError(requestError);
    } finally {
      setLoadingEditSlug("");
    }
  };

  const reset = () => {
    setEditingSlug("");
    setForm(productTemplate);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        minOrder: Number(form.minOrder || 1),
        images: imageUrls.map((url) => ({ url, alt: form.name })),
      };
      delete payload.imageUrls;
      if (editingSlug) await catalogApi.update(editingSlug, payload);
      else await catalogApi.create(payload);
      reset();
      onSaved();
      setActiveView("list");
    } catch (requestError) {
      onError(requestError);
    } finally {
      setSaving(false);
    }
  };

  const archive = async (product) => {
    try {
      await catalogApi.remove(product.id || product.slug);
      onSaved();
    } catch (requestError) {
      onError(requestError);
    }
  };

  const uploadImages = async (files) => {
    const selectedFiles = Array.from(files || []);
    if (!selectedFiles.length) return;
    const availableSlots = Math.max(4 - imageUrls.length, 0);
    if (!availableSlots) {
      onError(new Error("Maximum 4 product images are allowed."));
      return;
    }
    setUploadingImages(true);
    try {
      const uploads = await Promise.all(selectedFiles.slice(0, availableSlots).map((file) => uploadProductImage(file)));
      setImageUrls([...imageUrls, ...uploads.map((item) => item.url)]);
    } catch (requestError) {
      onError(requestError);
    } finally {
      setUploadingImages(false);
    }
  };

  const removeImage = (url) => setImageUrls(imageUrls.filter((item) => item !== url));

  const restore = async (product) => {
    try {
      await catalogApi.restore(product.id || product.slug);
      onSaved();
    } catch (requestError) {
      onError(requestError);
    }
  };

  return (
    <section className="admin-product-workspace">
      <div className="admin-product-switcher" role="tablist" aria-label="Product manager views">
        <button type="button" className={activeView === "list" ? "active" : ""} onClick={() => setActiveView("list")}>Product List</button>
        <button type="button" className={activeView === "form" ? "active" : ""} onClick={() => setActiveView("form")}>{editingSlug ? "Edit Product" : "Add Product"}</button>
      </div>

      {activeView === "form" ? <form className="admin-form-panel admin-product-form" onSubmit={submit}>
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">Catalog item</p>
            <h2>{editingSlug ? "Edit product" : "Add product"}</h2>
          </div>
          <span className={`admin-status-pill ${form.isActive ? "is-active" : "is-inactive"}`}>{form.isActive ? "Active" : "Inactive"}</span>
        </div>

        <div className="admin-form-section">
          <h3>Identity</h3>
          <div className="admin-form-grid">
            <Field label="Name"><input required value={form.name} onChange={(event) => set("name", event.target.value)} /></Field>
            <Field label="Category">
              <select required value={form.category} onChange={(event) => set("category", event.target.value)}>
                {categories.map((category) => <option key={category.slug || category.id} value={category.slug || category.id}>{category.name}</option>)}
              </select>
            </Field>
            <Field label="Slug"><input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug} onChange={(event) => set("slug", event.target.value)} /></Field>
            <Field label="SKU"><input required value={form.sku} onChange={(event) => set("sku", event.target.value.toUpperCase())} /></Field>
          </div>
        </div>

        <div className="admin-form-section">
          <h3>Pricing and specs</h3>
          <div className="admin-form-grid">
            <Field label="Price"><input min="0" required type="number" value={form.price} onChange={(event) => set("price", event.target.value)} /></Field>
            <Field label="Minimum order"><input min="1" required type="number" value={form.minOrder} onChange={(event) => set("minOrder", event.target.value)} /></Field>
            <Field label="Material"><input value={form.material} onChange={(event) => set("material", event.target.value)} /></Field>
            <Field label="Size"><input value={form.size} onChange={(event) => set("size", event.target.value)} /></Field>
            <Field label="Delivery"><input value={form.delivery} onChange={(event) => set("delivery", event.target.value)} /></Field>
            <Field label="Use case"><input value={form.useCase} onChange={(event) => set("useCase", event.target.value)} /></Field>
          </div>
        </div>

        <div className="admin-form-section">
          <h3>Description and media</h3>
          <div className="admin-form-grid">
            <Field label="Tag"><input value={form.tag} onChange={(event) => set("tag", event.target.value)} /></Field>
            <Field label="Badge"><input value={form.badge} onChange={(event) => set("badge", event.target.value)} /></Field>
          </div>
          <Field label="Description"><textarea required rows="4" value={form.description} onChange={(event) => set("description", event.target.value)} /></Field>
          <Field label="Image URLs"><textarea rows="3" value={form.imageUrls} onChange={(event) => setImageUrls(event.target.value.split("\n"))} placeholder="/images/example.jpg" /></Field>
          <div className="admin-product-images">
            <div className="admin-product-upload-head">
              <span>{imageUrls.length}/4 images</span>
              <label>
                {uploadingImages ? "Uploading..." : "Upload images"}
                <input accept="image/png,image/jpeg,image/webp,image/svg+xml" disabled={uploadingImages || imageUrls.length >= 4} multiple type="file" onChange={(event) => { uploadImages(event.target.files); event.target.value = ""; }} />
              </label>
            </div>
            <div className="admin-product-image-grid">
              {imageUrls.length ? imageUrls.map((url, index) => (
                <figure key={url}>
                  <img src={url} alt="" />
                  <figcaption>{index === 0 ? "Main image" : `Image ${index + 1}`}</figcaption>
                  <button type="button" onClick={() => removeImage(url)}>Remove</button>
                </figure>
              )) : <p className="admin-muted">Upload or paste up to 4 product images. First image is used as the main catalogue image.</p>}
            </div>
          </div>
        </div>

        <label className="admin-check"><input checked={form.isActive} type="checkbox" onChange={(event) => set("isActive", event.target.checked)} /> Active product</label>
        <div className="admin-button-row">
          <button className="admin-primary-button" disabled={saving} type="submit">{saving ? "Saving..." : "Save product"}</button>
          <button className="admin-secondary-button" type="button" onClick={reset}>Clear</button>
        </div>
      </form> : null}

      {activeView === "list" ? <div className="admin-product-list-panel">
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">Category view</p>
            <h2>Product list</h2>
          </div>
          <div className="admin-list-stats">
            <span><strong>{listMeta.total || 0}</strong> Total</span>
            <span><strong>{activeCount}</strong> Active</span>
          </div>
        </div>

        <div className="admin-category-toggle" aria-label="Filter products by category">
          {categoryFilters.map((category) => (
            <button type="button" className={categoryFilter === category.key ? "active" : ""} key={category.key} onClick={() => selectCategory(category.key)}>
              <span>{category.name}</span>
              <strong>{category.count}</strong>
            </button>
          ))}
        </div>

        {listLoading ? <p className="admin-empty">Loading products...</p> : visibleGroups.length ? visibleGroups.map((group) => {
          const groupStats = listMeta.categoryCounts?.[group.key];
          const groupTotal = groupStats?.total || group.products.length;
          const groupActive = groupStats?.active ?? group.products.filter((product) => product.isActive !== false).length;
          return (
            <section className="admin-category-group" key={group.key}>
              <header className="admin-category-head">
                <div>
                  <h3>{group.name}</h3>
                  <span>{group.key}</span>
                </div>
                <div className="admin-category-count">
                  <strong>{groupTotal}</strong>
                  <span>{groupActive} active</span>
                </div>
              </header>
              <div className="admin-product-stack">
                {group.products.map((product) => (
                  <article className="admin-product-row" key={product.id || product.slug}>
                    <div className="admin-product-thumb">
                      {product.image ? (
                        <img
                          src={squareThumbnail(product.image, 112)}
                          alt=""
                          width="56"
                          height="56"
                          loading="lazy"
                          decoding="async"
                          fetchPriority="low"
                        />
                      ) : <span>{product.name.slice(0, 2).toUpperCase()}</span>}
                    </div>
                    <div className="admin-product-main">
                      <div>
                        <strong>{product.name}</strong>
                        <small>{product.sku || product.id || product.slug}</small>
                      </div>
                      <div className="admin-product-meta">
                        <span>{formatMoney(product.price)}</span>
                        <span>Min {product.minOrder || 1}</span>
                        <span>{product.material || "No material"}</span>
                      </div>
                    </div>
                    <span className={`admin-status-pill ${product.isActive === false ? "is-inactive" : "is-active"}`}>{product.isActive === false ? "Inactive" : "Active"}</span>
                    <div className="admin-row-actions">
                      <button disabled={loadingEditSlug === (product.id || product.slug)} type="button" onClick={() => editProduct(product)}>
                        {loadingEditSlug === (product.id || product.slug) ? "Loading..." : "Edit"}
                      </button>
                      {product.isActive === false
                        ? <button type="button" onClick={() => restore(product)}>Restore</button>
                        : <button type="button" onClick={() => archive(product)}>Archive</button>}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        }) : <p className="admin-empty">No products found.</p>}

        {!listLoading && listMeta.pages > 1 ? (
          <nav className="admin-product-pagination" aria-label="Product list pages">
            <button disabled={page <= 1} type="button" onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</button>
            <span>Page <strong>{listMeta.page || page}</strong> of <strong>{listMeta.pages}</strong></span>
            <button disabled={page >= listMeta.pages} type="button" onClick={() => setPage((current) => Math.min(listMeta.pages, current + 1))}>Next</button>
          </nav>
        ) : null}
      </div> : null}
    </section>
  );
}

function CategoryManager({ categories, onSaved, onError }) {
  const [form, setForm] = useState(categoryTemplate);
  const [editingSlug, setEditingSlug] = useState("");
  const [activeView, setActiveView] = useState("list");
  const activeCount = categories.filter((category) => category.isActive !== false).length;
  const sortedCategories = useMemo(() => [...categories].sort((a, b) => {
    const orderDiff = Number(a.sortOrder || 0) - Number(b.sortOrder || 0);
    return orderDiff || a.name.localeCompare(b.name);
  }), [categories]);

  const set = (key, value) => setForm((current) => {
    const next = { ...current, [key]: value };
    if (key === "name" && !editingSlug) next.slug = slugify(value);
    return next;
  });

  const submit = async (event) => {
    event.preventDefault();
    try {
      const payload = { ...form, sortOrder: Number(form.sortOrder || 0) };
      if (editingSlug) await categoryApi.update(editingSlug, payload);
      else await categoryApi.create(payload);
      setForm(categoryTemplate);
      setEditingSlug("");
      onSaved();
      setActiveView("list");
    } catch (requestError) {
      onError(requestError);
    }
  };

  const edit = (category) => {
    setEditingSlug(category.slug);
    setForm({ ...categoryTemplate, ...category });
    setActiveView("form");
  };

  const archive = async (category) => {
    try {
      await categoryApi.remove(category.slug);
      onSaved();
    } catch (requestError) {
      onError(requestError);
    }
  };

  const restore = async (category) => {
    try {
      await categoryApi.restore(category.slug);
      onSaved();
    } catch (requestError) {
      onError(requestError);
    }
  };

  return (
    <section className="admin-category-workspace">
      <div className="admin-product-switcher" role="tablist" aria-label="Category manager views">
        <button type="button" className={activeView === "list" ? "active" : ""} onClick={() => setActiveView("list")}>Category List</button>
        <button type="button" className={activeView === "form" ? "active" : ""} onClick={() => setActiveView("form")}>{editingSlug ? "Edit Category" : "Add Category"}</button>
      </div>

      {activeView === "form" ? <form className="admin-form-panel admin-category-form" onSubmit={submit}>
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">Catalog group</p>
            <h2>{editingSlug ? "Edit category" : "Add category"}</h2>
          </div>
          <span className={`admin-status-pill ${form.isActive ? "is-active" : "is-inactive"}`}>{form.isActive ? "Active" : "Inactive"}</span>
        </div>

        <div className="admin-form-section">
          <h3>Category details</h3>
          <div className="admin-form-grid">
            <Field label="Name"><input required value={form.name} onChange={(event) => set("name", event.target.value)} /></Field>
            <Field label="Slug"><input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug} onChange={(event) => set("slug", event.target.value)} /></Field>
            <Field label="Sort order"><input min="0" type="number" value={form.sortOrder} onChange={(event) => set("sortOrder", event.target.value)} /></Field>
            <Field label="Image URL"><input value={form.imageUrl} onChange={(event) => set("imageUrl", event.target.value)} /></Field>
          </div>
        </div>

        <div className="admin-form-section">
          <h3>Display copy</h3>
          <Field label="Description"><textarea rows="4" value={form.description} onChange={(event) => set("description", event.target.value)} /></Field>
        </div>

        <label className="admin-check"><input checked={form.isActive} type="checkbox" onChange={(event) => set("isActive", event.target.checked)} /> Active category</label>
        <div className="admin-button-row">
          <button className="admin-primary-button" type="submit">Save category</button>
          <button className="admin-secondary-button" type="button" onClick={() => { setEditingSlug(""); setForm(categoryTemplate); }}>Clear</button>
        </div>
      </form> : null}

      {activeView === "list" ? <div className="admin-category-list-panel">
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">Structured categories</p>
            <h2>Category list</h2>
          </div>
          <div className="admin-list-stats">
            <span><strong>{categories.length}</strong> Total</span>
            <span><strong>{activeCount}</strong> Active</span>
          </div>
        </div>

        <div className="admin-category-stack">
          {sortedCategories.length ? sortedCategories.map((category) => (
            <article className="admin-category-row" key={category.slug || category.id}>
              <div className="admin-category-thumb">
                {category.imageUrl ? <img src={category.imageUrl} alt="" /> : <span>{category.name.slice(0, 2).toUpperCase()}</span>}
              </div>
              <div className="admin-category-main">
                <div>
                  <strong>{category.name}</strong>
                  <small>{category.slug}</small>
                </div>
                <p>{category.description || "No description added."}</p>
                <div className="admin-product-meta">
                  <span>Order {Number(category.sortOrder || 0)}</span>
                </div>
              </div>
              <span className={`admin-status-pill ${category.isActive === false ? "is-inactive" : "is-active"}`}>{category.isActive === false ? "Inactive" : "Active"}</span>
              <div className="admin-row-actions">
                <button type="button" onClick={() => edit(category)}>Edit</button>
                {category.isActive === false
                  ? <button type="button" onClick={() => restore(category)}>Restore</button>
                  : <button type="button" onClick={() => archive(category)}>Archive</button>}
              </div>
            </article>
          )) : <p className="admin-empty">No categories found.</p>}
        </div>
      </div> : null}
    </section>
  );
}

function CouponManager({ coupons, onSaved, onError }) {
  const [form, setForm] = useState(couponTemplate);
  const [editingId, setEditingId] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const edit = (coupon) => {
    setEditingId(getId(coupon));
    setForm({
      ...couponTemplate,
      code: coupon.code || "",
      type: coupon.type || "percentage",
      value: coupon.value ?? "",
      minimumSubtotal: coupon.minimumSubtotal ?? 0,
      maximumDiscount: coupon.maximumDiscount ?? "",
      active: coupon.active !== false,
      startsAt: coupon.startsAt ? String(coupon.startsAt).slice(0, 10) : "",
      expiresAt: coupon.expiresAt ? String(coupon.expiresAt).slice(0, 10) : "",
    });
  };

  const reset = () => {
    setEditingId("");
    setForm(couponTemplate);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        code: form.code.toUpperCase(),
        value: Number(form.value),
        minimumSubtotal: Number(form.minimumSubtotal || 0),
        maximumDiscount: form.maximumDiscount === "" ? undefined : Number(form.maximumDiscount),
        startsAt: form.startsAt || undefined,
        expiresAt: form.expiresAt || undefined,
      };
      if (editingId) await adminApi.updateCoupon(editingId, payload);
      else await adminApi.createCoupon(payload);
      reset();
      onSaved();
    } catch (requestError) {
      onError(requestError);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (coupon) => {
    try {
      await adminApi.updateCoupon(getId(coupon), { active: !coupon.active });
      onSaved();
    } catch (requestError) {
      onError(requestError);
    }
  };

  return (
    <section className="admin-coupon-workspace">
      <div className="admin-section-heading">
        <div>
          <p className="admin-eyebrow">Discount control</p>
          <h2>Coupon dashboard</h2>
        </div>
        <div className="admin-list-stats">
          <span><strong>{coupons.length}</strong> Total</span>
          <span><strong>{coupons.filter((coupon) => coupon.active).length}</strong> Active</span>
        </div>
      </div>

      <div className="admin-two-column admin-coupon-layout">
        <form className="admin-form-panel" onSubmit={submit}>
          <h2>{editingId ? "Edit coupon" : "Add coupon"}</h2>
          <div className="admin-form-grid">
            <Field label="Code"><input required value={form.code} onChange={(event) => set("code", event.target.value.toUpperCase())} /></Field>
            <Field label="Type"><select value={form.type} onChange={(event) => set("type", event.target.value)}><option value="percentage">Percentage</option><option value="fixed">Fixed amount</option></select></Field>
            <Field label={form.type === "percentage" ? "Value %" : "Value Rs."}><input min="0" required type="number" value={form.value} onChange={(event) => set("value", event.target.value)} /></Field>
            <Field label="Minimum subtotal"><input min="0" type="number" value={form.minimumSubtotal} onChange={(event) => set("minimumSubtotal", event.target.value)} /></Field>
            <Field label="Maximum discount"><input min="0" type="number" value={form.maximumDiscount} onChange={(event) => set("maximumDiscount", event.target.value)} placeholder="Optional" /></Field>
            <Field label="Starts"><input type="date" value={form.startsAt} onChange={(event) => set("startsAt", event.target.value)} /></Field>
            <Field label="Expires"><input type="date" value={form.expiresAt} onChange={(event) => set("expiresAt", event.target.value)} /></Field>
          </div>
          <label className="admin-check"><input checked={form.active} type="checkbox" onChange={(event) => set("active", event.target.checked)} /> Active coupon</label>
          <div className="admin-button-row">
            <button className="admin-primary-button" disabled={saving} type="submit">{saving ? "Saving..." : "Save coupon"}</button>
            <button className="admin-secondary-button" type="button" onClick={reset}>Clear</button>
          </div>
        </form>

        <section className="admin-order-panel">
          {coupons.length ? (
            <div className="admin-coupon-stack">
              {coupons.map((coupon) => (
                <article className="admin-coupon-row" key={getId(coupon)}>
                  <div>
                    <strong>{coupon.code}</strong>
                    <small>{coupon.type === "percentage" ? `${coupon.value}% off` : `${formatMoney(coupon.value)} off`}</small>
                  </div>
                  <div>
                    <span>Min {formatMoney(coupon.minimumSubtotal)}</span>
                    <span>{coupon.maximumDiscount ? `Cap ${formatMoney(coupon.maximumDiscount)}` : "No cap"}</span>
                  </div>
                  <span className={`admin-status-pill ${coupon.active ? "is-active" : "is-inactive"}`}>{coupon.active ? "Active" : "Inactive"}</span>
                  <div className="admin-row-actions">
                    <button type="button" onClick={() => edit(coupon)}>Edit</button>
                    <button type="button" onClick={() => toggle(coupon)}>{coupon.active ? "Deactivate" : "Activate"}</button>
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="admin-empty">No coupons yet.</p>}
        </section>
      </div>
    </section>
  );
}

function SettingsManager({ settings, onSaved, onError }) {
  const [form, setForm] = useState(settings);
  const [pricingText, setPricingText] = useState(JSON.stringify(settings.customPricing || {}, null, 2));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
    setPricingText(JSON.stringify(settings.customPricing || {}, null, 2));
  }, [settings]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const customPricing = pricingText.trim() ? JSON.parse(pricingText) : undefined;
      const payload = {
        businessName: form.businessName,
        email: form.email,
        phone: form.phone || "",
        whatsapp: form.whatsapp || "",
        address: form.address,
        timings: form.timings || "",
        mapUrl: form.mapUrl || "",
        instagramUrl: form.instagramUrl || "",
        facebookUrl: form.facebookUrl || "",
        customPricing,
      };
      const nextSettings = await adminApi.updateSettings(payload);
      onSaved(nextSettings);
    } catch (requestError) {
      onError(requestError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="admin-form-panel admin-settings-form" onSubmit={submit}>
      <h2>Contact and site settings</h2>
      <div className="admin-form-grid">
        <Field label="Business name"><input required value={form.businessName} onChange={(event) => set("businessName", event.target.value)} /></Field>
        <Field label="Email"><input required type="email" value={form.email} onChange={(event) => set("email", event.target.value)} /></Field>
        <Field label="Phone"><input value={form.phone} onChange={(event) => set("phone", event.target.value)} /></Field>
        <Field label="WhatsApp"><input value={form.whatsapp} onChange={(event) => set("whatsapp", event.target.value)} /></Field>
        <Field label="Timings"><input value={form.timings} onChange={(event) => set("timings", event.target.value)} /></Field>
        <Field label="Map URL"><input value={form.mapUrl} onChange={(event) => set("mapUrl", event.target.value)} /></Field>
        <Field label="Instagram URL"><input value={form.instagramUrl} onChange={(event) => set("instagramUrl", event.target.value)} /></Field>
        <Field label="Facebook URL"><input value={form.facebookUrl} onChange={(event) => set("facebookUrl", event.target.value)} /></Field>
      </div>
      <Field label="Address"><textarea required rows="3" value={form.address} onChange={(event) => set("address", event.target.value)} /></Field>
      <Field label="Custom pricing JSON"><textarea rows="10" value={pricingText} onChange={(event) => setPricingText(event.target.value)} placeholder='{"tip":{"classic":300},"bulkDiscounts":[{"minQuantity":50,"rate":8}]}' /></Field>
      <button className="admin-primary-button" disabled={saving} type="submit">{saving ? "Saving..." : "Save settings"}</button>
    </form>
  );
}

function Field({ children, label }) {
  return (
    <label className="admin-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function DataTable({ columns, rows }) {
  if (!rows.length) return <p className="admin-empty">No records found.</p>;
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
