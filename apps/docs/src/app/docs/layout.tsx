import { source } from "@/lib/source";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { baseOptions } from "@/lib/layout.shared";

export default function Layout({ children }: LayoutProps<"/docs">) {
    type DocsLayoutProps = React.ComponentProps<typeof DocsLayout>;

    return (
        <DocsLayout tree={source.pageTree as DocsLayoutProps["tree"]} {...baseOptions()}>
            {children}
        </DocsLayout>
    );
}
