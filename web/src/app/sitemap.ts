import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://thumb-batch.vercel.app",
      lastModified: new Date("2026-12-23"),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
