// One navigation only: category filtering should keep the viewport, while
// ordinary page links continue to open at the top.
let pendingScroll = null;

export function preserveScrollFor(href) {
  if (typeof window === "undefined") return;
  const target = new URL(href, window.location.href);
  pendingScroll = { pathname: target.pathname, top: window.scrollY };
}

export function takePreservedScroll(pathname) {
  const intent = pendingScroll;
  pendingScroll = null;
  return intent?.pathname === pathname ? intent.top : null;
}
