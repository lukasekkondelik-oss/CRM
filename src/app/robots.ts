import type { MetadataRoute } from "next";
import { marketingOrigin } from "@/lib/host";

export default function robots(): MetadataRoute.Robots {
  const origin = marketingOrigin(process.env.NEXT_PUBLIC_APP_URL);
  return {
    rules: [{ userAgent: "*", allow: ["/", "/uvod", "/ochrana-udaju", "/podminky"], disallow: ["/api/", "/oauth/", "/auth/", "/dashboard", "/pipeline", "/dealy", "/leady", "/osoby", "/firmy", "/aktivity", "/realizace", "/nastaveni", "/login", "/registrace"] }],
    sitemap: `${origin}/sitemap.xml`,
  };
}
