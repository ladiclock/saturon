import { source } from "@/lib/source";
import { createFromSource } from "fumadocs-core/search/server";

const search = createFromSource(source);

export function GET(request: Request): Promise<Response> {
    return search.GET(request);
}
