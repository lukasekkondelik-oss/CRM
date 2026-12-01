import type { MetadataRoute } from "next";
import { marketingOrigin } from "@/lib/host";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = marketingOrigin(process.env.NEXT_PUBLIC_APP_URL);
  return [
    { url: `${origin}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${origin}/ochrana-udaju`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${origin}/podminky`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
