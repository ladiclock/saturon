import { Providers } from "@/app/providers";
import { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { jsonLd, siteConfig } from "@/lib/seo";
import "@/app/global.css";

const mono = JetBrains_Mono({
    weight: ["400"],
    variable: "--font-mono",
    display: "swap",
    fallback: ["monospace", "Consolas", "Courier New"],
});

export const metadata: Metadata = {
    metadataBase: new URL(siteConfig.url),

    title: {
        default: siteConfig.name,
        template: `%s | ${siteConfig.name}`,
    },

    description: siteConfig.description,

    applicationName: siteConfig.name,

    authors: [
        {
            name: siteConfig.author,
            url: siteConfig.github,
        },
    ],

    creator: siteConfig.author,
    publisher: siteConfig.name,

    category: "technology",

    alternates: {
        canonical: "/",
    },

    robots: {
        index: true,
        follow: true,
        googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
        },
    },

    icons: {
        icon: "/favicon.ico",
        apple: "/images/apple-touch-icon.png",
    },

    openGraph: {
        type: "website",
        title: siteConfig.name,
        description: siteConfig.description,
        url: siteConfig.url,
        siteName: siteConfig.name,
        locale: siteConfig.locale,
        images: [
            {
                url: "/images/social-card.png",
                width: 1200,
                height: 675,
                alt: "Saturon - The CSS color engine for the web's future.",
            },
        ],
    },

    twitter: {
        card: "summary_large_image",
        title: siteConfig.name,
        description: siteConfig.description,
        creator: siteConfig.twitter,
        images: ["/images/social-card.png"],
    },
};

export default function Layout({ children }: LayoutProps<"/">) {
    const HUES = [160, 215, 260, 290, 340, 100, 75, 25, 16];

    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                <script
                    dangerouslySetInnerHTML={{
                        __html: `
(function() {
    var hues = ${JSON.stringify(HUES)};
    var randomHue = hues[Math.floor(Math.random() * hues.length)];
    document.documentElement.style.setProperty('--primary-hue', randomHue);
})();
`,
                    }}
                />
                <link
                    rel="search"
                    type="application/opensearchdescription+xml"
                    title="Saturon"
                    href="/opensearch.xml"
                />
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: jsonLd({
                            "@context": "https://schema.org",
                            "@type": "WebSite",
                            name: siteConfig.name,
                            url: siteConfig.url,
                            description: siteConfig.description,
                            inLanguage: siteConfig.language,
                            author: {
                                "@type": "Person",
                                name: siteConfig.author,
                                url: siteConfig.github,
                            },
                        }),
                    }}
                />
            </head>
            <body className={`${mono.variable} [&_figure]:bg-fd-card flex min-h-screen flex-col overflow-x-hidden`}>
                <Providers>{children}</Providers>
                <Analytics />
            </body>
        </html>
    );
}
