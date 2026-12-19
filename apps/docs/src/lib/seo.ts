export const siteConfig = {
    name: "Saturon",
    url: "https://saturon.js.org",
    description: "The CSS color engine for the web's future.",
    author: "Ladiclock",
    github: "https://github.com/ladiclock",
    twitter: "@ladiclock",
    locale: "en_US",
    language: "en",
};

export function absoluteUrl(path: string) {
    return new URL(path, siteConfig.url).toString();
}

export function jsonLd(data: Record<string, unknown>) {
    return JSON.stringify(data).replace(/</g, "\\u003c");
}
