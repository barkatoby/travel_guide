import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Personal Travel Dashboard",
    short_name: "Reisen",
    description: "Reisen planen, gemeinsam organisieren und unterwegs nutzen.",
    lang: "de",
    start_url: "/",
    display: "standalone",
    background_color: "#0d1626",
    theme_color: "#0d1626",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
