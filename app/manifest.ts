import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NavTools",
    short_name: "NavTools",
    description:
      "Offline Maritime Navigation, Cargo, Stability & Compliance Suite for Shipboard Officers.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0c1220",
    theme_color: "#0c1220",
    categories: ["navigation", "productivity", "utilities"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
