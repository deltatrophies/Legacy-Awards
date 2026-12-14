/** @type {import('next').NextConfig} */
const nextConfig = {
  htmlLimitedBots: /.*/,
  images: { unoptimized: true },
  devIndicators: false,
  async redirects() {
    return [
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
    return privatePaths.map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
    }));
  },
  webpack(config) {
    config.module.rules.push({ resourceQuery: /raw/, type: "asset/source" });
    return config;
  },
};

export default nextConfig;
