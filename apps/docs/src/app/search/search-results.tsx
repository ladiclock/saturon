"use client";

import { useEffect } from "react";
import Link from "next/link";
import { SearchResultRecord, useFetchSearch } from "fumadocs-core/search/client";

export function SearchResults({ initialQuery }: { initialQuery: string }) {
    const { search, onSearchChange, isLoading, data, error } = useFetchSearch();

    useEffect(() => {
        onSearchChange(initialQuery);
    }, [initialQuery, onSearchChange]);

    const results = data?.items ?? [];

    return (
        <main className="mx-auto w-full max-w-3xl px-6 py-16">
            <h1 className="mb-6 text-3xl font-bold">Search Saturon</h1>

            <input
                type="search"
                value={search}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Search documentation..."
                className="bg-background w-full rounded-lg border p-3"
                autoFocus
            />

            <section className="mt-10">
                {isLoading && <p className="text-muted-foreground text-sm">Searching...</p>}

                {error && <p className="text-destructive text-sm">Something went wrong while searching.</p>}

                {!isLoading && search.trim() && results.length === 0 && !error && (
                    <p className="text-muted-foreground text-sm">No results found for "{search}".</p>
                )}

                {results.length > 0 && (
                    <>
                        <p className="text-muted-foreground mb-5 text-sm">Results for "{search}"</p>

                        <div className="space-y-6">
                            {results.map((item) => (
                                <article key={item.id}>
                                    <h2 className="text-lg font-semibold">
                                        <Link href={item.id} className="hover:underline">
                                            {(item as SearchResultRecord).content}
                                        </Link>
                                    </h2>
                                    <p className="text-muted-foreground text-xs">{item.type}</p>
                                </article>
                            ))}
                        </div>
                    </>
                )}
            </section>
        </main>
    );
}
