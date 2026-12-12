"use client";

import { Suspense, lazy, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Navigate } from "@/compat/navigation";
import { AuthProvider } from "@/context/AuthContext";
import FirstLoadLoader from "@/components/common/FirstLoadLoader";
import MotionSystem from "@/components/common/MotionSystem";
import ScrollToTop from "@/components/common/ScrollToTop";
import PageSkeleton from "@/components/common/PageSkeleton";
import SiteLayout from "@/layouts/SiteLayout";

const pages = {
  home: lazy(() => import("@/views/HomePage")),
  about: lazy(() => import("@/views/AboutPage")),
  products: lazy(() => import("@/views/ProductsPage")),
  product: lazy(() => import("@/views/ProductDetailPage")),
  compare: lazy(() => import("@/views/ComparePage")),
  custom: lazy(() => import("@/views/CustomPage")),
  blogs: lazy(() => import("@/views/BlogsPage")),
  journalArticle: lazy(() => import("@/views/JournalArticlePage")),
  contact: lazy(() => import("@/views/ContactPage")),
  cart: lazy(() => import("@/views/CartPage")),
  quoteSuccess: lazy(() => import("@/views/QuoteSuccessPage")),
  privacy: lazy(() => import("@/views/PrivacyPage")),
  returns: lazy(() => import("@/views/ReturnsPage")),
  shipping: lazy(() => import("@/views/ShippingPage")),
  login: lazy(() => import("@/views/LoginPage")),
  profile: lazy(() => import("@/views/ProfilePage")),
  orders: lazy(() => import("@/views/OrdersPage")),
  enquiries: lazy(() => import("@/views/EnquiriesPage")),
  wishlist: lazy(() => import("@/views/WishlistPage")),
  adminLogin: lazy(() => import("@/views/AdminLoginPage")),
  admin: lazy(async () => {
    const { default: AdminPanel, AdminGuard } = await import("@/views/AdminPanelPage");
    return { default: () => <AdminGuard><AdminPanel /></AdminGuard> };
  }),
  notFound: lazy(() => import("@/views/NotFoundPage")),
};

const browserStatePages = new Set([
  pages.admin, pages.adminLogin, pages.profile,
  pages.orders, pages.enquiries, pages.wishlist, pages.cart, pages.quoteSuccess,
  pages.compare, pages.custom,
]);

const subscribeToHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

function BrowserStateBoundary({ children }) {
  // These screens read browser storage or need the restored session on first render.
  const hydrated = useSyncExternalStore(subscribeToHydration, getClientSnapshot, getServerSnapshot);
  return hydrated ? children : <PageSkeleton />;
}

function resolvePage(pathname) {
  if (pathname === "/") return [pages.home, true];
  if (pathname === "/about") return [pages.about, true];
  if (pathname === "/products" || pathname.startsWith("/products/category/")) return [pages.products, true];
  if (pathname.startsWith("/products/")) return [pages.product, true];
  if (pathname === "/compare") return [pages.compare, true];
  if (pathname === "/custom") return [pages.custom, true];
  if (pathname === "/blogs") return [pages.blogs, true];
  if (/^\/blogs\/[^/]+\/?$/.test(pathname)) return [pages.journalArticle, true];
  if (pathname === "/contact") return [pages.contact, true];
  if (pathname === "/cart") return [pages.cart, true];
  if (pathname === "/quote-success") return [pages.quoteSuccess, true];
  if (pathname === "/privacy") return [pages.privacy, true];
  if (pathname === "/returns") return [pages.returns, true];
  if (pathname === "/shipping") return [pages.shipping, true];
  if (pathname === "/login") return [pages.login, true];
  if (pathname === "/account/profile") return [pages.profile, true];
  if (pathname === "/account/orders") return [pages.orders, true];
  if (pathname === "/account/enquiries") return [pages.enquiries, true];
  if (pathname === "/account/wishlist") return [pages.wishlist, true];
  if (pathname === "/admin/login") return [pages.adminLogin, false];
  if (pathname.startsWith("/admin/")) return [pages.admin, false];
  return [pages.notFound, true];
}

function RouteContent() {
  const pathname = usePathname() || "/";
  if (pathname === "/sales" || pathname.startsWith("/sales/")) return <><Navigate to="/admin/login" replace /><PageSkeleton /></>;
  if (pathname === "/admin" || pathname === "/sales") {
    return <><Navigate to={`${pathname}/dashboard`} replace /><PageSkeleton /></>;
  }
  const [Component, publicLayout] = resolvePage(pathname);
  const screen = <Suspense fallback={<PageSkeleton />}><Component /></Suspense>;
  const content = browserStatePages.has(Component) ? <BrowserStateBoundary>{screen}</BrowserStateBoundary> : screen;
  return publicLayout ? <SiteLayout>{content}</SiteLayout> : content;
}

export default function ClientApplication() {
  return (
    <AuthProvider>
      <FirstLoadLoader />
      <MotionSystem />
      <ScrollToTop />
      <RouteContent />
    </AuthProvider>
  );
}
