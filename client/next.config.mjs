import siteAssets from "../shared/media/cloudinaryAssets.json" with { type: "json" };
import { cdnAsset } from "../shared/media/assets.js";

/** @type {import('next').NextConfig} */
const nextConfig = {
  htmlLimitedBots: /.*/,
  images: { unoptimized: true },
  devIndicators: false,
  async redirects() {
    return [
      ...Object.keys(siteAssets).map(source => ({ source: source.replace(/[()]/g, "\\$&"), destination: cdnAsset(source), permanent: false })),
      { source: "/:path*", has: [{ type: "host", value: "awardarts.in" }], destination: "https://www.awardarts.in/:path*", permanent: true },
      {
        source: "/:path*",
        has: [{ type: "host", value: "awardsarts.com" }],
        destination: "https://www.awardarts.in/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.awardsarts.com" }],
        destination: "https://www.awardarts.in/:path*",
        permanent: true,
      },
      { source: "/product-detail", destination: "/products", permanent: true },
    ];
  },
  async rewrites() {
    const apiOrigin = process.env.AWARD_ARTS_API_ORIGIN || (process.env.NODE_ENV === "development" ? "http://127.0.0.1:5000" : "https://award-arts-api.onrender.com");
    return {
      beforeFiles: [
        { source: "/api/:path*", destination: `${apiOrigin}/api/:path*` },
      ],
    };
  },
  async headers() {
    const privatePaths = ["/admin/:path*", "/sales/:path*", "/account/:path*", "/login", "/cart", "/compare", "/quote-success"];
    return [{ source: "/catalog/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=60, s-maxage=300, stale-while-revalidate=86400" }] }, ...privatePaths.map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
    }))];
  },
  webpack(config) {
    config.module.rules.push({ resourceQuery: /raw/, type: "asset/source" });
    return config;
  },
};

export default nextConfig;
