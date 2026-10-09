import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TerraRun",
    short_name: "TerraRun",
    description: "Run, claim, and defend fictional territory with your squad.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7fff7",
    theme_color: "#7c3aed",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
