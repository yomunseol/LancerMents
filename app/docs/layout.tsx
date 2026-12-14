import { getTranslations } from "next-intl/server";
import { docTitle, listDocs } from "./lib/loader";
import DocsSidebar from "./DocsSidebar";
import SiteFooter from "@/app/components/SiteFooter";

export default async function DocsLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations();
  const docs = listDocs().map((doc) => ({ ...doc, title: docTitle(doc, t) }));

  return (
    <div>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 md:flex-row md:px-8">
        <DocsSidebar docs={docs} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      <SiteFooter />
    </div>
  );
}
