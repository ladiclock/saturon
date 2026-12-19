import { getPageImageUrl, getPageMarkdownUrl, source } from "@/lib/source";
import {
    DocsBody,
    DocsDescription,
    DocsPage,
    DocsTitle,
    MarkdownCopyButton,
    ViewOptionsPopover,
} from "fumadocs-ui/layouts/docs/page";
import { notFound } from "next/navigation";
import { getMDXComponents } from "@/components/mdx";
import type { Metadata } from "next";
import { createRelativeLink } from "fumadocs-ui/mdx";
import { gitConfig } from "@/lib/shared";
import { absoluteUrl, jsonLd } from "@/lib/seo";

export default async function Page(props: PageProps<"/docs/[[...slug]]">) {
    const params = await props.params;
    const page = source.getPage(params.slug);

    if (!page) notFound();

    const { body: MDX, toc } = await page.data.load();
    const markdownUrl = getPageMarkdownUrl(page).url;

    const canonicalUrl = absoluteUrl(page.url);
    const imageUrl = absoluteUrl(getPageImageUrl(page).url);

    const structuredData = {
        "@context": "https://schema.org",
        "@type": "TechArticle",
        headline: page.data.title,
        description: page.data.description,
        url: canonicalUrl,
        mainEntityOfPage: {
            "@type": "WebPage",
            "@id": canonicalUrl,
        },
        image: imageUrl,
        inLanguage: "en",
        author: {
            "@type": "Person",
            name: "Ladiclock",
            url: "https://github.com/ladiclock",
        },
        publisher: {
            "@type": "Organization",
            name: "Saturon",
            url: "https://saturon.js.org",
        },
    };

    const breadcrumbData = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
            {
                "@type": "ListItem",
                position: 1,
                name: "Home",
                item: absoluteUrl("/"),
            },
            {
                "@type": "ListItem",
                position: 2,
                name: "Documentation",
                item: absoluteUrl("/docs"),
            },
            {
                "@type": "ListItem",
                position: 3,
                name: page.data.title,
                item: canonicalUrl,
            },
        ],
    };

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: jsonLd(structuredData),
                }}
            />

            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: jsonLd(breadcrumbData),
                }}
            />

            <DocsPage toc={toc} full={page.data.full}>
                <DocsTitle>{page.data.title}</DocsTitle>

                <DocsDescription className="mb-0">{page.data.description}</DocsDescription>

                <div className="flex flex-row items-center gap-2 border-b pb-6">
                    <MarkdownCopyButton markdownUrl={markdownUrl} />

                    <ViewOptionsPopover
                        markdownUrl={markdownUrl}
                        githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/apps/docs/content/docs/${page.path}`}
                    />
                </div>

                <DocsBody>
                    <MDX
                        components={getMDXComponents({
                            a: createRelativeLink(source as never, page),
                        })}
                    />
                </DocsBody>
            </DocsPage>
        </>
    );
}

export async function generateStaticParams() {
    return source.generateParams();
}

export async function generateMetadata(props: PageProps<"/docs/[[...slug]]">): Promise<Metadata> {
    const params = await props.params;
    const page = source.getPage(params.slug);

    if (!page) notFound();

    const title = page.data.title;
    const description = page.data.description;

    const canonicalUrl = absoluteUrl(page.url);
    const imageUrl = absoluteUrl(getPageImageUrl(page).url);

    return {
        title,
        description,

        alternates: {
            canonical: canonicalUrl,
        },

        openGraph: {
            type: "article",
            title,
            description,
            url: canonicalUrl,
            images: [
                {
                    url: imageUrl,
                    width: 1200,
                    height: 630,
                    alt: `${title} - Saturon`,
                },
            ],
        },

        twitter: {
            card: "summary_large_image",
            title,
            description,
            images: [imageUrl],
        },
    };
}
