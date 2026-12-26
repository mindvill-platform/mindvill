import type { MetadataRoute } from "next";
import { brand } from "@/lib/brand";

/** What a phone shows when someone adds the site to their home screen */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: brand.name,
    short_name: brand.name,
    description: `${brand.tagline}.`,
    start_url: "/dashboard",
    display: "minimal-ui",
    background_color: "#ffffff",
    theme_color: "#0b1230",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
