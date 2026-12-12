"use client";

import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams as useNextSearchParams } from "next/navigation";
import { useEffect } from "react";
import { preserveScrollFor } from "../utils/scrollIntent.js";

function currentHash() {
  return typeof window === "undefined" ? "" : window.location.hash;
}

// Category filters share the already-loaded catalogue. Update its URL without
// requesting another catch-all server page and remounting the application.
function updateCatalogFilter(href, replace = false) {
  if (typeof window === "undefined") return false;
  const isCatalog = (path) => /^\/products(?:\/category\/[^/]+)?\/?$/.test(path);
  const target = new URL(href, window.location.href);
  if (target.origin !== window.location.origin || !isCatalog(window.location.pathname) || !isCatalog(target.pathname)) return false;
  if (target.href === window.location.href) return true;
  preserveScrollFor(target.href);
  window.history[replace ? "replaceState" : "pushState"](null, "", target.href);
  return true;
}

export function useLocation() {
  const pathname = usePathname() || "/";
  const params = useNextSearchParams();
  const search = params?.toString() ? `?${params.toString()}` : "";
  const state = typeof window === "undefined" ? null : window.history.state?.awardArtsState || null;
  return { pathname, search, hash: currentHash(), state, key: pathname + search };
}

export function useNavigate() {
  const router = useRouter();
  return (target, options = {}) => {
    if (typeof target === "number") {
      if (target < 0) router.back();
      else if (target > 0) router.forward();
      return;
    }
    const href = typeof target === "string" ? target : `${target.pathname || ""}${target.search || ""}${target.hash || ""}`;
    if (options.catalogFilter && updateCatalogFilter(href, options.replace)) return;
    if (options.state && typeof window !== "undefined") {
      window.history.replaceState({ ...window.history.state, awardArtsState: options.state }, "");
    }
    const hasHashTarget = href.includes("#");
    if (options.preserveScroll) preserveScrollFor(href);
    (options.replace ? router.replace : router.push)(href, {
      // Hash links use Next's anchor handling. Normal routes are reset by the
      // app-level scroll manager so Next and Lenis never fight over position.
      scroll: options.preserveScroll ? false : options.scroll ?? hasHashTarget,
    });
  };
}

export function useParams() {
  const pathname = usePathname() || "/";
  const parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  if (parts[0] === "products" && parts[1] === "category") return { categorySlug: parts[2] };
  if (parts[0] === "products" && parts[1]) return { slug: parts[1] };
  if (parts[0] === "admin") return { section: parts[1], detailType: parts[2], detailId: parts[3] };
  if (parts[0] === "sales") return { section: parts[1], detailType: parts.length > 3 ? parts[2] : undefined, detailId: parts.length > 3 ? parts[3] : parts[2] };
  return {};
}

export function useSearchParams() {
  const params = useNextSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const setParams = (value, options = {}) => {
    const next = value instanceof URLSearchParams ? value : new URLSearchParams(value);
    const href = `${pathname}${next.toString() ? `?${next}` : ""}`;
    (options.replace ? router.replace : router.push)(href, { scroll: options.scroll !== false });
  };
  return [params, setParams];
}

export function Link({ to, href, replace, state, onClick, scroll, preserveScroll = false, catalogFilter = false, children, ...props }) {
  const destination = href || to || "/";
  const handleClick = (event) => {
    if (state && typeof window !== "undefined") {
      window.history.replaceState({ ...window.history.state, awardArtsState: state }, "");
    }
    onClick?.(event);
    if (catalogFilter && !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && (!props.target || props.target === "_self") && updateCatalogFilter(destination, replace)) {
      event.preventDefault();
      return;
    }
    if (preserveScroll && !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && (!props.target || props.target === "_self")) preserveScrollFor(destination);
  };
  const hasHashTarget = String(destination).includes("#");
  return (
    <NextLink
      href={destination}
      replace={replace}
      onClick={handleClick}
      scroll={preserveScroll ? false : scroll ?? hasHashTarget}
      {...props}
    >
      {children}
    </NextLink>
  );
}

export function NavLink({ to, end = false, className, children, ...props }) {
  const pathname = (usePathname() || "/").replace(/\/$/, "") || "/";
  const normalized = String(to).split(/[?#]/)[0].replace(/\/$/, "") || "/";
  const isActive = end ? pathname === normalized : pathname === normalized || pathname.startsWith(`${normalized}/`);
  const state = { isActive, isPending: false };
  return <Link to={to} aria-current={isActive ? "page" : undefined} className={typeof className === "function" ? className(state) : className} {...props}>{typeof children === "function" ? children(state) : children}</Link>;
}

export function Navigate({ to, replace = false, state }) {
  const navigate = useNavigate();
  useEffect(() => { navigate(to, { replace, state }); }, [to, replace]);
  return null;
}

export function BrowserRouter({ children }) { return children; }
export function Routes({ children }) { return children; }
export function Route() { return null; }
export function Outlet() { return null; }
