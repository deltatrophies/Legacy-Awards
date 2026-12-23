"use client";

import { Suspense, lazy, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Navigate } from "@/compat/navigation";
import { AuthProvider } from "@/context/AuthContext";
import { WishlistProvider } from "@/context/WishlistContext";
import FirstLoadLoader from "@/components/common/FirstLoadLoader";
import MotionSystem from "@/components/common/MotionSystem";
import ScrollToTop from "@/components/common/ScrollToTop";
import PageSkeleton from "@/components/common/PageSkeleton";
import SiteLayout from "@/layouts/SiteLayout";
import HomePage from "@/views/HomePage";
import AboutPage from "@/views/AboutPage";
import ProductsPage from "@/views/ProductsPage";
import ProductDetailPage from "@/views/ProductDetailPage";
import CustomPage from "@/views/CustomPage";
import BlogsPage from "@/views/BlogsPage";
import JournalArticlePage from "@/views/JournalArticlePage";
import ContactPage from "@/views/ContactPage";
import PrivacyPage from "@/views/PrivacyPage";
import ReturnsPage from "@/views/ReturnsPage";
import ShippingPage from "@/views/ShippingPage";

const pages = {
  home: HomePage,
  about: AboutPage,
  products: ProductsPage,
  product: ProductDetailPage,
  compare: lazy(() => import("@/views/ComparePage")),
  custom: CustomPage,
  blogs: BlogsPage,
  journalArticle: JournalArticlePage,
  contact: ContactPage,
  cart: lazy(() => import("@/views/CartPage")),
  quoteSuccess: lazy(() => import("@/views/QuoteSuccessPage")),
  privacy: PrivacyPage,
  returns: ReturnsPage,
  shipping: ShippingPage,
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
  pages.compare,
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

function RouteContent({ initialData }) {
  const pathname = usePathname() || "/";
  if (pathname === "/sales" || pathname.startsWith("/sales/")) return <><Navigate to="/admin/login" replace /><PageSkeleton /></>;
  if (pathname === "/admin" || pathname === "/sales") {
    return <><Navigate to={`${pathname}/dashboard`} replace /><PageSkeleton /></>;
  }
  const [Component, publicLayout] = resolvePage(pathname);
  const publicPage = [pages.home, pages.about, pages.products, pages.product, pages.custom, pages.blogs, pages.journalArticle, pages.contact, pages.privacy, pages.returns, pages.shipping].includes(Component);
  const screen = publicPage ? <Component initialData={initialData} /> : <Suspense fallback={<PageSkeleton />}><Component initialData={initialData} /></Suspense>;
  const content = browserStatePages.has(Component) ? <BrowserStateBoundary>{screen}</BrowserStateBoundary> : screen;
  return publicLayout ? <SiteLayout>{content}</SiteLayout> : content;
}

export default function ClientApplication({ initialData }) {
  return (
    <AuthProvider>
      <FirstLoadLoader />
      <MotionSystem />
      <ScrollToTop />
      <WishlistProvider><RouteContent initialData={initialData} /></WishlistProvider>
    </AuthProvider>
  );
}
