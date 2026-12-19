import { siteConfig } from "@/lib/seo";

export function GET() {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<OpenSearchDescription
    xmlns="http://a9.com/-/spec/opensearch/1.1/">

    <ShortName>Saturon</ShortName>
    <Description>Search Saturon documentation</Description>

    <InputEncoding>UTF-8</InputEncoding>

    <Url
        type="text/html"
        method="get"
        template="${siteConfig.url}/search?q={searchTerms}"
    />

</OpenSearchDescription>`;

    return new Response(xml, {
        headers: {
            "Content-Type": "application/opensearchdescription+xml; charset=utf-8",
            "Cache-Control": "public, max-age=86400",
        },
    });
}
