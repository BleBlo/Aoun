import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aoun",
    short_name: "Aoun",
    description:
      "Your support, on the line. Aoun places real calls and brings back the result.",
    start_url: "/app",
    display: "standalone",
    orientation: "portrait",
    background_color: "#07120e",
    theme_color: "#07120e",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
