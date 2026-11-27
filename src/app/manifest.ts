import type { MetadataRoute } from "next";

/** Web manifest: instalace na plochu (iOS/Android) s ikonou a názvem nexdeals. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "nexdeals",
    short_name: "nexdeals",
    description: "CRM pro prodejní pipeline, dealy a aktivity.",
    lang: "cs",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#0b0d14",
    theme_color: "#0b0d14",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
