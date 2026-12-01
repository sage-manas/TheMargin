import type { MetadataRoute } from "next";

// Crawlers may read the public pages; account pages and the API are not for
// search results. Whether a deployment may be indexed at all is the
// X-Robots-Tag header in next.config.ts (SITE_INDEXING=on in production only).
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/account/", "/v1/"] } };
}
