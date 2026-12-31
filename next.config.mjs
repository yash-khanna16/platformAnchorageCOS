/** @type {import('next').NextConfig} */
const nextConfig = {
  // The old names of some pages. Open phones and old emails may still have them.
  redirects: async () => [
    { source: "/essentials", destination: "/services", permanent: false },
    { source: "/cart", has: [{ type: "query", key: "kind", value: "essentials" }], destination: "/services", permanent: false },
    { source: "/timeline", destination: "/stay", permanent: false },
    { source: "/account", destination: "/orders", permanent: false },
  ],
  // The pictures don't change often, and guests open the menu on the hotel's Wi-Fi.
  headers: async () => [
    { source: "/dishes/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=604800" }] },
    { source: "/fonts/:file", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    { source: "/podcast.webp", headers: [{ key: "Cache-Control", value: "public, max-age=604800" }] },
  ],
};

export default nextConfig;
