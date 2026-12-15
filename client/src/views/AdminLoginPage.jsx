import { BrandLockup } from "../components/layout/BrandMark.jsx";
import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "@/compat/navigation";
import { useAuth } from "../context/AuthContext.jsx";
import "../styles/pages/admin.css";

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading, login } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const devCredentials = process.env.NODE_ENV !== "production" ? {
    email: process.env.NEXT_PUBLIC_DEV_ADMIN_EMAIL || "",
    password: process.env.NEXT_PUBLIC_DEV_ADMIN_PASSWORD || "",
  } : null;
  const canFillDevLogin = Boolean(devCredentials?.email && devCredentials?.password);

  useEffect(() => {
    document.title = "Admin Login - Award Arts";
  }, []);

  if (!loading && user?.role === "admin") {
    return <Navigate to={location.state?.from || "/admin/dashboard"} replace />;
  }

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(form, { scope: "admin" });
      navigate(location.state?.from || "/admin/dashboard", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Admin login failed. Please check your details.");
    } finally {
      setSubmitting(false);
    }
  };

  const fillDevLogin = () => {
    if (!canFillDevLogin) return;
    setForm(devCredentials);
    setError("");
  };

  return (
    <main className="admin-login-page">
      <section className="admin-login-panel" aria-labelledby="admin-login-title">
        <div className="admin-login-media">
          <img src="https://res.cloudinary.com/negr8ym5/image/upload/v1797323271/award-arts/lossless/438adf98e85dc751bd48b914/hero-dfd29195ea59adf6.webp" alt="Premium award display" />
        </div>
        <div className="admin-login-form-wrap">
          <Link to="/" className="admin-login-brand" aria-label="Award Arts home"><BrandLockup /></Link>
          <p className="admin-eyebrow">Secure admin area</p>
          <h1 id="admin-login-title">Admin Login</h1>
          <p className="admin-login-copy">Use your administrator account to manage products, categories, inquiries, orders and store settings.</p>
          <form className="admin-login-form" onSubmit={submit}>
            <label>
              <span>Email</span>
              <input
                autoComplete="email"
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                required
                type="email"
                value={form.email}
              />
            </label>
            <label>
              <span>Password</span>
              <input
                autoComplete="current-password"
                minLength="8"
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                required
                type="password"
                value={form.password}
              />
            </label>
            {error ? <p className="admin-alert admin-alert-error" role="alert">{error}</p> : null}
            {process.env.NODE_ENV !== "production" && canFillDevLogin ? (
              <button className="admin-dev-login-button" type="button" onClick={fillDevLogin}>
                Fill dev login
              </button>
            ) : null}
            <button className="admin-primary-button" disabled={submitting || loading} type="submit">
              {submitting ? "Checking..." : "Log in to admin"}
            </button>
          </form>
          <Link className="admin-back-link" to="/">Back to website</Link>
        </div>
      </section>
    </main>
  );
}
