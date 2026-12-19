import type { MetadataRoute } from "next";
import { source } from "@/lib/source";
import { siteConfig } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
    const docsPages = source.getPages().map((page) => ({
        url: `${siteConfig.url}${page.url}`,
        changeFrequency: "weekly" as const,
        priority: 0.7,
    }));

    return [
        {
            url: siteConfig.url,
            changeFrequency: "daily",
            priority: 1,
        },
        ...docsPages,
    ];
}
