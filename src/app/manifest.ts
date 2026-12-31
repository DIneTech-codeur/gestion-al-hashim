import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AL-HASHIM Management",
    short_name: "AL HASHIM",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0c215c",
    icons: [192, 512].map((n) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png" })),
  };
}
