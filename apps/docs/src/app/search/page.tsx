import type { Metadata } from "next";
import { SearchResults } from "./search-results";

export const metadata: Metadata = {
    title: "Search",
    description: "Search Saturon documentation.",
    robots: {
        index: false,
        follow: true,
    },
};

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
    const { q } = await searchParams;

    return <SearchResults initialQuery={q?.trim() ?? ""} />;
}
